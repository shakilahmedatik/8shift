export type WeightUnit = "kg" | "lbs";

const KG_TO_LBS = 2.2046226218;

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg) || kg <= 0) return 0;
  if (unit === "kg") return Math.round(kg * 10) / 10;
  return Math.round((kg * KG_TO_LBS) * 2) / 2; // round to nearest 0.5 lb
}

export function displayToKg(val: number, unit: WeightUnit): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (unit === "kg") return Math.round(val * 100) / 100;
  return Math.round((val / KG_TO_LBS) * 100) / 100;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  const converted = kgToDisplay(kg, unit);
  return `${converted} ${unit}`;
}

export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  // Epley formula
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function calculatePlatesPerSide(
  totalWeight: number,
  unit: WeightUnit
): {
  barWeight: number;
  plates: { plate: number; count: number }[];
  remainder: number;
} {
  const barWeight = unit === "kg" ? 20 : 45;
  const available =
    unit === "kg"
      ? [25, 20, 15, 10, 5, 2.5, 1.25]
      : [45, 35, 25, 10, 5, 2.5];

  if (totalWeight <= barWeight) {
    return { barWeight, plates: [], remainder: 0 };
  }

  let perSide = (totalWeight - barWeight) / 2;
  const plates: { plate: number; count: number }[] = [];

  for (const p of available) {
    const count = Math.floor(perSide / p + 1e-6);
    if (count > 0) {
      plates.push({ plate: p, count });
      perSide -= count * p;
    }
  }

  return {
    barWeight,
    plates,
    remainder: Math.round(perSide * 100) / 100,
  };
}

export function formatPlateBreakdownHint(
  totalWeight: number,
  unit: WeightUnit
): string {
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) return "";
  const { barWeight, plates, remainder } = calculatePlatesPerSide(totalWeight, unit);
  if (totalWeight < barWeight) return "";
  if (totalWeight === barWeight || plates.length === 0) {
    return `Bar only (${barWeight} ${unit})`;
  }
  const list = plates.map((p) => `${p.count}×${p.plate}`).join(" + ");
  const rem = remainder > 0 ? ` (+${remainder})` : "";
  return `Per side (${barWeight} ${unit} bar): ${list} ${unit}${rem}`;
}

export function isPlateLoadedExercise(
  name: string,
  equipment: string[] = []
): boolean {
  const lowerEq = equipment.map((e) => e.toLowerCase());
  if (lowerEq.some((e) => e === "barbell" || e === "smith-machine")) {
    return true;
  }
  const lower = name.toLowerCase();
  if (/dumbbell|cable|machine|band|kettlebell|bodyweight|push-up|pull-up/i.test(lower)) {
    return /smith/i.test(lower);
  }
  return /barbell|bench press|back squat|front squat|deadlift|overhead press|military press|skull crusher|hip thrust|bent-over row/i.test(
    lower
  );
}
