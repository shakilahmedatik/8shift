import type {
  AssetDifficulty,
  AssetEnvironment,
  AssetFormat,
  AssetMetricType,
} from "@/models/ExerciseAsset";

export interface EnrichedTaxonomy {
  cleanName: string;
  aliases: string[];
  primaryMuscle: string;
  secondaryMuscles: string[];
  movementPattern: string;
  equipment: string[];
  difficulty: AssetDifficulty;
  environment: AssetEnvironment;
  metricType: AssetMetricType;
  isUnilateral: boolean;
  jointStress: string[];
  formCues: string[];
  tags: string[];
  needsReview: boolean;
}

const TYPO_AND_TRANSLATION_MAP: [RegExp, string][] = [
  [/\bAlternando\b/gi, "Alternating"],
  [/\bVoador\s+Inverted\b/gi, "Reverse Pec Deck Fly"],
  [/\bVoador\s+Reverse\b/gi, "Reverse Pec Deck Fly"],
  [/\bVoador\s+Machine\b/gi, "Pec Deck Fly Machine"],
  [/\bVoador\b/gi, "Pec Deck Fly"],
  [/\bBulgaro\b/gi, "Bulgarian Split"],
  [/\bAfastados\b/gi, "Wide Stance"],
  [/\bJuntos\b/gi, "Close Stance"],
  [/\bUma\s+Leg\b/gi, "Single Leg"],
  [/\bLado\b/gi, "Side"],
  [/\bApoios\b/gi, "Kneeling"],
  [/\bFlog\b/gi, "Frog"],
  [/\bKettibel\b/gi, "Kettlebell"],
  [/\bMaschine\b/gi, "Machine"],
  [/\bSmth\b/gi, "Smith Machine"],
  [/\bUni\b/gi, "Single Arm"],
  [/\bWeight\s+Body\b/gi, "Bodyweight"],
  [/\bBenefits\s+Of\s+Farmers\s+Walks\b/gi, "Farmer's Carry"],
];

export function isGenericNumberedName(rawName: string): boolean {
  return /^(abs|arms|back|chest|legs|shoulders|uncertain)\s+exercise\s+\d+$/i.test(
    rawName.trim()
  );
}

export function normalizeExerciseName(filenameOrName: string): {
  cleanName: string;
  rawName: string;
  format: AssetFormat;
} {
  const lower = filenameOrName.toLowerCase();
  let format: AssetFormat = "other";
  if (lower.endsWith(".gif")) format = "gif";
  else if (lower.endsWith(".mp4")) format = "mp4";
  else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) format = "jpg";
  else if (lower.endsWith(".png")) format = "png";

  const rawName = filenameOrName
    .replace(/\.(gif|mp4|jpe?g|png)$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  let clean = rawName
    .replace(/\s*\(\d+\)$/, "")
    .replace(/\s+\d+$/, (m) => (isGenericNumberedName(rawName) ? m : ""))
    .trim();

  for (const [pattern, replacement] of TYPO_AND_TRANSLATION_MAP) {
    clean = clean.replace(pattern, replacement);
  }

  clean = clean.replace(/\s+/g, " ").trim();
  return { cleanName: clean || rawName, rawName, format };
}

function inferEquipment(text: string): string[] {
  const eq = new Set<string>();
  if (/\b(barbell|ez bar|w bar|hex bar)\b/.test(text)) eq.add("barbell");
  if (/\b(dumbbell|dumbbells|db|arnold press)\b/.test(text)) eq.add("dumbbell");
  if (/\b(cable|crossover|pulldown|pushdown|face pull)\b/.test(text)) eq.add("cable");
  if (/\b(smith)\b/.test(text)) eq.add("smith-machine");
  if (/\b(machine|leg press|hack squat|pec deck|adductor|abductor|assisted)\b/.test(text))
    eq.add("machine");
  if (/\b(kettlebell)\b/.test(text)) eq.add("kettlebell");
  if (/\b(band|banded)\b/.test(text)) eq.add("band");
  if (/\b(ball|medball|stability)\b/.test(text)) eq.add("ball");
  if (/\b(bench)\b/.test(text)) eq.add("bench");
  if (/\b(pull[- ]?up|chin[- ]?up|hanging|parallel bar|bar dip|assisted dip)\b/.test(text))
    eq.add("pullup-bar");
  if (/\b(ab wheel|wheel)\b/.test(text)) eq.add("ab-wheel");
  if (/\b(plate)\b/.test(text)) eq.add("plate");

  if (
    eq.size === 0 ||
    /\b(bodyweight|push[- ]?up|plank|crunch|sit[- ]?up|mountain climber|superman|glute bridge|lunge free|sumo squat free|inverted row|pistol|jump squat)\b/.test(
      text
    )
  ) {
    if (eq.size === 0) eq.add("bodyweight");
  }
  return Array.from(eq);
}

function inferEnvironment(equipment: string[]): AssetEnvironment {
  const gymOnly = new Set(["cable", "machine", "smith-machine"]);
  const hasGymOnly = equipment.some((e) => gymOnly.has(e));
  if (hasGymOnly) return "gym";
  if (
    equipment.includes("bodyweight") ||
    equipment.includes("band") ||
    equipment.includes("ab-wheel")
  ) {
    return "both";
  }
  if (equipment.includes("dumbbell") || equipment.includes("kettlebell")) {
    return "both";
  }
  if (equipment.includes("barbell")) return "gym";
  return "both";
}

function inferMusclesAndPattern(
  text: string,
  bodyPart: string
): {
  primaryMuscle: string;
  secondaryMuscles: string[];
  movementPattern: string;
} {
  const bp = bodyPart.toLowerCase();

  if (/\b(plank|isometric|hollow|dead bug)\b/.test(text)) {
    return { primaryMuscle: "Core", secondaryMuscles: ["Shoulders"], movementPattern: "core" };
  }
  if (/\b(crunch|sit[- ]?up|leg raise|knee raise|ab wheel|twist|oblique)\b/.test(text)) {
    return { primaryMuscle: "Abs", secondaryMuscles: ["Obliques"], movementPattern: "core" };
  }
  if (/\b(squat|leg press|hack)\b/.test(text)) {
    return { primaryMuscle: "Quads", secondaryMuscles: ["Glutes", "Core"], movementPattern: "squat" };
  }
  if (/\b(lunge|split squat|step[- ]?up)\b/.test(text)) {
    return { primaryMuscle: "Quads", secondaryMuscles: ["Glutes", "Hamstrings"], movementPattern: "lunge" };
  }
  if (/\b(deadlift|stiff[- ]?leg|romanian|good morning|swing|back extension)\b/.test(text)) {
    return { primaryMuscle: "Hamstrings", secondaryMuscles: ["Glutes", "Lower Back"], movementPattern: "hinge" };
  }
  if (/\b(hip thrust|glute|bridge)\b/.test(text)) {
    return { primaryMuscle: "Glutes", secondaryMuscles: ["Hamstrings"], movementPattern: "hinge" };
  }
  if (/\b(calf)\b/.test(text)) {
    return { primaryMuscle: "Calves", secondaryMuscles: [], movementPattern: "isolation" };
  }
  if (/\b(farmer|carry|walk)\b/.test(text)) {
    return { primaryMuscle: "Forearms", secondaryMuscles: ["Traps", "Core"], movementPattern: "carry" };
  }
  if (/\b(bench press|push[- ]?up|chest press|dip)\b/.test(text)) {
    return { primaryMuscle: "Chest", secondaryMuscles: ["Triceps", "Front Delts"], movementPattern: "push" };
  }
  if (/\b(fly|pec deck|crossover)\b/.test(text)) {
    return { primaryMuscle: "Chest", secondaryMuscles: ["Front Delts"], movementPattern: "isolation" };
  }
  if (/\b(shoulder press|overhead press|arnold|push press|jerk)\b/.test(text)) {
    return { primaryMuscle: "Shoulders", secondaryMuscles: ["Triceps"], movementPattern: "push" };
  }
  if (/\b(lateral raise|front raise|upright row|face pull|reverse)\b/.test(text)) {
    return { primaryMuscle: "Shoulders", secondaryMuscles: ["Upper Back"], movementPattern: "isolation" };
  }
  if (/\b(row|pulldown|pull[- ]?up|chin[- ]?up)\b/.test(text)) {
    return { primaryMuscle: "Lats", secondaryMuscles: ["Biceps", "Rear Delts"], movementPattern: "pull" };
  }
  if (/\b(shrug)\b/.test(text)) {
    return { primaryMuscle: "Traps", secondaryMuscles: ["Forearms"], movementPattern: "pull" };
  }
  if (/\b(curl)\b/.test(text)) {
    return { primaryMuscle: "Biceps", secondaryMuscles: ["Forearms"], movementPattern: "isolation" };
  }
  if (/\b(tricep|pushdown|skull crusher|kickback)\b/.test(text)) {
    return { primaryMuscle: "Triceps", secondaryMuscles: [], movementPattern: "isolation" };
  }
  if (/\b(mountain climber|burpee|jumping|jump)\b/.test(text)) {
    return { primaryMuscle: "Full Body", secondaryMuscles: ["Core", "Quads"], movementPattern: "cardio" };
  }

  const fallbackMuscle: Record<string, string> = {
    chest: "Chest",
    back: "Back",
    shoulders: "Shoulders",
    arms: "Arms",
    legs: "Quads & Glutes",
    abs: "Abs",
  };
  return {
    primaryMuscle: fallbackMuscle[bp] || bodyPart,
    secondaryMuscles: [],
    movementPattern: "unknown",
  };
}

function inferDifficulty(text: string, equipment: string[]): AssetDifficulty {
  if (
    /\b(pistol|muscle[- ]?up|clapping|plyometric|dragon|planche|clean|snatch|jerk|deficit|nordic)\b/.test(
      text
    )
  ) {
    return "advanced";
  }
  if (
    /\b(assisted|kneeling|incline push|glute bridge|machine|seated|crunch|plank|calf)\b/.test(
      text
    ) ||
    equipment.includes("machine")
  ) {
    return "beginner";
  }
  return "intermediate";
}

function inferJointStress(text: string, pattern: string): string[] {
  const stress = new Set<string>();
  if (pattern === "squat" || pattern === "lunge" || /\b(leg extension|jump)\b/.test(text)) {
    stress.add("knee");
  }
  if (
    /\b(overhead|shoulder press|upright row|lateral raise|dip|bench press|fly)\b/.test(
      text
    )
  ) {
    stress.add("shoulder");
  }
  if (/\b(deadlift|romanian|stiff[- ]?leg|good morning|back extension|barbell row)\b/.test(text)) {
    stress.add("lower_back");
  }
  if (/\b(push[- ]?up|plank|skull crusher|curl|bench)\b/.test(text)) {
    stress.add("wrist");
  }
  return Array.from(stress);
}

function inferStarterCues(pattern: string, metricType: AssetMetricType): string[] {
  if (metricType === "seconds") {
    return [
      "Brace your core and keep a neutral spine throughout the hold.",
      "Breathe steadily — do not hold your breath under tension.",
      "Stop the set if form collapses or joints begin to ache.",
    ];
  }
  switch (pattern) {
    case "push":
      return [
        "Set shoulders down and back before initiating the press.",
        "Lower under control (2–3 sec) and press explosively without locking joints hard.",
        "Keep ribs stacked over hips to protect the lower back.",
      ];
    case "pull":
      return [
        "Initiate each rep by retracting your shoulder blades, not yanking with arms.",
        "Pause briefly at peak contraction and control the eccentric return.",
        "Keep your torso stable and avoid momentum swinging.",
      ];
    case "squat":
    case "lunge":
      return [
        "Keep full foot tripod contact (heel, big toe, pinky toe) rooted to the floor.",
        "Track knees in line with toes as you descend under control.",
        "Drive through mid-foot while keeping your chest tall and core braced.",
      ];
    case "hinge":
      return [
        "Push hips back toward the wall behind you while keeping shins near vertical.",
        "Keep weight close to your body and maintain a flat, braced spine.",
        "Drive hips forward at lockout by squeezing glutes—avoid hyperextending your back.",
      ];
    default:
      return [
        "Move through a pain-free, controlled range of motion on every rep.",
        "Maintain steady breathing and tension on the target muscle.",
      ];
  }
}

export function enrichAssetDeterministically(
  filenameOrName: string,
  bodyPart: string
): EnrichedTaxonomy {
  const { cleanName, rawName, format } = normalizeExerciseName(filenameOrName);
  const generic = isGenericNumberedName(rawName);
  const text = `${cleanName} ${rawName}`.toLowerCase();

  const equipment = generic ? [] : inferEquipment(text);
  const environment = generic ? "both" : inferEnvironment(equipment);
  const { primaryMuscle, secondaryMuscles, movementPattern } = generic
    ? { primaryMuscle: bodyPart, secondaryMuscles: [], movementPattern: "unknown" }
    : inferMusclesAndPattern(text, bodyPart);

  const isUnilateral =
    !generic &&
    /\b(single|one arm|one leg|alternating|unilateral|bulgarian|lunge|split)\b/.test(
      text
    );

  const metricType: AssetMetricType =
    !generic && /\b(plank|hold|wall sit|isometric|superman)\b/.test(text)
      ? "seconds"
      : !generic && /\b(carry|walk|farmer)\b/.test(text)
      ? "distance"
      : "weight_reps";

  const difficulty = generic ? "intermediate" : inferDifficulty(text, equipment);
  const jointStress = generic ? [] : inferJointStress(text, movementPattern);
  const formCues = generic ? [] : inferStarterCues(movementPattern, metricType);

  const aliases = Array.from(
    new Set(
      [rawName !== cleanName ? rawName : ""].filter((x) => x.trim().length > 0)
    )
  );

  const tags = Array.from(
    new Set(
      [
        bodyPart.toLowerCase(),
        format,
        primaryMuscle.toLowerCase(),
        movementPattern,
        ...equipment,
        difficulty,
        environment,
        isUnilateral ? "unilateral" : "",
      ].filter((t) => t && t !== "unknown")
    )
  );

  return {
    cleanName,
    aliases,
    primaryMuscle,
    secondaryMuscles,
    movementPattern,
    equipment,
    difficulty,
    environment,
    metricType,
    isUnilateral,
    jointStress,
    formCues,
    tags,
    needsReview: generic,
  };
}
