import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";
import { connectDB } from "../src/lib/mongodb";
import { ExerciseAsset, AssetFormat } from "../src/models/ExerciseAsset";
import { enrichAssetDeterministically } from "../src/lib/asset-taxonomy";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const MEDIA_ROOT = path.resolve(process.cwd(), "../Organized by Body Part");
const MANIFEST_PATH = path.resolve(process.cwd(), "scripts/cloudinary-manifest.json");
const SUPPORTED_EXTS = new Set([".gif", ".mp4", ".jpg", ".jpeg", ".png"]);

interface ManifestEntry {
  localPath: string;
  filename: string;
  name: string;
  bodyPart: string;
  resourceType: "image" | "video";
  format: AssetFormat;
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
      const ext = path.extname(filename).toLowerCase();
      if (SUPPORTED_EXTS.has(ext)) {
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

function detectFormat(filename: string): AssetFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".gif")) return "gif";
  if (lower.endsWith(".mp4")) return "mp4";
  if (lower.endsWith(".png")) return "png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "jpg";
  return "other";
}

async function main() {
  const args = process.argv.slice(2);
  const gifsOnly = args.includes("--gifs-only");
  const mp4sOnly = args.includes("--mp4s-only");
  const imagesOnly = args.includes("--images-only");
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
  } else if (imagesOnly) {
    files = files.filter((f) => /\.(gif|jpe?g|png)$/i.test(f.filename));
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
      const format = detectFormat(item.filename);
      const resourceType = format === "mp4" ? "video" : "image";
      const slug = item.filename
        .replace(/\.(gif|mp4|jpe?g|png)$/i, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const publicId = `transform8/${item.bodyPart.toLowerCase()}/${slug}-${format}`;
      const enriched = enrichAssetDeterministically(item.filename, item.bodyPart);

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
          name: enriched.cleanName,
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
              name: enriched.cleanName,
              filename: entry.filename,
              aliases: enriched.aliases,
              bodyPart: entry.bodyPart,
              primaryMuscle: enriched.primaryMuscle,
              secondaryMuscles: enriched.secondaryMuscles,
              movementPattern: enriched.movementPattern,
              equipment: enriched.equipment,
              difficulty: enriched.difficulty,
              environment: enriched.environment,
              metricType: enriched.metricType,
              isUnilateral: enriched.isUnilateral,
              jointStress: enriched.jointStress,
              formCues: enriched.formCues,
              resourceType: entry.resourceType,
              format: entry.format,
              url: entry.url,
              publicId: entry.publicId,
              bytes: entry.bytes,
              source: "cloudinary",
              tags: enriched.tags,
              aiTagged: false,
              needsReview: enriched.needsReview,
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
