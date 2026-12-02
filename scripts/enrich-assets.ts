import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import dotenv from "dotenv";
import { connectDB } from "../src/lib/mongodb";
import {
  ExerciseAsset,
  AssetClipType,
  AssetDifficulty,
  AssetEnvironment,
  AssetFormat,
  AssetMetricType,
} from "../src/models/ExerciseAsset";
import {
  canonicalizeExerciseSlug,
  enrichAssetDeterministically,
  inferClipType,
  inferProgressionLevel,
  isGenericNumberedName,
} from "../src/lib/asset-taxonomy";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const MEDIA_ROOT = path.resolve(process.cwd(), "../Organized by Body Part");
const MANIFEST_PATH = path.resolve(process.cwd(), "scripts/cloudinary-manifest.json");
const VISION_CACHE_PATH = path.resolve(process.cwd(), "scripts/vision-cache.json");
const ENRICHED_OUTPUT_PATH = path.resolve(process.cwd(), "scripts/enriched-assets.json");
const SHEETS_DIR = path.resolve(process.cwd(), ".cache/contact-sheets");
const SWIFT_EXTRACTOR = path.resolve(process.cwd(), "scripts/extract-frames.swift");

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

interface VisionClassification {
  name: string;
  bodyPart?: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  movementPattern: string;
  equipment: string[];
  difficulty: AssetDifficulty;
  progressionLevel?: number;
  clipType?: AssetClipType;
  environment: AssetEnvironment;
  metricType: AssetMetricType;
  isUnilateral: boolean;
  jointStress: string[];
  formCues: string[];
}

interface LocalFileInfo {
  fullPath: string;
  bodyPart: string;
  filename: string;
  key: string;
  sha256: string;
  bytes: number;
  isGeneric: boolean;
  duplicateOf?: string;
}

interface EnrichedRecord {
  localKey: string;
  filename: string;
  bodyPart: string;
  format: AssetFormat;
  resourceType: "image" | "video";
  sha256: string;
  bytes: number;
  url: string;
  publicId: string;
  name: string;
  canonicalSlug: string;
  aliases: string[];
  primaryMuscle: string;
  secondaryMuscles: string[];
  movementPattern: string;
  equipment: string[];
  difficulty: AssetDifficulty;
  progressionLevel: number;
  clipType: AssetClipType;
  isCanonicalPrimary: boolean;
  environment: AssetEnvironment;
  metricType: AssetMetricType;
  isUnilateral: boolean;
  jointStress: string[];
  formCues: string[];
  tags: string[];
  aiTagged: boolean;
  needsReview: boolean;
  duplicateOf?: string;
}

function fileRankScore(filename: string): number {
  const stem = filename.replace(/\.[^.]+$/, "");
  let score = 0;
  if (isGenericNumberedName(stem)) score += 100;
  if (/\(\d+\)$/.test(stem)) score += 10;
  if (/\s\d+$/.test(stem)) score += 5;
  return score;
}

function walkLocalAssets(dir: string): LocalFileInfo[] {
  const raw: { fullPath: string; bodyPart: string; filename: string; key: string }[] = [];
  if (!fs.existsSync(dir)) return [];

  for (const bodyPart of fs.readdirSync(dir).sort()) {
    const subDir = path.join(dir, bodyPart);
    if (!fs.statSync(subDir).isDirectory()) continue;
    for (const filename of fs.readdirSync(subDir)) {
      if (filename.startsWith(".")) continue;
      const ext = path.extname(filename).toLowerCase();
      if (!SUPPORTED_EXTS.has(ext)) continue;
      raw.push({
        fullPath: path.join(subDir, filename),
        bodyPart,
        filename,
        key: `${bodyPart}/${filename}`,
      });
    }
  }

  // Sort clean canonical filenames before "(2)" or generic numbered variants
  raw.sort((a, b) => {
    const scoreDiff = fileRankScore(a.filename) - fileRankScore(b.filename);
    if (scoreDiff !== 0) return scoreDiff;
    return a.key.localeCompare(b.key);
  });

  const seenHashes = new Map<string, string>();
  return raw.map((item) => {
    const stat = fs.statSync(item.fullPath);
    const hash = crypto.createHash("sha256");
    hash.update(fs.readFileSync(item.fullPath));
    const sha256 = hash.digest("hex");
    const duplicateOf = seenHashes.get(sha256);
    if (!duplicateOf) {
      seenHashes.set(sha256, item.key);
    }
    return {
      ...item,
      sha256,
      bytes: stat.size,
      isGeneric: isGenericNumberedName(item.filename.replace(/\.[^.]+$/, "")),
      duplicateOf,
    };
  });
}

function formatFromFilename(filename: string): AssetFormat {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".gif") return "gif";
  if (ext === ".mp4") return "mp4";
  if (ext === ".png") return "png";
  if (ext === ".jpg" || ext === ".jpeg") return "jpg";
  return "other";
}

function generateContactSheets(jobs: { input: string; output: string }[]) {
  if (jobs.length === 0) return;
  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  const jobsFile = path.join(SHEETS_DIR, "jobs.json");
  fs.writeFileSync(jobsFile, JSON.stringify(jobs, null, 2));
  console.log(`Generating ${jobs.length} contact sheets via native AVFoundation...`);
  execFileSync("swift", [SWIFT_EXTRACTOR, jobsFile], { stdio: "inherit" });
}

async function classifyWithGemini(
  sheetPath: string,
  bodyPartHint: string,
  apiKey: string
): Promise<VisionClassification | null> {
  const imgBase64 = fs.readFileSync(sheetPath).toString("base64");
  const prompt = `You are a certified strength & conditioning coach labeling a 3-frame exercise contact sheet (start, mid, end of movement). Folder hint: "${bodyPartHint}".
Respond ONLY with strict JSON matching this schema:
{
  "name": "Clear Standard English Exercise Name (e.g., Dumbbell Goblet Squat, Cable Face Pull, Burpee)",
  "primaryMuscle": "One of: Chest, Upper Chest, Lats, Upper Back, Lower Back, Front Delts, Side Delts, Rear Delts, Shoulders, Biceps, Triceps, Forearms, Quads, Hamstrings, Glutes, Calves, Abs, Obliques, Core, Full Body",
  "secondaryMuscles": ["array of muscle names"],
  "movementPattern": "One of: push, pull, squat, hinge, lunge, carry, core, cardio, mobility, isolation",
  "equipment": ["subset of: bodyweight, dumbbell, barbell, cable, machine, kettlebell, band, smith-machine, bench, pullup-bar, ab-wheel, ball, plate"],
  "difficulty": "beginner | intermediate | advanced",
  "progressionLevel": 1 to 5 (1=easiest regression, 5=advanced variation),
  "clipType": "single | circuit | mobility_flow | exclude",
  "environment": "home | gym | both",
  "metricType": "weight_reps | reps | seconds | distance",
  "isUnilateral": true or false,
  "jointStress": ["subset of: knee, shoulder, lower_back, wrist, elbow, ankle"],
  "formCues": ["2-3 concise actionable coaching cues"]
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: "image/jpeg", data: imgBase64 } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;

  return JSON.parse(rawText) as VisionClassification;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const wantSheets = args.has("--sheets") || args.has("--sheets-only") || args.has("--vision");
  const sheetsOnly = args.has("--sheets-only");
  const wantVision = args.has("--vision");
  const visionAll = args.has("--vision-all");
  const wantSyncDb = args.has("--sync-db");

  const localFiles = walkLocalAssets(MEDIA_ROOT);
  const uniqueFiles = localFiles.filter((f) => !f.duplicateOf);
  const manifest: Record<string, ManifestEntry> = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"))
    : {};
  const visionCache: Record<string, VisionClassification> = fs.existsSync(VISION_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(VISION_CACHE_PATH, "utf-8"))
    : {};

  console.log(
    `Scanned ${localFiles.length} files (${uniqueFiles.length} unique, ${
      localFiles.length - uniqueFiles.length
    } byte-identical duplicates).`
  );

  // 1. Optional contact sheet generation (unique targets only)
  if (wantSheets) {
    const jobs = uniqueFiles
      .filter((f) => visionAll || f.isGeneric)
      .map((f) => ({
        input: f.fullPath,
        output: path.join(SHEETS_DIR, `${f.bodyPart}__${f.filename}.jpg`),
      }));
    generateContactSheets(jobs);
    if (sheetsOnly) {
      console.log(`Sheets generated in ${SHEETS_DIR}`);
      process.exit(0);
    }
  }

  // 2. Optional Gemini Vision classification for unique unnamed / uncached sheets
  if (wantVision) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("Missing GEMINI_API_KEY in .env.local or environment.");
      process.exit(1);
    }

    const targets = uniqueFiles.filter((f) => {
      if (visionCache[f.key]) return false;
      return visionAll || f.isGeneric;
    });

    console.log(
      `AI Vision targets to classify: ${targets.length} (cached: ${Object.keys(visionCache).length})`
    );
    let processed = 0;
    const concurrency = 4;
    const queue = [...targets];

    async function worker() {
      while (queue.length > 0) {
        const item = queue.shift();
        if (!item) break;
        const sheetPath = path.join(SHEETS_DIR, `${item.bodyPart}__${item.filename}.jpg`);
        if (!fs.existsSync(sheetPath)) continue;

        try {
          const parsed = await classifyWithGemini(sheetPath, item.bodyPart, apiKey!);
          if (parsed && parsed.name) {
            visionCache[item.key] = parsed;
            processed++;
            if (processed % 15 === 0 || queue.length === 0) {
              fs.writeFileSync(VISION_CACHE_PATH, JSON.stringify(visionCache, null, 2));
              console.log(`Vision progress: classified ${processed}, remaining ${queue.length}`);
            }
          }
        } catch (err) {
          console.error(`Vision failed for ${item.key}:`, err instanceof Error ? err.message : err);
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    fs.writeFileSync(VISION_CACHE_PATH, JSON.stringify(visionCache, null, 2));
  }

  // 3. Build unified enriched catalog
  const records: EnrichedRecord[] = [];
  let needsReviewCount = 0;
  let aiTaggedCount = 0;

  for (const f of localFiles) {
    const manifestEntry = manifest[f.key];
    const format = formatFromFilename(f.filename);
    const resourceType: "image" | "video" = format === "mp4" ? "video" : "image";
    const det = enrichAssetDeterministically(f.filename, f.bodyPart);
    const ai = visionCache[f.key] || (f.duplicateOf ? visionCache[f.duplicateOf] : undefined);

    const name = ai?.name?.trim() || det.cleanName;
    const canonicalSlug = canonicalizeExerciseSlug(name);
    const bodyPart = ai?.bodyPart?.trim() || det.correctedBodyPart || f.bodyPart;
    const primaryMuscle = ai?.primaryMuscle || det.primaryMuscle;
    const secondaryMuscles = ai?.secondaryMuscles?.length
      ? ai.secondaryMuscles
      : det.secondaryMuscles;
    const movementPattern = ai?.movementPattern || det.movementPattern;
    const equipment = ai?.equipment?.length ? ai.equipment : det.equipment;
    const difficulty = ai?.difficulty || det.difficulty;
    const progressionLevel =
      typeof ai?.progressionLevel === "number"
        ? ai.progressionLevel
        : inferProgressionLevel(name, difficulty, equipment);
    const clipType: AssetClipType =
      ai?.clipType || inferClipType(name, movementPattern);
    const environment = ai?.environment || det.environment;
    const metricType = ai?.metricType || det.metricType;
    const isUnilateral =
      typeof ai?.isUnilateral === "boolean" ? ai.isUnilateral : det.isUnilateral;
    const jointStress = ai?.jointStress?.length ? ai.jointStress : det.jointStress;
    const formCues = ai?.formCues?.length ? ai.formCues : det.formCues;
    const aiTagged = Boolean(ai);
    const needsReview = ai ? false : det.needsReview;

    if (!f.duplicateOf && aiTagged) aiTaggedCount++;
    if (!f.duplicateOf && needsReview) needsReviewCount++;

    const slug = f.filename
      .replace(/\.(gif|mp4|jpe?g|png)$/i, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    records.push({
      localKey: f.key,
      filename: f.filename,
      bodyPart,
      format,
      resourceType,
      sha256: f.sha256,
      bytes: manifestEntry?.bytes || f.bytes,
      url: manifestEntry?.url || "",
      publicId:
        manifestEntry?.publicId || `transform8/${f.bodyPart.toLowerCase()}/${slug}-${format}`,
      name,
      canonicalSlug,
      aliases: det.aliases,
      primaryMuscle,
      secondaryMuscles,
      movementPattern,
      equipment,
      difficulty,
      progressionLevel,
      clipType,
      isCanonicalPrimary: false,
      environment,
      metricType,
      isUnilateral,
      jointStress,
      formCues,
      tags: Array.from(
        new Set([
          ...det.tags,
          primaryMuscle.toLowerCase(),
          movementPattern,
          clipType,
          ...equipment,
          difficulty,
          environment,
        ])
      ).filter((t) => t && t !== "unknown"),
      aiTagged,
      needsReview,
      ...(f.duplicateOf ? { duplicateOf: f.duplicateOf } : {}),
    });
  }

  // Pick one canonical primary demo per canonicalSlug (prefer non-duplicate, non-excluded, mp4 > gif)
  const bestBySlug = new Map<string, { idx: number; score: number }>();
  const formatScore: Record<AssetFormat, number> = {
    mp4: 400,
    gif: 200,
    png: 100,
    jpg: 100,
    other: 50,
  };
  records.forEach((rec, idx) => {
    if (rec.duplicateOf || rec.clipType === "exclude") return;
    const score =
      formatScore[rec.format] +
      (rec.clipType === "single" ? 100 : 0) +
      (rec.aiTagged ? 50 : 0) +
      (rec.url ? 25 : 0) +
      Math.min(20, Math.floor(rec.bytes / 100_000));
    const cur = bestBySlug.get(rec.canonicalSlug);
    if (!cur || score > cur.score) {
      bestBySlug.set(rec.canonicalSlug, { idx, score });
    }
  });
  for (const { idx } of bestBySlug.values()) {
    records[idx].isCanonicalPrimary = true;
  }

  fs.writeFileSync(ENRICHED_OUTPUT_PATH, JSON.stringify(records, null, 2));
  console.log(
    `Enriched catalog written (${records.length} total | ${uniqueFiles.length} unique | ${bestBySlug.size} canonical exercises | aiTagged=${aiTaggedCount} | uniqueNeedsVision=${needsReviewCount}) -> scripts/enriched-assets.json`
  );

  // 4. Optional MongoDB sync
  if (wantSyncDb) {
    await connectDB();
    let synced = 0;
    for (const r of records) {
      if (!r.url) continue;
      await ExerciseAsset.findOneAndUpdate(
        { publicId: r.publicId },
        {
          $set: {
            name: r.name,
            canonicalSlug: r.canonicalSlug,
            filename: r.filename,
            aliases: r.aliases,
            bodyPart: r.bodyPart,
            primaryMuscle: r.primaryMuscle,
            secondaryMuscles: r.secondaryMuscles,
            movementPattern: r.movementPattern,
            equipment: r.equipment,
            difficulty: r.difficulty,
            progressionLevel: r.progressionLevel,
            clipType: r.clipType,
            isCanonicalPrimary: r.isCanonicalPrimary,
            environment: r.environment,
            metricType: r.metricType,
            isUnilateral: r.isUnilateral,
            jointStress: r.jointStress,
            formCues: r.formCues,
            resourceType: r.resourceType,
            format: r.format,
            url: r.url,
            publicId: r.publicId,
            bytes: r.bytes,
            source: "cloudinary",
            tags: r.tags,
            aiTagged: r.aiTagged,
            needsReview: r.needsReview,
            duplicateOf: r.duplicateOf,
          },
        },
        { upsert: true }
      );
      synced++;
    }
    console.log(`Synced ${synced} enriched assets to MongoDB.`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
