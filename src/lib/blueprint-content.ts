export interface BlueprintSection {
  id: string;
  tag: string;
  title: string;
  summary: string;
  bullets: { title: string; detail: string }[];
}

export const BLUEPRINT_FIVE_STEPS: {
  step: number;
  title: string;
  detail: string;
}[] = [
  {
    step: 1,
    title: "Match the moves to your exercise library",
    detail:
      "Every exercise is named in plain, searchable English and paired with looped video/GIF form demos for both Home and Gym setups.",
  },
  {
    step: 2,
    title: "Follow your weekly calendar (4-on, 3-off or chosen split)",
    detail:
      "Keep recovery days intentional — if you reschedule training days, keep at least one rest day between lower-body strength sessions.",
  },
  {
    step: 3,
    title: "Apply the phase progression, not just the day",
    detail:
      "Across TRANSFORM8, exercises stay consistent across 8 weeks while sets, rep targets, rest timers, tempo, and RPE demand progress every 2 weeks.",
  },
  {
    step: 4,
    title: "Log every set, weight, rep, and RPE",
    detail:
      "You cannot manage what you do not measure. Every session builds your estimated 1RM curve, 2-for-2 alerts, and Excel-portable history.",
  },
  {
    step: 5,
    title: "Taper & Retest in Week 8",
    detail:
      "Week 8 cuts volume by half so fatigue clears and your true strength, endurance, and core gains show up clearly on the Retest.",
  },
];

export const BLUEPRINT_RPE_SCALE: {
  rpe: string;
  label: string;
  rir: string;
  description: string;
}[] = [
  { rpe: "10", label: "Max Effort", rir: "0 reps in reserve", description: "Could not do one more clean rep." },
  { rpe: "9", label: "Near Max", rir: "1 rep in reserve", description: "Maybe 1 more rep possible with solid form." },
  { rpe: "8", label: "Hard", rir: "2 reps in reserve", description: "Bar speed slows cleanly; stop before form breaks." },
  { rpe: "7", label: "Challenging", rir: "3 reps in reserve", description: "Controlled challenge; crisp reps throughout." },
  { rpe: "6", label: "Moderate", rir: "4+ reps in reserve", description: "Technique practice; breathing elevated, clean groove." },
  { rpe: "≤ 5", label: "Easy / Warm-Up", rir: "5+ reps in reserve", description: "Warm-up weight to groove the joint pattern." },
];

export const BLUEPRINT_PROGRESSION_RULES: {
  id: number;
  title: string;
  detail: string;
}[] = [
  {
    id: 1,
    title: "The 2-for-2 Rule",
    detail:
      "If you complete 2 extra reps beyond the top of your target range on your working set for 2 consecutive sessions with clean form, increase weight next session (+2.5 kg lower/compound or smallest jump) or advance exercise difficulty.",
  },
  {
    id: 2,
    title: "Bodyweight moves get harder, not just higher-rep",
    detail:
      "Once you dominate higher-rep push-ups, lunges, or squats, slow the lowering (eccentric) tempo to 3 seconds, pause 2 seconds at the hardest point, or upgrade via Smart Swap to a single-limb or elevated variation.",
  },
  {
    id: 3,
    title: "Missed a session? Never double up",
    detail:
      "Pick up on the next scheduled workout day. Never stack two lifting days back-to-back just to 'catch up' — consistency over 8+ weeks beats hero sessions.",
  },
  {
    id: 4,
    title: "Pain is a stop sign; soreness is not",
    detail:
      "Mild muscle soreness for 24–48 hours is normal adaptation. Sharp joint pain (knees, lower back, shoulder pinch, wrists) means stop the movement immediately and trigger Smart Swap for a joint-friendly pattern match.",
  },
];

export const BLUEPRINT_NUTRITION_HABITS: {
  id: string;
  title: string;
  target: string;
  detail: string;
}[] = [
  {
    id: "protein",
    title: "Protein First",
    target: "Palm-sized protein at every meal",
    detail:
      "Eggs, fish, chicken, lean beef, lentils, Greek yogurt, tofu, or paneer at every meal is the single biggest lever for muscle retention and recovery.",
  },
  {
    id: "carbs",
    title: "Don't Fear the Rice / Carbs",
    target: "Portion carbs around training",
    detail:
      "Rice and whole carbohydrates aren't the enemy. Portion them to match daily activity instead of starving — your heavy sets need glycogen fuel.",
  },
  {
    id: "water",
    title: "Water Before Hunger",
    target: "2.5–3.5 L daily baseline",
    detail:
      "Much of afternoon 'hunger' and session fatigue during a training block is mild dehydration. Drink a tall glass of water before grabbing snacks.",
  },
  {
    id: "sleep",
    title: "Protect 7+ Hours of Sleep",
    target: "7–8+ hours nightly",
    detail:
      "Actual tissue repair and neuromuscular adaptation happen during sleep. No training split fixes chronic 5-hour nights.",
  },
];

export const BLUEPRINT_KIT_GUIDE = {
  home: {
    title: "Training at Home",
    summary:
      "Zero fancy setup required: start with bodyweight + a pair of dumbbells (or loaded backpack/water jugs) and one sturdy bench/chair for elevations.",
  },
  gym: {
    title: "Training at a Gym",
    summary:
      "Switch the top-bar toggle to Gym Mode for barbell, cable, and machine equivalents hitting the exact same muscle group and phase stimulus with heavier loading.",
  },
};

export const BLUEPRINT_SEARCH_ITEMS: BlueprintSection[] = [
  {
    id: "system",
    tag: "01 · Before You Start",
    title: "5-Step Training System",
    summary: "How 8Shift pairs visual exercise form demos with structured progression.",
    bullets: BLUEPRINT_FIVE_STEPS.map((s) => ({
      title: `Step ${s.step}: ${s.title}`,
      detail: s.detail,
    })),
  },
  {
    id: "rpe",
    tag: "02 · Effort Control",
    title: "RPE & RIR Scale",
    summary:
      "Rule of thumb: if every set every week feels like RPE 10, you're outrunning recovery — trust the phase target.",
    bullets: BLUEPRINT_RPE_SCALE.map((r) => ({
      title: `RPE ${r.rpe} · ${r.label} (${r.rir})`,
      detail: r.description,
    })),
  },
  {
    id: "progression",
    tag: "03 · Keep Improving",
    title: "Progression & Safety Rules",
    summary: "Four objective rules covering 90% of training decisions across 8+ weeks.",
    bullets: BLUEPRINT_PROGRESSION_RULES.map((r) => ({
      title: r.title,
      detail: r.detail,
    })),
  },
  {
    id: "nutrition",
    tag: "04 · Recovery & Fuel",
    title: "4 Nutrition & Sleep Pillars",
    summary: "Training provides the stimulus; daily protein, carbs, hydration, and sleep build the result.",
    bullets: BLUEPRINT_NUTRITION_HABITS.map((n) => ({
      title: `${n.title} (${n.target})`,
      detail: n.detail,
    })),
  },
];
