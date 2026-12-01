export type LocalizedText = {
  en: string;
  bn: string;
};

export interface PhaseConfig {
  id: number;
  code: string;
  name: LocalizedText;
  weeks: [number, number];
  sets: number;
  reps: string;
  restSeconds: number;
  restLabel: string;
  rpe: string;
  rpeDescription: LocalizedText;
  note: LocalizedText;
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
    notes?: LocalizedText;
  };
  gym: {
    name: string;
    suggestedAssetFilename?: string;
    notes?: LocalizedText;
  };
}

export interface WorkoutDayDefinition {
  id: "A" | "B" | "C" | "D";
  code: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  muscleFocus: LocalizedText;
  exercises: ExerciseDefinition[];
}

export interface WarmupCoolDownItem {
  id: string;
  order: number;
  name: string;
  durationOrReps: LocalizedText;
  seconds?: number;
}

export interface RetestBenchmarkDef {
  id: "pushups_60s" | "squats_60s" | "plank_max_sec" | "row_8rm_kg";
  title: LocalizedText;
  unit: LocalizedText;
  type: "reps" | "seconds" | "weight";
  timerSeconds?: number;
}

export const PHASES: PhaseConfig[] = [
  {
    id: 1,
    code: "P1",
    name: { en: "Foundation", bn: "ভিত্তি (Foundation)" },
    weeks: [1, 2],
    sets: 3,
    reps: "10–12",
    restSeconds: 60,
    restLabel: "60 sec",
    rpe: "6–7",
    rpeDescription: {
      en: "Comfortable effort (3–4+ reps in reserve)",
      bn: "আরামদায়ক (রিজার্ভে ৩–৪+ রেপ)",
    },
    note: {
      en: "Focus on form, not weight. If a rep looks ugly, it doesn't count.",
      bn: "ফর্মে ফোকাস করুন, ওজনে নয়। কোনো রেপ যদি এলোমেলো লাগে, সেটা গণনায় ধরবেন না।",
    },
    hasSupersetLastTwo: false,
    has3SecEccentricMainLift: false,
  },
  {
    id: 2,
    code: "P2",
    name: { en: "Build", bn: "শক্তি বৃদ্ধি (Build)" },
    weeks: [3, 4],
    sets: 4,
    reps: "8–10",
    restSeconds: 75,
    restLabel: "75 sec",
    rpe: "7–8",
    rpeDescription: {
      en: "Challenging (2–3 reps in reserve)",
      bn: "চ্যালেঞ্জিং (রিজার্ভে ২–৩ রেপ)",
    },
    note: {
      en: "Increase weight/difficulty only once every rep of every set looks like Phase 1's best rep. Pair the last two moves as a superset.",
      bn: "ওজন বা কঠিনতা তখনই বাড়ান, যখন প্রতিটি সেটের প্রতিটি রেপ Phase 1-এর সেরা রেপের মতো দেখতে লাগে। শেষ দুইটা মুভ সুপারসেট হিসেবে করুন।",
    },
    hasSupersetLastTwo: true,
    has3SecEccentricMainLift: false,
  },
  {
    id: 3,
    code: "P3",
    name: { en: "Intensify", bn: "তীব্রতা বৃদ্ধি (Intensify)" },
    weeks: [5, 6],
    sets: 4,
    reps: "6–10",
    restSeconds: 90,
    restLabel: "90 sec",
    rpe: "8",
    rpeDescription: {
      en: "Hard (1–2 reps in reserve)",
      bn: "কঠিন (রিজার্ভে ১–২ রেপ)",
    },
    note: {
      en: "The 3-second lowering count applies to exercise #1 on every day. Keep the rest at your normal pace.",
      bn: "৩-সেকেন্ডের এই গোনা শুধু প্রতিদিনের এক্সারসাইজ #১-এ প্রযোজ্য। বাকিগুলো স্বাভাবিক গতিতে করুন।",
    },
    hasSupersetLastTwo: true,
    has3SecEccentricMainLift: true,
  },
  {
    id: 4,
    code: "P4",
    name: { en: "Peak", bn: "চূড়ান্ত পর্যায় (Peak)" },
    weeks: [7, 8],
    sets: 5,
    reps: "5–8",
    restSeconds: 105,
    restLabel: "90–120 sec",
    rpe: "9",
    rpeDescription: {
      en: "Near max effort (maybe 1 rep left)",
      bn: "প্রায় সর্বোচ্চ (হয়তো আর ১ রেপ সম্ভব)",
    },
    note: {
      en: "Week 7 = heaviest training. Week 8 = taper volume by half and retest your Week 1 benchmarks.",
      bn: "Week 7 = সবচেয়ে ভারী ট্রেনিং। Week 8 = ভলিউম অর্ধেক কমিয়ে Week 1-এর বেঞ্চমার্কগুলো আবার টেস্ট করুন।",
    },
    hasSupersetLastTwo: true,
    has3SecEccentricMainLift: true,
  },
];

export const WARMUP_ITEMS: WarmupCoolDownItem[] = [
  {
    id: "warmup-1",
    order: 1,
    name: "Arm Circles",
    durationOrReps: { en: "20 sec each direction", bn: "প্রতিদিকে ২০ সেকেন্ড" },
    seconds: 40,
  },
  {
    id: "warmup-2",
    order: 2,
    name: "Bodyweight Squat",
    durationOrReps: { en: "10 reps, slow", bn: "১০ রেপস, ধীরে" },
  },
  {
    id: "warmup-3",
    order: 3,
    name: "Walking Knee Hug",
    durationOrReps: { en: "10 steps each leg", bn: "প্রতি পায়ে ১০ স্টেপ" },
  },
  {
    id: "warmup-4",
    order: 4,
    name: "Inchworm to Push-Up",
    durationOrReps: { en: "5 reps", bn: "৫ রেপস" },
  },
  {
    id: "warmup-5",
    order: 5,
    name: "Jumping Jacks",
    durationOrReps: { en: "30 sec", bn: "৩০ সেকেন্ড" },
    seconds: 30,
  },
];

export const COOLDOWN_ITEMS: WarmupCoolDownItem[] = [
  {
    id: "cooldown-1",
    order: 1,
    name: "Standing Quad Stretch",
    durationOrReps: { en: "30 sec each side", bn: "প্রতিপাশে ৩০ সেকেন্ড" },
    seconds: 60,
  },
  {
    id: "cooldown-2",
    order: 2,
    name: "Seated Hamstring Reach",
    durationOrReps: { en: "30 sec each side", bn: "প্রতিপাশে ৩০ সেকেন্ড" },
    seconds: 60,
  },
  {
    id: "cooldown-3",
    order: 3,
    name: "Chest Doorway Stretch",
    durationOrReps: { en: "30 sec each side", bn: "প্রতিপাশে ৩০ সেকেন্ড" },
    seconds: 60,
  },
  {
    id: "cooldown-4",
    order: 4,
    name: "Cross-Body Shoulder Stretch",
    durationOrReps: { en: "30 sec each side", bn: "প্রতিপাশে ৩০ সেকেন্ড" },
    seconds: 60,
  },
  {
    id: "cooldown-5",
    order: 5,
    name: "Child's Pose",
    durationOrReps: { en: "45 sec, breathe slowly", bn: "৪৫ সেকেন্ড, ধীরে শ্বাস নিন" },
    seconds: 45,
  },
];

export const WORKOUT_DAYS: WorkoutDayDefinition[] = [
  {
    id: "A",
    code: "DAY A",
    title: { en: "Upper Body – Push", bn: "আপার বডি – পুশ" },
    subtitle: { en: "A · Push", bn: "A · পুশ" },
    muscleFocus: {
      en: "Chest / Shoulders / Triceps",
      bn: "চেস্ট / শোল্ডার / ট্রাইসেপস",
    },
    exercises: [
      {
        id: "A1",
        order: 1,
        bodyPart: "Chest",
        home: {
          name: "Push-Up",
          suggestedAssetFilename: "Push Up.gif",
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
          suggestedAssetFilename: "Plank.gif",
        },
        gym: {
          name: "Cable Plank Press-Out",
          suggestedAssetFilename: "Plank.gif",
        },
      },
    ],
  },
  {
    id: "B",
    code: "DAY B",
    title: { en: "Lower Body", bn: "লোয়ার বডি" },
    subtitle: { en: "B · Legs", bn: "B · লেগস" },
    muscleFocus: {
      en: "Quads / Glutes / Hamstrings / Calves",
      bn: "কোয়াড / গ্লুটস / হ্যামস্ট্রিং / ক্যালফ",
    },
    exercises: [
      {
        id: "B1",
        order: 1,
        bodyPart: "Legs",
        home: {
          name: "Bodyweight Squat",
          suggestedAssetFilename: "Squat.gif",
        },
        gym: {
          name: "Barbell Back Squat",
          suggestedAssetFilename: "Barbell Squat.gif",
        },
      },
      {
        id: "B2",
        order: 2,
        bodyPart: "Legs",
        home: {
          name: "Walking Lunge",
          suggestedAssetFilename: "Dumbbell Walking Lunges.gif",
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
          suggestedAssetFilename: "Hip Thrust.gif",
        },
      },
      {
        id: "B4",
        order: 4,
        bodyPart: "Legs",
        home: {
          name: "Romanian Deadlift (DB)",
          suggestedAssetFilename: "Barbell Romanian Deadlift Movement.gif",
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
          suggestedAssetFilename: "Leg Press.gif",
        },
        gym: {
          name: "Leg Press Hold",
          suggestedAssetFilename: "Leg Press.gif",
        },
      },
    ],
  },
  {
    id: "C",
    code: "DAY C",
    title: { en: "Upper Body – Pull", bn: "আপার বডি – পুল" },
    subtitle: { en: "C · Pull", bn: "C · পুল" },
    muscleFocus: {
      en: "Back / Biceps / Rear Delts",
      bn: "ব্যাক / বাইসেপস / রেয়ার ডেল্টস",
    },
    exercises: [
      {
        id: "C1",
        order: 1,
        bodyPart: "Back",
        home: {
          name: "Bent-Over Dumbbell Row",
          suggestedAssetFilename: "Row With Barbell On Wrist.gif",
        },
        gym: {
          name: "Barbell Row",
          suggestedAssetFilename: "Row With Barbell On Wrist.gif",
        },
      },
      {
        id: "C2",
        order: 2,
        bodyPart: "Back",
        home: {
          name: "Inverted Row (table/bar)",
          suggestedAssetFilename: "Inverted Row.gif",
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
        },
        gym: {
          name: "Farmer's Carry (heavy DB)",
          suggestedAssetFilename: "Benefits Of Farmers Walks.gif",
        },
      },
    ],
  },
  {
    id: "D",
    code: "DAY D",
    title: { en: "Full Body + Core", bn: "ফুল বডি + কোর" },
    subtitle: { en: "D · Core", bn: "D · কোর" },
    muscleFocus: {
      en: "Conditioning / Core / Mobility",
      bn: "কন্ডিশনিং / কোর / মোবিলিটি",
    },
    exercises: [
      {
        id: "D1",
        order: 1,
        bodyPart: "Legs",
        home: {
          name: "Burpee",
          suggestedAssetFilename: "Squat.gif",
        },
        gym: {
          name: "Burpee Box Step-Up",
          suggestedAssetFilename: "Squat.gif",
        },
      },
      {
        id: "D2",
        order: 2,
        bodyPart: "Legs",
        home: {
          name: "Dumbbell Swing",
          suggestedAssetFilename: "Hip Thrust.gif",
        },
        gym: {
          name: "Kettlebell Swing",
          suggestedAssetFilename: "Hip Thrust.gif",
        },
      },
      {
        id: "D3",
        order: 3,
        bodyPart: "Abs",
        home: {
          name: "Mountain Climbers",
          suggestedAssetFilename: "Plank.gif",
        },
        gym: {
          name: "Mountain Climbers (sliders)",
          suggestedAssetFilename: "Plank.gif",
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
        },
        gym: {
          name: "Weighted Plank Hold",
          suggestedAssetFilename: "Plank.gif",
        },
      },
    ],
  },
];

export type ScheduleSlotType = "A" | "B" | "C" | "D" | "Walk" | "Mobility" | "ActiveRec";

export const DEFAULT_WEEKLY_PATTERN: {
  dayIndex: number; // 0 = first day of user's week (default Sat in blueprint)
  defaultLabel: LocalizedText;
  type: ScheduleSlotType;
}[] = [
  { dayIndex: 0, defaultLabel: { en: "Sat", bn: "শনি" }, type: "A" },
  { dayIndex: 1, defaultLabel: { en: "Sun", bn: "রবি" }, type: "B" },
  { dayIndex: 2, defaultLabel: { en: "Mon", bn: "সোম" }, type: "Walk" },
  { dayIndex: 3, defaultLabel: { en: "Tue", bn: "মঙ্গল" }, type: "C" },
  { dayIndex: 4, defaultLabel: { en: "Wed", bn: "বুধ" }, type: "D" },
  { dayIndex: 5, defaultLabel: { en: "Thu", bn: "বৃহ" }, type: "Mobility" },
  { dayIndex: 6, defaultLabel: { en: "Fri", bn: "শুক্র" }, type: "ActiveRec" },
];

export const RETEST_BENCHMARKS: RetestBenchmarkDef[] = [
  {
    id: "pushups_60s",
    title: {
      en: "Max Push-Ups in 60 seconds",
      bn: "৬০ সেকেন্ডে সর্বোচ্চ Push-Up",
    },
    unit: { en: "reps", bn: "রেপস" },
    type: "reps",
    timerSeconds: 60,
  },
  {
    id: "squats_60s",
    title: {
      en: "Bodyweight Squat: max reps in 60 seconds",
      bn: "Bodyweight Squat: ৬০ সেকেন্ডে সর্বোচ্চ reps",
    },
    unit: { en: "reps", bn: "রেপস" },
    type: "reps",
    timerSeconds: 60,
  },
  {
    id: "plank_max_sec",
    title: {
      en: "Plank Hold: max time",
      bn: "Plank Hold: সর্বোচ্চ সময়",
    },
    unit: { en: "sec", bn: "সেকেন্ড" },
    type: "seconds",
  },
  {
    id: "row_8rm_kg",
    title: {
      en: "Row/Pull exercise: heaviest weight for 8 clean reps",
      bn: "Row/Pull exercise: ৮ ক্লিন রেপের জন্য সর্বোচ্চ ওজন",
    },
    unit: { en: "kg", bn: "কেজি" },
    type: "weight",
  },
];

export const RPE_SCALE = [
  {
    value: 10,
    label: { en: "Max effort", bn: "সর্বোচ্চ effort" },
    desc: { en: "Could not do one more rep.", bn: "আর একটা রেপও করা সম্ভব না।" },
  },
  {
    value: 9,
    label: { en: "Near max", bn: "প্রায় ম্যাক্স" },
    desc: { en: "Maybe 1 more rep possible.", bn: "হয়তো আর ১ রেপ সম্ভব।" },
  },
  {
    value: 8,
    label: { en: "Hard", bn: "কঠিন" },
    desc: { en: "2 reps left in the tank.", bn: "ট্যাংকে ২ রেপ বাকি।" },
  },
  {
    value: 7,
    label: { en: "Challenging", bn: "চ্যালেঞ্জিং" },
    desc: { en: "3 reps left in the tank.", bn: "ট্যাংকে ৩ রেপ বাকি।" },
  },
  {
    value: 6,
    label: { en: "Moderate", bn: "মাঝারি" },
    desc: { en: "4+ reps left, breathing up.", bn: "৪+ রেপ বাকি, শ্বাস দ্রুত হচ্ছে।" },
  },
  {
    value: 5,
    label: { en: "Easy", bn: "সহজ" },
    desc: { en: "Warm-up weight, no real effort.", bn: "ওয়ার্ম-আপ ওজন, আসল কোনো effort নেই।" },
  },
];

export function getPhaseForWeek(week: number): PhaseConfig {
  const clamped = Math.max(1, Math.min(8, week));
  return (
    PHASES.find((p) => clamped >= p.weeks[0] && clamped <= p.weeks[1]) ?? PHASES[0]
  );
}
