import type {
  AssetClipType,
  AssetDifficulty,
  AssetEnvironment,
  AssetFormat,
  AssetMetricType,
} from "@/models/ExerciseAsset";

export interface EnrichedTaxonomy {
  cleanName: string;
  canonicalSlug: string;
  correctedBodyPart?: string;
  aliases: string[];
  primaryMuscle: string;
  secondaryMuscles: string[];
  movementPattern: string;
  equipment: string[];
  difficulty: AssetDifficulty;
  progressionLevel: number;
  clipType: AssetClipType;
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
  [/\bCrcifixo\s+Inverto\s+Machine\b/gi, "Reverse Pec Deck Fly"],
  [/\bCrcifixo\b/gi, "Chest Fly"],
  [/\bBulgaro\b/gi, "Bulgarian Split"],
  [/\bSpuat\b/gi, "Squat"],
  [/\bAfastados\b/gi, "Wide Stance"],
  [/\bJuntos\b/gi, "Close Stance"],
  [/\bUma\s+Leg\b/gi, "Single Leg"],
  [/\bLado\b/gi, "Side"],
  [/\bTorso\s+Apoiado\b/gi, "Chest-Supported"],
  [/\bApoiado\b/gi, "Supported"],
  [/\bApoaiado\s+On\s+Pareda\b/gi, "Against Wall"],
  [/\bApoios\b/gi, "Kneeling"],
  [/\bParede\b/gi, "Wall"],
  [/\bFlog\b/gi, "Frog"],
  [/\bKettibel\b/gi, "Kettlebell"],
  [/\bMaschine\b/gi, "Machine"],
  [/\bMaquiba\b/gi, "Machine"],
  [/\bParalela\b/gi, "Parallel Bars"],
  [/\bParalelo\b/gi, "Parallel"],
  [/\bSmth\b/gi, "Smith Machine"],
  [/\bCorss\b/gi, "Cable Crossover"],
  [/\bHaltrers\b/gi, "Dumbbells"],
  [/\bAlteres\b/gi, "Dumbbells"],
  [/\bWeight\s+Body\b/gi, "Bodyweight"],
  [/\bWeightedsitups\b/gi, "Weighted Sit-Ups"],
  [/\bBenefits\s+Of\s+Farmers\s+Walks\b/gi, "Farmer's Carry"],
  [/\bSupindo\s+Straight\b/gi, "Flat Bench Press"],
  [/\bBench\s+Reto\b/gi, "Flat Bench"],
  [/\bBench\s+Romano\b/gi, "Roman Chair"],
  [/\bBench\s+Roman\b/gi, "Roman Chair"],
  [/\bWithout\s+Dispositivo\s+Bench\b/gi, "On Floor"],
  [/\bHiperextensoes\b/gi, "Back Extension"],
  [/\bEnge\s+Klimmzuege\s+Obergriff\b/gi, "Close-Grip Pronated Pull-Up"],
  [/\bPulley\s+Costa\b/gi, "Behind-Neck Lat Pulldown"],
  [/\bPuxador\s+Back\s+Behind\s+Machine\b/gi, "Behind-Neck Lat Pulldown Machine"],
  [/\bPuxador\b/gi, "Lat Pulldown"],
  [/\bPegaga\s+Fechda\b/gi, "Close-Grip"],
  [/\bPulley\s+Front\b/gi, "Front Lat Pulldown"],
  [/\bPulley\s+Grip\b/gi, "Lat Pulldown"],
  [/\bRemanda\s+Curvada\b/gi, "Bent-Over Row"],
  [/\bRemanda\s+High\b/gi, "Upright Row"],
  [/\bRemanda\b/gi, "Row"],
  [/\bRemador\s+Legs\s+Extendidas\b/gi, "V-Up Sit-Up"],
  [/\bAbs\s+Infra\s+Supported\b/gi, "Vertical Knee Raise"],
  [/\bAbs\s+Infra\b/gi, "Leg Raise"],
  [/\bAbs\s+Tesoura\b/gi, "Scissor Kicks"],
  [/\bAbs\s+Weighted\s+Nos\s+Feet\b/gi, "Weighted Hanging Leg Raise"],
  [/\bAbdominal\s+Crunch\s+With\s+Weighted\b/gi, "Weighted Abdominal Crunch"],
  [/\bSupported\s+Of\s+Front\s+Of\s+Knees\b/gi, "Knee Push-Up"],
  [/\bSupported\s+Of\s+Front\s+Grip\s+Close-grip\s+Wall\b/gi, "Close-Grip Wall Push-Up"],
  [/\bSupported\s+Of\s+Front\b/gi, "Push-Up"],
  [/\bDumbbell\s+Covers\s+On\s+Stability\s+Ball\s+Suica\b/gi, "Stability Ball Dumbbell Fly"],
  [/\bDumbbell\s+Covers\b/gi, "Dumbbell Chest Fly"],
  [/\bStability\s+Ball\s+Suica\b/gi, "Stability Ball"],
  [/\bPatada\s+Blateral\b/gi, "Bilateral Kickback"],
  [/\bPatada\b/gi, "Kickback"],
  [/\bPateda\b/gi, "Kickback"],
  [/\bTresta\b/gi, "Skull Crusher"],
  [/\bExtencao\s+Of\s+Elbow\b/gi, "Triceps Extension"],
  [/\bEnrolar\b/gi, "Wrist Roller"],
  [/\bFlexora\b/gi, "Leg Curl"],
  [/\bAdutora\b/gi, "Hip Adductor"],
  [/\bLevantamento\s+Tarra\b/gi, "Deadlift"],
  [/\bLevantamento\s+Terrra\b/gi, "Deadlift"],
  [/\bFrente\b/gi, "Front"],
  [/\bPassada\s+Para\s+Behind\b/gi, "Reverse Lunge"],
  [/\bPassada\s+Front\b/gi, "Forward Lunge"],
  [/\bPassada\b/gi, "Walking Lunge"],
  [/\bRetrocesso\b/gi, "Reverse Lunge"],
  [/\bAviaao\b/gi, "Single-Leg RDL (Airplane)"],
  [/\bFlexion\s+Plantar\b/gi, "Standing Calf Raise"],
  [/\bFlexionados\b/gi, "Bent"],
  [/\bDesenvolmento\b/gi, "Shoulder Press"],
  [/\bDesnvolvimento\b/gi, "Shoulder Press"],
  [/\bRaise\s+Letaral\b/gi, "Lateral Raise"],
  [/\bMedball\b/gi, "Medicine Ball"],
  [/\bBiceps\s+Pulley\s+High\s+Dupla\b/gi, "High Cable Double Bicep Curl"],
  [/\bUni\b/gi, "Single Arm"],
  [/\bSingle-side\b/gi, "Single-Side"],
];

export function isGenericNumberedName(rawName: string): boolean {
  return /^(abs|arms|back|chest|legs|shoulders|uncertain)\s+exercise\s+\d+$/i.test(
    rawName.trim()
  );
}

export function canonicalizeExerciseSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/\bpush[- ]?ups?\b/g, "push up")
    .replace(/\bpull[- ]?ups?\b/g, "pull up")
    .replace(/\bchin[- ]?ups?\b/g, "chin up")
    .replace(/\bsit[- ]?ups?\b/g, "sit up")
    .replace(/\bdumbbells\b/g, "dumbbell")
    .replace(/\bkettlebells\b/g, "kettlebell")
    .replace(/\bbiceps\b/g, "bicep")
    .replace(/\bflys\b|\bflies\b/g, "fly")
    .replace(/\bcrunches\b/g, "crunch")
    .replace(/\braises\b/g, "raise")
    .replace(/\blunges\b/g, "lunge")
    .replace(/\bsquats\b/g, "squat")
    .replace(/\bcurls\b/g, "curl")
    .replace(/\bextensions\b/g, "extension")
    .replace(/\bpresses\b/g, "press")
    .replace(/\brows\b/g, "row")
    .replace(/\bdips\b/g, "dip")
    .replace(/\bpulldowns\b/g, "pulldown")
    .replace(/\bkickbacks\b/g, "kickback")
    .replace(/\bwith\b/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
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

export function inferClipType(
  name: string,
  movementPattern?: string
): AssetClipType {
  const text = name.toLowerCase();
  if (
    /\b(uncertain|montage|variations)\b/.test(text)
  ) {
    return "exclude";
  }
  if (
    /\b(mobility|posture sequence|stretching flow|flow)\b/.test(text) &&
    (movementPattern === "mobility" || /\b(multi-part|sequence|flow)\b/.test(text))
  ) {
    return "mobility_flow";
  }
  if (/\b(circuit|combo)\b/.test(text) || (text.includes("&") && text.includes(","))) {
    return "circuit";
  }
  return "single";
}

function inferEquipment(text: string): string[] {
  const eq = new Set<string>();
  if (/\b(barbell|ez bar|w bar|hex bar|barbell w|skull crusher)\b/.test(text)) {
    eq.add("barbell");
  }
  if (/\b(dumbbell|dumbbells|db|arnold press|svend)\b/.test(text)) {
    eq.add("dumbbell");
  }
  if (/\b(cable|pulley|crossover|pulldown|pushdown|face pull)\b/.test(text)) {
    eq.add("cable");
  }
  if (/\b(smith)\b/.test(text)) eq.add("smith-machine");
  if (
    /\b(machine|leg press|hack squat|pec deck|adductor|abductor|assisted|preacher|parallel bars)\b/.test(
      text
    )
  ) {
    eq.add("machine");
  }
  if (/\b(kettlebell)\b/.test(text)) eq.add("kettlebell");
  if (/\b(band|banded)\b/.test(text)) eq.add("band");
  if (/\b(ball|medball|medicine ball|stability)\b/.test(text)) eq.add("ball");
  if (/\b(bench|roman chair)\b/.test(text)) eq.add("bench");
  if (
    /\b(pull[- ]?ups?|chin[- ]?ups?|hanging|parallel bar|bar dip|assisted dip|chest dip|triceps? dip)\b/.test(
      text
    )
  ) {
    eq.add("pullup-bar");
  }
  if (/\b(ab wheel|wheel|roller)\b/.test(text)) eq.add("ab-wheel");
  if (/\b(plate|weighted)\b/.test(text) && !eq.has("dumbbell") && !eq.has("barbell")) {
    eq.add("plate");
  }
  if (/\b(landmine)\b/.test(text)) eq.add("barbell");

  if (
    eq.size === 0 ||
    /\b(bodyweight|push[- ]?ups?|plank|crunch|sit[- ]?ups?|mountain climber|superman|glute bridge|lunge free|sumo squat free|inverted row|pistol|jump squat)\b/.test(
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
  correctedBodyPart?: string;
} {
  const bp = bodyPart.toLowerCase();

  if (
    bp === "legs" &&
    (/\bhip\s+(?:abduct|adduct)/.test(text) ||
      /\b(abduction of hip|adduction on pulley|hip adduction|hip abduction)\b/.test(text))
  ) {
    return {
      primaryMuscle: "Glutes",
      secondaryMuscles: ["Quads"],
      movementPattern: "isolation",
    };
  }
  if (/\b(plank|isometric|hollow|dead bug)\b/.test(text)) {
    return { primaryMuscle: "Core", secondaryMuscles: ["Shoulders"], movementPattern: "core" };
  }
  if (
    /\b(crunch(?:es)?|sit[- ]?ups?|leg raises?|knee raises?|ab wheel|twist|oblique|scissor|frog|butterfly|dragon flag|v[- ]?up|v sit|hip flexion|lateral flexion|trunk rotation|abs?)\b/.test(
      text
    ) &&
    bp === "abs"
  ) {
    return { primaryMuscle: "Abs", secondaryMuscles: ["Obliques"], movementPattern: "core" };
  }
  if (/\b(squats?|leg press|hack|leg extension)\b/.test(text)) {
    return {
      primaryMuscle: "Quads",
      secondaryMuscles: /\bleg extension\b/.test(text) ? [] : ["Glutes", "Core"],
      movementPattern: /\bleg extension\b/.test(text) ? "isolation" : "squat",
    };
  }
  if (/\b(lunges?|split squat|step[- ]?ups?)\b/.test(text)) {
    return { primaryMuscle: "Quads", secondaryMuscles: ["Glutes", "Hamstrings"], movementPattern: "lunge" };
  }
  if (
    /\b(deadlifts?|stiff[- ]?leg|romanian|rdl|good morning|swing|back extension|hyperextension|extension of torso|roman chair|superman|clean)\b/.test(
      text
    )
  ) {
    return {
      primaryMuscle: bp === "back" ? "Lower Back" : "Hamstrings",
      secondaryMuscles: ["Glutes", "Lower Back"],
      movementPattern: "hinge",
    };
  }
  if (/\b(leg curl)\b/.test(text)) {
    return { primaryMuscle: "Hamstrings", secondaryMuscles: ["Calves"], movementPattern: "isolation" };
  }
  if (/\b(hip thrust|glute|glutes on bench|bridge|frog pump|hip extension|kickback)\b/.test(text) && bp === "legs") {
    return { primaryMuscle: "Glutes", secondaryMuscles: ["Hamstrings"], movementPattern: "hinge" };
  }
  if (/\b(calf|calves)\b/.test(text)) {
    return { primaryMuscle: "Calves", secondaryMuscles: [], movementPattern: "isolation" };
  }
  if (/\b(farmer|carry|walk)\b/.test(text)) {
    return { primaryMuscle: "Forearms", secondaryMuscles: ["Traps", "Core"], movementPattern: "carry" };
  }
  if (/\b(bench press|push[- ]?ups?|chest press|floor press|incline press|decline press|svend|dips?|chest on parallel)\b/.test(text)) {
    const isArms = bp === "arms";
    return {
      primaryMuscle: isArms ? "Triceps" : "Chest",
      secondaryMuscles: isArms ? ["Chest", "Front Delts"] : ["Triceps", "Front Delts"],
      movementPattern: "push",
    };
  }
  if (/\b(fly|flys|flies|pec dec|pec deck|crossover|pull[- ]?overs?)\b/.test(text)) {
    const isRear = /\breverse\b/.test(text);
    return {
      primaryMuscle: isRear ? "Rear Delts" : bp === "back" ? "Lats" : "Chest",
      secondaryMuscles: bp === "back" ? ["Upper Back"] : ["Front Delts"],
      movementPattern: "isolation",
    };
  }
  if (/\b(shoulder press|overhead press|military press|arnold|push press|landmine press|pin press|behind the neck press|jerk)\b/.test(text)) {
    return { primaryMuscle: "Shoulders", secondaryMuscles: ["Triceps"], movementPattern: "push" };
  }
  if (/\b(face pull)\b/.test(text)) {
    return { primaryMuscle: "Rear Delts", secondaryMuscles: ["Upper Back"], movementPattern: "pull" };
  }
  if (/\b(lateral raise|front raise|upright row|reverse|external rotation|internal rotation|front lateral|raise)\b/.test(text) && (bp === "shoulders" || /\bfront raise\b/.test(text))) {
    return { primaryMuscle: "Shoulders", secondaryMuscles: ["Upper Back"], movementPattern: "isolation" };
  }
  if (/\b(rows?|pulldowns?\d*|pull[- ]?ups?|chin[- ]?ups?|barbell free)\b/.test(text)) {
    return { primaryMuscle: "Lats", secondaryMuscles: ["Biceps", "Rear Delts"], movementPattern: "pull" };
  }
  if (/\b(shrugs?)\b/.test(text)) {
    return { primaryMuscle: "Traps", secondaryMuscles: ["Forearms"], movementPattern: "pull" };
  }
  if (/\b(curls?|wrist|hand grip|radial|roller)\b/.test(text)) {
    const forearm = /\b(wrist|hand grip|radial|roller)\b/.test(text);
    return {
      primaryMuscle: forearm ? "Forearms" : "Biceps",
      secondaryMuscles: forearm ? [] : ["Forearms"],
      movementPattern: "isolation",
    };
  }
  if (/\b(triceps?|pushdowns?|skull crusher|kick[- ]?backs?|extension)\b/.test(text) && bp === "arms") {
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
    /\b(pistol|muscle[- ]?ups?|clapping|plyometric|dragon flag|planche|clean|snatch|jerk|deficit|nordic|archer|handstand|one[- ]?arm|single[- ]?leg|bulgarian|front squat|overhead squat|weighted dips?|weighted pull|weighted hanging|behind[- ]?neck|pendlay|sissy)\b/.test(
      text
    )
  ) {
    return "advanced";
  }
  if (
    /\b(assisted|kneeling|wall|incline push|knee push|glute bridge|machine|seated|crunch|plank|calf)\b/.test(
      text
    ) ||
    equipment.includes("machine")
  ) {
    return "beginner";
  }
  return "intermediate";
}

export function inferProgressionLevel(
  text: string,
  difficulty: AssetDifficulty,
  equipment: string[]
): number {
  const lower = text.toLowerCase();
  if (/\b(wall|assisted|knee push|kneeling|chair)\b/.test(lower)) return 1;
  if (/\b(pistol|dragon flag|muscle[- ]?up|clapping|plyometric|handstand|snatch|one[- ]?arm)\b/.test(lower)) return 5;
  if (difficulty === "advanced" || /\b(weighted|deficit|bulgarian|decline|barbell)\b/.test(lower)) return 4;
  if (difficulty === "beginner" || equipment.includes("machine")) return 2;
  return 3;
}

function inferJointStress(text: string, pattern: string): string[] {
  const stress = new Set<string>();
  if (pattern === "squat" || pattern === "lunge" || /\b(leg extension|jump)\b/.test(text)) {
    stress.add("knee");
  }
  if (
    /\b(overhead|shoulder press|upright row|lateral raise|dips?|bench press|fly|behind[- ]?neck|pullover)\b/.test(
      text
    )
  ) {
    stress.add("shoulder");
  }
  if (/\b(deadlift|romanian|stiff[- ]?leg|good morning|back extension|barbell row|bent-over)\b/.test(text)) {
    stress.add("lower_back");
  }
  if (/\b(push[- ]?ups?|plank|skull crusher|curl|bench|wrist)\b/.test(text)) {
    stress.add("wrist");
  }
  if (/\b(skull crusher|tricep|dip|chin[- ]?up|pull[- ]?up)\b/.test(text)) {
    stress.add("elbow");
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
    case "core":
      return [
        "Exhale lightly to lock ribs down and prevent lower-back arching.",
        "Control both the curl/extension and the return without swinging.",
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
  const { primaryMuscle, secondaryMuscles, movementPattern, correctedBodyPart } = generic
    ? { primaryMuscle: bodyPart, secondaryMuscles: [], movementPattern: "unknown", correctedBodyPart: undefined }
    : inferMusclesAndPattern(text, bodyPart);

  const isUnilateral =
    !generic &&
    /\b(single|one arm|one leg|alternating|unilateral|bulgarian|lunge|split|single-side)\b/.test(
      text
    );

  const metricType: AssetMetricType =
    !generic && /\b(plank|hold|wall sit|isometric|superman)\b/.test(text)
      ? "seconds"
      : !generic && /\b(carry|walk|farmer)\b/.test(text)
      ? "distance"
      : !generic && equipment.length === 1 && equipment[0] === "bodyweight" && !/\bweighted\b/.test(text)
      ? "reps"
      : "weight_reps";

  const difficulty = generic ? "intermediate" : inferDifficulty(text, equipment);
  const progressionLevel = generic ? 3 : inferProgressionLevel(text, difficulty, equipment);
  const clipType = inferClipType(cleanName, movementPattern);
  const jointStress = generic ? [] : inferJointStress(text, movementPattern);
  const formCues = generic ? [] : inferStarterCues(movementPattern, metricType);
  const canonicalSlug = canonicalizeExerciseSlug(cleanName);

  const aliases = Array.from(
    new Set(
      [rawName !== cleanName ? rawName : ""].filter((x) => x.trim().length > 0)
    )
  );

  const resolvedBodyPart = correctedBodyPart || bodyPart;
  const tags = Array.from(
    new Set(
      [
        resolvedBodyPart.toLowerCase(),
        format,
        primaryMuscle.toLowerCase(),
        movementPattern,
        clipType,
        ...equipment,
        difficulty,
        environment,
        isUnilateral ? "unilateral" : "",
      ].filter((t) => t && t !== "unknown")
    )
  );

  return {
    cleanName,
    canonicalSlug,
    correctedBodyPart,
    aliases,
    primaryMuscle,
    secondaryMuscles,
    movementPattern,
    equipment,
    difficulty,
    progressionLevel,
    clipType,
    environment,
    metricType,
    isUnilateral,
    jointStress,
    formCues,
    tags,
    needsReview: generic,
  };
}
