export interface PhaseConfig {
  id: number;
  code: string;
  name: string;
  weeks: [number, number];
  sets: number;
  reps: string;
  restSeconds: number;
  restLabel: string;
  rpe: string;
  rpeDescription: string;
  note: string;
  hasSupersetLastTwo: boolean;
  has3SecEccentricMainLift: boolean;
}

export interface ExerciseDefinition {
  id: string;
  order: number;
  bodyPart: "Chest" | "Shoulders" | "Arms" | "Back" | "Legs" | "Abs";
  isFinisher?: boolean;
  home: {
    name: string;
    suggestedAssetFilename?: string;
    metricType?: "weight_reps" | "reps" | "seconds" | "distance";
    notes?: string;
  };
  gym: {
    name: string;
    suggestedAssetFilename?: string;
    metricType?: "weight_reps" | "reps" | "seconds" | "distance";
    notes?: string;
  };
}

export interface WorkoutDayDefinition {
  id: "A" | "B" | "C" | "D";
  code: string;
  title: string;
  subtitle: string;
  muscleFocus: string;
  exercises: ExerciseDefinition[];
}

export interface WarmupCoolDownItem {
  id: string;
  order: number;
  name: string;
  durationOrReps: string;
  seconds: number;
  cue: string;
}

export interface RetestBenchmarkDef {
  id: "pushups_60s" | "squats_60s" | "plank_max_sec" | "row_8rm_kg";
  title: string;
  unit: string;
  type: "reps" | "seconds" | "weight";
  timerSeconds?: number;
}

export const PHASES: PhaseConfig[] = [
  {
    id: 1,
    code: "P1",
    name: "Foundation",
    weeks: [1, 2],
    sets: 3,
    reps: "10–12",
    restSeconds: 60,
    restLabel: "60 sec",
    rpe: "6–7",
    rpeDescription: "Comfortable effort (3–4+ reps in reserve)",
    note: "Focus on form, not weight. If a rep looks ugly, it doesn't count.",
    hasSupersetLastTwo: false,
    has3SecEccentricMainLift: false,
  },
  {
    id: 2,
    code: "P2",
    name: "Build",
    weeks: [3, 4],
    sets: 4,
    reps: "8–10",
    restSeconds: 75,
    restLabel: "75 sec",
    rpe: "7–8",
    rpeDescription: "Challenging (2–3 reps in reserve)",
    note: "Increase weight or difficulty only once every rep of every set looks like Phase 1's best rep. Pair the last two moves as a superset.",
    hasSupersetLastTwo: true,
    has3SecEccentricMainLift: false,
  },
  {
    id: 3,
    code: "P3",
    name: "Intensify",
    weeks: [5, 6],
    sets: 4,
    reps: "6–10",
    restSeconds: 90,
    restLabel: "90 sec",
    rpe: "8",
    rpeDescription: "Hard (1–2 reps in reserve)",
    note: "The 3-second lowering count applies to exercise #1 on every day. Keep the rest at your normal pace.",
    hasSupersetLastTwo: true,
    has3SecEccentricMainLift: true,
  },
  {
    id: 4,
    code: "P4",
    name: "Peak",
    weeks: [7, 8],
    sets: 5,
    reps: "5–8",
    restSeconds: 105,
    restLabel: "90–120 sec",
    rpe: "9",
    rpeDescription: "Near max effort (maybe 1 rep left)",
    note: "Week 7 = heaviest training. Week 8 = taper volume by half and retest your Week 1 benchmarks.",
    hasSupersetLastTwo: true,
    has3SecEccentricMainLift: true,
  },
];

export const WARMUP_ITEMS: WarmupCoolDownItem[] = [
  {
    id: "warmup-1",
    order: 1,
    name: "Arm Circles",
    durationOrReps: "20 sec each direction",
    seconds: 40,
    cue: "Keep ribs tucked; draw wide controlled circles forward for 20s, then backward for 20s.",
  },
  {
    id: "warmup-2",
    order: 2,
    name: "Bodyweight Squat",
    durationOrReps: "10 reps, slow",
    seconds: 35,
    cue: "Lower for 2 seconds, pause 1 second at the bottom to open hips and ankles.",
  },
  {
    id: "warmup-3",
    order: 3,
    name: "Walking Knee Hug",
    durationOrReps: "10 steps each leg",
    seconds: 40,
    cue: "Pull knee smoothly toward chest while standing tall on your grounded leg.",
  },
  {
    id: "warmup-4",
    order: 4,
    name: "Inchworm to Push-Up",
    durationOrReps: "5 reps",
    seconds: 45,
    cue: "Hinge at hips, walk hands out to high plank, perform 1 clean push-up, and walk back.",
  },
  {
    id: "warmup-5",
    order: 5,
    name: "Jumping Jacks",
    durationOrReps: "30 sec",
    seconds: 30,
    cue: "Light on the balls of your feet; raise heart rate and get warm before Set 1.",
  },
];

export const COOLDOWN_ITEMS: WarmupCoolDownItem[] = [
  {
    id: "cooldown-1",
    order: 1,
    name: "Standing Quad Stretch",
    durationOrReps: "30 sec each side",
    seconds: 60,
    cue: "Keep knees side-by-side and gently tuck your pelvis to lengthen the front thigh.",
  },
  {
    id: "cooldown-2",
    order: 2,
    name: "Seated Hamstring Reach",
    durationOrReps: "30 sec each side",
    seconds: 60,
    cue: "Hinge forward from the hips with a long spine rather than rounding the lower back.",
  },
  {
    id: "cooldown-3",
    order: 3,
    name: "Chest Doorway Stretch",
    durationOrReps: "30 sec each side",
    seconds: 60,
    cue: "Forearm against doorway or rack at 90°, gently lean forward until chest opens.",
  },
  {
    id: "cooldown-4",
    order: 4,
    name: "Cross-Body Shoulder Stretch",
    durationOrReps: "30 sec each side",
    seconds: 60,
    cue: "Pull arm gently across chest below chin height while keeping shoulder blade down.",
  },
  {
    id: "cooldown-5",
    order: 5,
    name: "Child's Pose",
    durationOrReps: "45 sec, breathe slowly",
    seconds: 45,
    cue: "Sink hips toward heels, reach fingertips long, and take 5–6 slow nasal breaths.",
  },
];

export const WORKOUT_DAYS: WorkoutDayDefinition[] = [
  {
    id: "A",
    code: "DAY A",
    title: "Upper Body – Push",
    subtitle: "A · Push",
    muscleFocus: "Chest / Shoulders / Triceps",
    exercises: [
      {
        id: "A1",
        order: 1,
        bodyPart: "Chest",
        home: {
          name: "Push-Up",
          suggestedAssetFilename: "Deficit Push Ups.gif",
          metricType: "reps",
        },
        gym: {
          name: "Barbell or Dumbbell Bench Press",
          suggestedAssetFilename: "Bench Press Straight With Dumbbells.gif",
        },
      },
      {
        id: "A2",
        order: 2,
        bodyPart: "Shoulders",
        home: {
          name: "Dumbbell Shoulder Press",
          suggestedAssetFilename: "Dumbbell Shoulder Press.gif",
        },
        gym: {
          name: "Barbell Overhead Press",
          suggestedAssetFilename: "Seated Overhead Press.gif",
        },
      },
      {
        id: "A3",
        order: 3,
        bodyPart: "Chest",
        home: {
          name: "Incline Push-Up",
          suggestedAssetFilename: "Incline Push Up.gif",
          metricType: "reps",
        },
        gym: {
          name: "Incline Dumbbell Press",
          suggestedAssetFilename: "Incline Dumbbell Bench Press.gif",
        },
      },
      {
        id: "A4",
        order: 4,
        bodyPart: "Shoulders",
        home: {
          name: "Dumbbell Lateral Raise",
          suggestedAssetFilename: "Lateral Raise Incline Seated.gif",
        },
        gym: {
          name: "Cable Lateral Raise",
          suggestedAssetFilename: "Lateral Raise Uni On Cable.gif",
        },
      },
      {
        id: "A5",
        order: 5,
        bodyPart: "Arms",
        home: {
          name: "Bench Dip",
          suggestedAssetFilename: "Bench Dip.gif",
        },
        gym: {
          name: "Tricep Pushdown",
          suggestedAssetFilename: "Triceps Pushdown Pronated.gif",
        },
      },
      {
        id: "A6",
        order: 6,
        bodyPart: "Abs",
        isFinisher: true,
        home: {
          name: "Plank Shoulder Tap",
          suggestedAssetFilename: "Plank With Hip Dip.gif",
          metricType: "seconds",
        },
        gym: {
          name: "Cable Plank Press-Out",
          suggestedAssetFilename: "Plank Front To Back.gif",
          metricType: "seconds",
        },
      },
    ],
  },
  {
    id: "B",
    code: "DAY B",
    title: "Lower Body",
    subtitle: "B · Legs",
    muscleFocus: "Quads / Glutes / Hamstrings / Calves",
    exercises: [
      {
        id: "B1",
        order: 1,
        bodyPart: "Legs",
        home: {
          name: "Bodyweight Squat",
          suggestedAssetFilename: "Squat 3.gif",
          metricType: "reps",
        },
        gym: {
          name: "Barbell Back Squat",
          suggestedAssetFilename: "Squat Free With Barbell.gif",
        },
      },
      {
        id: "B2",
        order: 2,
        bodyPart: "Legs",
        home: {
          name: "Walking Lunge",
          suggestedAssetFilename: "Lunge Free.gif",
        },
        gym: {
          name: "Dumbbell Walking Lunge",
          suggestedAssetFilename: "Dumbbell Walking Lunges.gif",
        },
      },
      {
        id: "B3",
        order: 3,
        bodyPart: "Legs",
        home: {
          name: "Glute Bridge",
          suggestedAssetFilename: "Glute Bridge.gif",
        },
        gym: {
          name: "Barbell Hip Thrust",
          suggestedAssetFilename: "Barbell Hip Thrust.gif",
        },
      },
      {
        id: "B4",
        order: 4,
        bodyPart: "Legs",
        home: {
          name: "Romanian Deadlift (DB)",
          suggestedAssetFilename: "Stiff-leg Deadlift With Dumbbells.gif",
        },
        gym: {
          name: "Barbell Romanian Deadlift",
          suggestedAssetFilename: "Barbell Romanian Deadlift Movement.gif",
        },
      },
      {
        id: "B5",
        order: 5,
        bodyPart: "Legs",
        home: {
          name: "Standing Calf Raise",
          suggestedAssetFilename: "Standing Calf Raise (2).gif",
        },
        gym: {
          name: "Calf Raise Machine",
          suggestedAssetFilename: "Standing Calf Raise Machine(1).gif",
        },
      },
      {
        id: "B6",
        order: 6,
        bodyPart: "Legs",
        isFinisher: true,
        home: {
          name: "Wall Sit",
          suggestedAssetFilename: "Sumo Squat Weight Body.gif",
          metricType: "seconds",
        },
        gym: {
          name: "Leg Press Hold",
          suggestedAssetFilename: "Leg Press.gif",
          metricType: "seconds",
        },
      },
    ],
  },
  {
    id: "C",
    code: "DAY C",
    title: "Upper Body – Pull",
    subtitle: "C · Pull",
    muscleFocus: "Back / Biceps / Rear Delts",
    exercises: [
      {
        id: "C1",
        order: 1,
        bodyPart: "Back",
        home: {
          name: "Bent-Over Dumbbell Row",
          suggestedAssetFilename: "Row Free With Dumbbells.gif",
        },
        gym: {
          name: "Barbell Row",
          suggestedAssetFilename: "Bent Over Row Pronated.gif",
        },
      },
      {
        id: "C2",
        order: 2,
        bodyPart: "Back",
        home: {
          name: "Inverted Row (table/bar)",
          suggestedAssetFilename: "Inverted Row.gif",
          metricType: "reps",
        },
        gym: {
          name: "Lat Pulldown",
          suggestedAssetFilename: "Lat Pulldown Close-grip.gif",
        },
      },
      {
        id: "C3",
        order: 3,
        bodyPart: "Back",
        home: {
          name: "Superman Hold",
          suggestedAssetFilename: "Superman.gif",
          metricType: "seconds",
        },
        gym: {
          name: "Back Extension",
          suggestedAssetFilename: "Back Extension.gif",
        },
      },
      {
        id: "C4",
        order: 4,
        bodyPart: "Arms",
        home: {
          name: "Dumbbell Bicep Curl",
          suggestedAssetFilename: "Dumbbell Bicep Curl.gif",
        },
        gym: {
          name: "Barbell Curl",
          suggestedAssetFilename: "Wide Grip Barbell Curl.gif",
        },
      },
      {
        id: "C5",
        order: 5,
        bodyPart: "Back",
        home: {
          name: "Band Pull-Apart",
          suggestedAssetFilename: "Dumbbell Face Pull.gif",
        },
        gym: {
          name: "Face Pull",
          suggestedAssetFilename: "Cable Face Pull.gif",
        },
      },
      {
        id: "C6",
        order: 6,
        bodyPart: "Legs",
        isFinisher: true,
        home: {
          name: "Farmer's Carry",
          suggestedAssetFilename: "Benefits Of Farmers Walks.gif",
          metricType: "distance",
        },
        gym: {
          name: "Farmer's Carry (heavy DB)",
          suggestedAssetFilename: "Benefits Of Farmers Walks.gif",
          metricType: "distance",
        },
      },
    ],
  },
  {
    id: "D",
    code: "DAY D",
    title: "Full Body + Core",
    subtitle: "D · Core",
    muscleFocus: "Conditioning / Core / Mobility",
    exercises: [
      {
        id: "D1",
        order: 1,
        bodyPart: "Legs",
        home: {
          name: "Burpee",
          suggestedAssetFilename: "Jump Squat.gif",
          metricType: "reps",
        },
        gym: {
          name: "Burpee Box Step-Up",
          suggestedAssetFilename: "Jump Squat.gif",
        },
      },
      {
        id: "D2",
        order: 2,
        bodyPart: "Legs",
        home: {
          name: "Dumbbell Swing",
          suggestedAssetFilename: "Bodyweight Hip Thrust.gif",
        },
        gym: {
          name: "Kettlebell Swing",
          suggestedAssetFilename: "Stiff-leg Deadlift Single-side With Kettibel.gif",
        },
      },
      {
        id: "D3",
        order: 3,
        bodyPart: "Abs",
        home: {
          name: "Mountain Climbers",
          suggestedAssetFilename: "Mountain Climber.gif",
          metricType: "reps",
        },
        gym: {
          name: "Mountain Climbers (sliders)",
          suggestedAssetFilename: "Mountain Climber.gif",
          metricType: "reps",
        },
      },
      {
        id: "D4",
        order: 4,
        bodyPart: "Abs",
        home: {
          name: "Russian Twist",
          suggestedAssetFilename: "Russian Twist.gif",
        },
        gym: {
          name: "Cable Russian Twist",
          suggestedAssetFilename: "Russian Twist.gif",
        },
      },
      {
        id: "D5",
        order: 5,
        bodyPart: "Abs",
        home: {
          name: "Bicycle Crunch",
          suggestedAssetFilename: "Bicycle Crunch.gif",
        },
        gym: {
          name: "Hanging Knee Raise",
          suggestedAssetFilename: "Hanging Knee Raises.gif",
        },
      },
      {
        id: "D6",
        order: 6,
        bodyPart: "Abs",
        isFinisher: true,
        home: {
          name: "Plank Hold",
          suggestedAssetFilename: "Plank.gif",
          metricType: "seconds",
        },
        gym: {
          name: "Weighted Plank Hold",
          suggestedAssetFilename: "Plank.gif",
          metricType: "seconds",
        },
      },
    ],
  },
];

export type ScheduleSlotType = "A" | "B" | "C" | "D" | "Walk" | "Mobility" | "ActiveRec";

export const DEFAULT_WEEKLY_PATTERN: {
  dayIndex: number; // 0 = first day of user's week (default Sat in blueprint)
  defaultLabel: string;
  type: ScheduleSlotType;
}[] = [
  { dayIndex: 0, defaultLabel: "Sat", type: "A" },
  { dayIndex: 1, defaultLabel: "Sun", type: "B" },
  { dayIndex: 2, defaultLabel: "Mon", type: "Walk" },
  { dayIndex: 3, defaultLabel: "Tue", type: "C" },
  { dayIndex: 4, defaultLabel: "Wed", type: "D" },
  { dayIndex: 5, defaultLabel: "Thu", type: "Mobility" },
  { dayIndex: 6, defaultLabel: "Fri", type: "ActiveRec" },
];

export const RETEST_BENCHMARKS: RetestBenchmarkDef[] = [
  {
    id: "pushups_60s",
    title: "Max Push-Ups in 60 seconds",
    unit: "reps",
    type: "reps",
    timerSeconds: 60,
  },
  {
    id: "squats_60s",
    title: "Bodyweight Squat: max reps in 60 seconds",
    unit: "reps",
    type: "reps",
    timerSeconds: 60,
  },
  {
    id: "plank_max_sec",
    title: "Plank Hold: max time",
    unit: "sec",
    type: "seconds",
  },
  {
    id: "row_8rm_kg",
    title: "Row/Pull exercise: heaviest weight for 8 clean reps",
    unit: "kg",
    type: "weight",
  },
];

export const RPE_SCALE = [
  {
    value: 10,
    label: "Max effort",
    desc: "Could not do one more rep.",
  },
  {
    value: 9,
    label: "Near max",
    desc: "Maybe 1 more rep possible.",
  },
  {
    value: 8,
    label: "Hard",
    desc: "2 reps left in the tank.",
  },
  {
    value: 7,
    label: "Challenging",
    desc: "3 reps left in the tank.",
  },
  {
    value: 6,
    label: "Moderate",
    desc: "4+ reps left, breathing up.",
  },
  {
    value: 5,
    label: "Easy",
    desc: "Warm-up weight, no real effort.",
  },
];

export function getPhaseForWeek(week: number): PhaseConfig {
  const clamped = Math.max(1, Math.min(8, week));
  return (
    PHASES.find((p) => clamped >= p.weeks[0] && clamped <= p.weeks[1]) ?? PHASES[0]
  );
}
