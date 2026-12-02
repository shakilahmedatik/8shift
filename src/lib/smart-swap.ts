import type { AssetDifficulty, AssetMetricType } from "@/models/ExerciseAsset";

export interface SwapCandidate {
  _id: string;
  name: string;
  canonicalSlug?: string;
  bodyPart: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  movementPattern?: string;
  equipment?: string[];
  difficulty?: AssetDifficulty;
  progressionLevel?: number;
  clipType?: string;
  environment?: string;
  metricType?: AssetMetricType;
  jointStress?: string[];
  formCues?: string[];
  format: string;
  url: string;
}

export interface RankedSwapResult extends SwapCandidate {
  score: number;
  matchReasons: string[];
  jointCaution?: string;
  equipmentMatch: boolean;
  variantCount?: number;
}

export interface SmartSwapRequest {
  bodyPart?: string;
  movementPattern?: string;
  primaryMuscle?: string;
  equipmentAccess?: string[];
  excludedJoints?: string[];
  experienceLevel?: "beginner" | "intermediate" | "advanced";
  preferredMode?: "home" | "gym";
  jointSafeOnly?: boolean;
}

export function matchesUserEquipment(
  exerciseEquipment?: string[],
  userEquipmentAccess?: string[]
): boolean {
  const userEq = new Set((userEquipmentAccess || []).map((e) => e.toLowerCase()));
  if (userEq.size === 0) return true;
  const requiredEq = (exerciseEquipment || [])
    .map((e) => e.toLowerCase())
    .filter((e) => e !== "bodyweight");
  if (requiredEq.length === 0) return true;
  return requiredEq.every((e) => userEq.has(e));
}

export function rankSmartSwaps(
  candidates: SwapCandidate[],
  req: SmartSwapRequest
): RankedSwapResult[] {
  const excluded = new Set((req.excludedJoints || []).map((j) => j.toLowerCase()));
  const targetBp = (req.bodyPart || "").toLowerCase();
  const targetPattern = (req.movementPattern || "").toLowerCase();
  const targetMuscle = (req.primaryMuscle || "").toLowerCase();

  const ranked: RankedSwapResult[] = [];

  for (const c of candidates) {
    const cStress = (c.jointStress || []).map((j) => j.toLowerCase());
    const overlappingJoints = cStress.filter((j) => excluded.has(j));

    if (req.jointSafeOnly && overlappingJoints.length > 0) {
      continue;
    }

    let score = 0;
    const reasons: string[] = [];

    if (
      targetPattern &&
      targetPattern !== "unknown" &&
      (c.movementPattern || "").toLowerCase() === targetPattern
    ) {
      score += 40;
      reasons.push(`Same ${targetPattern} pattern`);
    }

    if (
      targetMuscle &&
      (c.primaryMuscle || "").toLowerCase() === targetMuscle
    ) {
      score += 35;
      reasons.push(`Targets ${c.primaryMuscle}`);
    } else if (
      targetMuscle &&
      (c.secondaryMuscles || []).some((m) => m.toLowerCase() === targetMuscle)
    ) {
      score += 15;
    }

    if (targetBp && c.bodyPart.toLowerCase() === targetBp) {
      score += 20;
    }

    const cEq = (c.equipment || []).map((e) => e.toLowerCase());
    const equipmentMatch = matchesUserEquipment(cEq, req.equipmentAccess);

    if (equipmentMatch) {
      score += 25;
      if (cEq.length > 0) {
        reasons.push(`Matches ${cEq.slice(0, 2).join(" + ")}`);
      }
    } else {
      score -= 45;
    }

    if (overlappingJoints.length === 0 && excluded.size > 0) {
      score += 20;
      reasons.push(`${Array.from(excluded).join("/")}-safe`);
    } else if (overlappingJoints.length > 0) {
      score -= 35 * overlappingJoints.length;
    }

    if (req.experienceLevel && c.difficulty === req.experienceLevel) {
      score += 10;
      reasons.push(`${c.difficulty} level`);
    } else if (req.experienceLevel === "beginner" && c.difficulty === "advanced") {
      score -= 20;
    }

    if (
      req.preferredMode &&
      (c.environment === req.preferredMode || c.environment === "both")
    ) {
      score += 8;
    }

    ranked.push({
      ...c,
      score,
      matchReasons: reasons.slice(0, 3),
      equipmentMatch,
      ...(overlappingJoints.length > 0
        ? { jointCaution: `Stresses ${overlappingJoints.join(", ")}` }
        : {}),
    });
  }

  ranked.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return ranked;
}
