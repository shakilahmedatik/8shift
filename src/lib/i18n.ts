export type Lang = "en" | "bn";

export const DICT = {
  appTitle: { en: "8Shift", bn: "8Shift" },
  appSubtitle: {
    en: "8-Week Body Transformation",
    bn: "৮-সপ্তাহের বডি ট্রান্সফর্মেশন",
  },
  signInGoogle: {
    en: "Continue with Google",
    bn: "Google দিয়ে সাইন ইন করুন",
  },
  signOut: { en: "Sign Out", bn: "সাইন আউট" },
  navToday: { en: "Today", bn: "আজ" },
  navCalendar: { en: "8-Week", bn: "৮-সপ্তাহ" },
  navProgress: { en: "Progress", bn: "প্রগ্রেস" },
  navLibrary: { en: "Library", bn: "লাইব্রেরি" },
  navLeaderboard: { en: "Ranks", bn: "র‍্যাংকিং" },
  navAdmin: { en: "Admin", bn: "অ্যাডমিন" },
  homeMode: { en: "Home", bn: "ঘরে" },
  gymMode: { en: "Gym", bn: "জিম" },
  startWorkout: { en: "Start Workout", bn: "ওয়ার্কআউট শুরু করুন" },
  resumeWorkout: { en: "Resume / Edit Log", bn: "এডিট / চালিয়ে যান" },
  completedBadge: { en: "Completed", bn: "সম্পন্ন" },
  weekLabel: { en: "Week", bn: "সপ্তাহ" },
  phaseLabel: { en: "Phase", bn: "ফেজ" },
  setsLabel: { en: "Sets", bn: "সেট" },
  repsLabel: { en: "Reps", bn: "রেপস" },
  restLabel: { en: "Rest", bn: "রেস্ট" },
  rpeLabel: { en: "RPE", bn: "RPE" },
  warmupTitle: { en: "5-Minute Warm-Up", bn: "৫-মিনিটের ওয়ার্ম-আপ" },
  cooldownTitle: { en: "Cool-Down & Stretch", bn: "কুল-ডাউন ও স্ট্রেচ" },
  finishSession: { en: "Complete & Save Session", bn: "সেশন সম্পন্ন ও সেভ করুন" },
  saving: { en: "Saving...", bn: "সেভ হচ্ছে..." },
  supersetBadge: { en: "SUPERSET", bn: "সুপারসেট" },
  tempoBadge: { en: "3s LOWERING", bn: "৩ সেকেন্ডে নামান" },
  finisherBadge: { en: "FINISHER", bn: "ফিনিশার" },
  taperBadge: {
    en: "WEEK 8 TAPER: Half Volume + Retest",
    bn: "Week 8 টেপার: অর্ধেক ভলিউম + রিটেস্ট",
  },
  twoForTwoAlert: {
    en: "2-for-2 Rule Triggered: Ready to increase weight/difficulty!",
    bn: "2-for-2 রুল: ওজন বা কঠিনতা বাড়ানোর সময় হয়েছে!",
  },
  restTimer: { en: "Rest Timer", bn: "রেস্ট টাইমার" },
  skipRest: { en: "Skip", bn: "স্কিপ" },
  swapExercise: { en: "Swap", bn: "বদলান" },
  weightKg: { en: "Weight (kg)", bn: "ওজন (kg)" },
  repsDone: { en: "Reps", bn: "রেপস" },
  startDateLabel: { en: "Program Start Date", bn: "প্রোগ্রাম শুরুর তারিখ" },
  rescheduleHint: {
    en: "Missed a day? Never double up two workouts back-to-back. Keep 1 rest day after Day B (Legs).",
    bn: "সেশন মিস করেছেন? কখনো পরপর দুইদিন ডাবল করবেন না। Day B (Legs)-এর পর অন্তত ১ দিন বিশ্রাম রাখুন।",
  },
  benchmarksTitle: {
    en: "Week 1 vs Week 8 Retest",
    bn: "Week 1 বনাম Week 8 রিটেস্ট",
  },
  measurementsTitle: {
    en: "Body Measurements",
    bn: "বডি মেজারমেন্ট",
  },
  prsTitle: {
    en: "Personal Records (PRs)",
    bn: "পার্সোনাল রেকর্ড (PR)",
  },
  nutritionTitle: {
    en: "Nutrition & Recovery Rules",
    bn: "পুষ্টি ও রিকভারি নিয়ম",
  },
  searchLibrary: {
    en: "Search exercises (e.g. Squat, Push Up, Curl)...",
    bn: "এক্সারসাইজ খুঁজুন (যেমন Squat, Push Up)...",
  },
} as const;

export type DictKey = keyof typeof DICT;
