import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";
import { connectDB } from "../src/lib/mongodb";
import { ExerciseAsset } from "../src/models/ExerciseAsset";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const MEDIA_ROOT = path.resolve(process.cwd(), "../Organized by Body Part");
const MANIFEST_PATH = path.resolve(process.cwd(), "scripts/cloudinary-manifest.json");

interface ManifestEntry {
  localPath: string;
  filename: string;
  name: string;
  bodyPart: string;
  resourceType: "image" | "video";
  format: "gif" | "mp4";
  publicId: string;
  url: string;
  bytes: number;
}

function walkMedia(dir: string): { fullPath: string; bodyPart: string; filename: string }[] {
  const results: { fullPath: string; bodyPart: string; filename: string }[] = [];
  if (!fs.existsSync(dir)) return results;

  for (const bodyPart of fs.readdirSync(dir)) {
    const subDir = path.join(dir, bodyPart);
    if (!fs.statSync(subDir).isDirectory()) continue;
    for (const filename of fs.readdirSync(subDir)) {
      if (filename.startsWith(".")) continue;
      const lower = filename.toLowerCase();
      if (lower.endsWith(".gif") || lower.endsWith(".mp4")) {
        results.push({
          fullPath: path.join(subDir, filename),
          bodyPart,
          filename,
        });
      }
    }
  }
  return results;
}

function cleanExerciseName(filename: string): string {
  return filename
    .replace(/\.(gif|mp4)$/i, "")
    .replace(/\(\d+\)$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function main() {
  const args = process.argv.slice(2);
  const gifsOnly = args.includes("--gifs-only");
  const mp4sOnly = args.includes("--mp4s-only");
  const concurrency = 4;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    console.error(
      "Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET in .env.local"
    );
    process.exit(1);
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  await connectDB();

  let manifest: Record<string, ManifestEntry> = {};
  if (fs.existsSync(MANIFEST_PATH)) {
    manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
  }

  let files = walkMedia(MEDIA_ROOT);
  if (gifsOnly) {
    files = files.filter((f) => f.filename.toLowerCase().endsWith(".gif"));
  } else if (mp4sOnly) {
    files = files.filter((f) => f.filename.toLowerCase().endsWith(".mp4"));
  }

  console.log(`Found ${files.length} media files. Already in manifest: ${Object.keys(manifest).length}`);

  const queue = files.filter((f) => !manifest[`${f.bodyPart}/${f.filename}`]);
  console.log(`Remaining to upload: ${queue.length}`);

  let completed = 0;
  let failed = 0;

  async function worker() {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      const key = `${item.bodyPart}/${item.filename}`;
      const isGif = item.filename.toLowerCase().endsWith(".gif");
      const resourceType = isGif ? "image" : "video";
      const format = isGif ? "gif" : "mp4";
      const slug = item.filename
        .replace(/\.(gif|mp4)$/i, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const publicId = `transform8/${item.bodyPart.toLowerCase()}/${slug}-${format}`;

      try {
        const res = await cloudinary.uploader.upload(item.fullPath, {
          public_id: publicId,
          resource_type: resourceType,
          overwrite: false,
          unique_filename: false,
        });

        const entry: ManifestEntry = {
          localPath: key,
          filename: item.filename,
          name: cleanExerciseName(item.filename),
          bodyPart: item.bodyPart,
          resourceType,
          format,
          publicId: res.public_id,
          url: res.secure_url,
          bytes: res.bytes || 0,
        };

        manifest[key] = entry;
        await ExerciseAsset.findOneAndUpdate(
          { publicId: entry.publicId },
          {
            $set: {
              name: entry.name,
              filename: entry.filename,
              bodyPart: entry.bodyPart,
              resourceType: entry.resourceType,
              format: entry.format,
              url: entry.url,
              publicId: entry.publicId,
              bytes: entry.bytes,
              source: "cloudinary",
              tags: [entry.bodyPart.toLowerCase(), entry.format],
            },
          },
          { upsert: true, new: true }
        );

        completed++;
        if (completed % 20 === 0 || queue.length === 0) {
          fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
          console.log(`Progress: uploaded ${completed}, failed ${failed}, remaining ${queue.length}`);
        }
      } catch (err) {
        failed++;
        console.error(`Failed ${key}:`, err instanceof Error ? err.message : err);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`Done! Uploaded: ${completed}, Failed: ${failed}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
