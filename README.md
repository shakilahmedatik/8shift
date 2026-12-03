<div align="center">
  <img src="public/icons/icon-192.png" alt="8Shift Logo" width="72" height="72" />
  <h1>8Shift — Multi-Stage Training, Strength &amp; Transformation Tracker</h1>
  <p>
    <strong>Adaptive workout PWA combining structured multi-stage splits, 1,500+ video &amp; GIF exercise demos, interactive SVG muscle body maps, smart gear swaps, and offline-first tracking.</strong>
  </p>

  <p>
    <a href="https://8shift.shatik.me"><img src="https://img.shields.io/badge/Live%20App-8shift.shatik.me-FF4D2D?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" /></a>
    <img src="https://img.shields.io/badge/Next.js-16.4-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/React-19.3-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/License-MIT-A3E635?style=for-the-badge" alt="MIT License" />
  </p>

  <p>
    <a href="#ui-showcase">Screenshots</a> •
    <a href="#key-features">Key Features</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#project-structure">Project Structure</a> •
    <a href="#getting-started">Getting Started</a>
  </p>
</div>

---

## Overview

**8Shift** is a zero-paywall fitness and progressive-overload training web app designed to adapt cleanly across **Home** and **Gym** environments and across **Beginner**, **Intermediate**, and **Advanced** training stages.

Unregistered visitors can jump straight into **Guest Tryout Mode** (`Day A`), explore the **1,580-asset Exercise Media Library**, check **Stage Cohort Rankings**, and later sign in with Google to claim local workouts to MongoDB Atlas seamlessly.

Live Deployment: **[https://8shift.shatik.me](https://8shift.shatik.me)** (Vercel: [https://8shift.vercel.app](https://8shift.vercel.app))

---

## UI Showcase

### Landing Hero & Interactive Live Exercise Showcase
Clean two-CTA entry (**Try Day A Free** & **Continue with Google**) paired with live HD MP4 & GIF exercise demos, minimal guest navigation, and a non-intrusive mobile PWA install prompt.

| Desktop Hero (`1280×760`) | Mobile PWA Install Guide (`375×667`) |
| :---: | :---: |
| <img src="docs/screenshots/hero-desktop.png" alt="8Shift Landing Hero Showcase" width="100%" /> | <img src="docs/screenshots/mobile-pwa.png" alt="8Shift Mobile PWA Install Guide" width="240" /> |

### Gym-Floor Workout Player & Responsive Full-Screen Form Coaching
Auto-starting rest timers, 3-second eccentric tempo pacer, **1-tap `Fill Last`** prefill, inline barbell **per-side plate math**, **Smart Swap**, **Easier/Harder progression ladder**, and an accessible in-session **RPE Scale & Progression Guide**.

| Live Workout Player (`Fill Last` + Plate Math) | Full-Screen Form Cues & Progression Modal |
| :---: | :---: |
| <img src="docs/screenshots/workout-player.png" alt="Workout Player with Fill Last and Inline Barbell Plate Calculator" width="100%" /> | <img src="docs/screenshots/exercise-modal.png" alt="Responsive 2-Column Exercise Coaching Modal" width="100%" /> |

### Unified Training Hub, Interactive SVG Muscle Maps & Pro Analytics
All **9 curated multi-stage splits**, the **Quick Session** on-demand builder, and the **Training Guide** live inside one unified hub, paired with **Front & Back SVG anatomical muscle maps** across both the Library and Analytics.

| Unified Training Hub (`/programs`) | Library SVG Muscle Map Filter (`/library`) | Analytics & Volume Landmarks (`/progress`) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/training-hub.png" alt="8Shift Unified Training Hub" width="100%" /> | <img src="docs/screenshots/library-muscle-map.png" alt="Exercise Library Interactive Muscle Map" width="100%" /> | <img src="docs/screenshots/analytics-body-map.png" alt="Pro Analytics SVG Body Map and e1RM Curves" width="100%" /> |

---

## Key Features

- **Unified Training Hub (`/programs`):**
  - **9 Curated System Tracks:** *TRANSFORM8 Classic / Foundation / Pro Intensifier*, *3-Day Full Body*, *4-Day Upper/Lower*, *5-Day PPL Hybrid*, *Calisthenics Mastery*, *Athletic Conditioning*, and *Mobility & Joint Longevity*.
  - **Quick Session Builder (`?tab=express`):** Generate tailored 20–60 min Home or Gym workouts respecting stage, equipment access, and joint-protection settings.
  - **Custom Split Builder (`/programs/builder`):** Build, fork, 1-click clone, reorder exercises, share links, and inspect live muscle volume landmarks.
  - **Training Guide (`?tab=guide`):** Searchable 4-Phase periodization, RPE 6–10 RIR scale, 2-for-2 progression rules, warm-up/cool-down protocols, and nutrition habits.
- **Gym-Floor Workout Player (`/workout/[dayId]`):**
  - **Guest Tryout + Seamless Cloud Claim:** Try workouts without signing in (`localStorage`), then click **Save to Cloud** in the top banner after Google Sign-In.
  - **Pro Progression Tools:** **1-tap `Fill Last`**, per-set `Copy prev`, automated **2-for-2 double progression alerts**, live `NEW PR!` detection, **50%/70%/85% Warm-Up Ramp**, superset grouping, and in-session **RPE Guide**.
  - **Barbell Plate Helper & Epley e1RM:** Inline per-side plate breakdown directly below barbell weight inputs plus a dedicated `PlateCalculatorModal`.
  - **Smart Swap & Progressions:** Multi-equipment & joint-safe alternative scoring alongside Make Easier / Make Harder movement progressions.
  - **Built-In Timers:** Timestamp-accurate Rest Timer, Continuous 3s Tempo Pacer, Hold Stopwatch, Warm-Up / Cool-Down Guided Timer, and Tabata / EMOM / AMRAP Interval Dock.
- **Exercise Media Library (`/library` — Open Access):**
  - **1,580 Enriched Cloudinary Assets** (`812` MP4 videos, `766` animated GIFs across `1,074` unique clips, grouped canonically with multi-angle demo switchers).
  - **Interactive Front & Back SVG Muscle Map:** Filter by `Chest`, `Shoulders`, `Biceps`, `Triceps`, `Lats & Back`, `Abs & Core`, `Quads`, `Glutes`, `Hamstrings`, or `Calves`, combined with pattern, gear, difficulty, and format filters (**All Formats**, **GIF Only**, **Video (MP4)**).
- **Pro Analytics & Cohort Rankings (`/progress`, `/leaderboard`, `/calendar`):**
  - Interactive **10-muscle SVG Volume Map**, **Epley Estimated 1RM curves**, **12-week consistency heatmap**, MRV/deload readiness alerts, Week 1 → Week 8 benchmark retests, body measurements, shareable PNG summary cards, and stage-segmented leaderboards (open to guests).
  - **Self-Service Workout Deletion & Tiered Reset (`/progress`, `/calendar`, `/setup`):** Delete individual workout sessions from Progress or Calendar (including offline drafts/queues), perform a tiered workout history reset (optionally preserving or wiping measurements, daily habits, and benchmarks), or permanently delete your account and cloud/auth data.
- **Admin Portal & Free-Tier Protection (`/admin`):**
  - **User Activity & Moderation:** Live activity & security feed, per-user activity audit drawer (recent workouts, habit/measurement/custom-split counts, last active timestamp, security flags), ban/unban with Firebase Auth disable + token revocation, optional email blocklist (`BlockedEmail`), progress reset, and permanent user deletion.
  - **Free-Tier Anti-Abuse Safeguards:** Hybrid L1 in-memory burst shield + MongoDB TTL-indexed `RateLimitBucket`, 30-day TTL `ActivityEvent` audit logs, `100KB` payload caps and realistic field bounds, ReDoS-safe regex escaping, temporary abuse cooldowns, and short CDN/server response caching across public endpoints.
- **Offline-First Mobile PWA:**
  - Service Worker shell + media caching ([`public/sw.js`](public/sw.js)), background session sync queue, Screen Wake Lock toggle, and **mobile PWA install guide** (one-tap prompt on Android/Chrome + visual Share instructions on iOS Safari).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js `16.4.6` (App Router, Turbopack, Cache Components) |
| **Frontend** | React `19.3`, TypeScript `5`, Tailwind CSS `4`, `lucide-react` |
| **Database** | MongoDB Atlas via Mongoose `9.13` |
| **Authentication** | Firebase Auth (`firebase` `13.4` + `firebase-admin` `13.10`) |
| **Media CDN** | Cloudinary (`mp4` adaptive video + `gif` demos & thumbnails) |
| **Testing** | Native Node Test Runner (`tsx --test`) |
| **Deployment** | Vercel (GitHub `main` auto-deploy + Serverless Functions) |

---

## Project Structure

```text
├── docs/screenshots/          # Verified desktop & mobile UI screenshots for docs
├── public/
│   ├── icons/                 # App icons (32x32, 192x192, 512x512)
│   ├── og-image.png           # OpenGraph & Twitter social preview card
│   └── sw.js                  # Service worker shell & offline exercise media cache
├── scripts/
│   ├── enrich-assets.ts       # Asset normalization, canonicalization & vision tagging pipeline
│   ├── enriched-assets.json   # Enriched catalog (1,580 assets across 1,074 unique clips)
│   ├── vision-cache.json      # Cached AI vision metadata tags
│   ├── seed-program.ts        # Seeds all system training tracks into MongoDB
│   ├── upload-cloudinary.ts   # Cloudinary media upload pipeline
│   └── extract-frames.swift   # macOS keyframe helper for offline visual inspection
├── src/
│   ├── app/
│   │   ├── api/               # REST API routes (assets, smart-swap, progressions, programs, sessions, leaderboard, profile, profile/reset, habits, benchmarks, measurements, admin)
│   │   ├── calendar/          # Weekly schedule rotation, workout deletion & missed-workout rescheduler
│   │   ├── leaderboard/       # Open Stage & Consistency cohort rankings
│   │   ├── library/           # Open Exercise Media Library + Muscle Map filter
│   │   ├── programs/          # Unified Training Hub (Tracks, Quick Session, Training Guide) & Split Builder
│   │   ├── progress/          # Pro Analytics, SVG Body Map, Workout History, PRs, Benchmarks & Share Cards
│   │   ├── setup/             # Onboarding wizard, tiered workout history reset & account deletion
│   │   ├── workout/[dayId]/   # Gym-Floor Workout Player & Guest Tryout Engine
│   │   ├── admin/             # Admin portal (activity inspector, security feed, ban/delete, assets & program mapper)
│   │   ├── favicon.ico        # 8Shift brand favicon (plus icon.png & apple-icon.png)
│   │   ├── robots.ts          # Search engine crawl rules
│   │   ├── sitemap.ts         # XML sitemap for public routes
│   │   └── layout.tsx         # Root layout, SEO/OpenGraph/JSON-LD metadata & AppProvider shell
│   ├── components/            # Reusable UI: AppShell, LandingPage, MuscleBodyMap, ExerciseModal, ProAnalyticsPanel, PwaManager, etc.
│   ├── context/               # Global AppContext (Firebase auth, suspension state, offline queue, guest session claim, weight unit)
│   ├── lib/                   # Core logic: analytics, progression, smart-swap, taxonomy, schedule, units, offline-store, security, validation
│   └── models/                # Mongoose schemas (ExerciseAsset, ProgramTemplate, UserProfile, WorkoutSessionLog, DailyHabitLog, ActivityEvent, RateLimitBucket, BlockedEmail, etc.)
├── tests/
│   └── core.test.ts           # Unit tests for taxonomy, catalog, smart swap, analytics, plates & progressions
├── .env.example               # Required environment variables template
└── package.json
```

---

## Getting Started

### 1. Prerequisites
- Node.js `20+`
- MongoDB Atlas connection string
- Firebase project with Google Sign-In enabled + Service Account credentials
- Cloudinary account (optional for read-only browsing; required if running media upload scripts)

### 2. Installation & Environment Setup

```bash
git clone https://github.com/shakilahmedatik/8shift.git
cd 8shift
npm install
cp .env.example .env.local
```

Configure the variables in `.env.local` (see [`.env.example`](.env.example)):

| Variable | Purpose |
| :--- | :--- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase Web SDK config for client Google Sign-In (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`) |
| `FIREBASE_ADMIN_*` | Firebase Admin SDK credentials for server token verification (`PROJECT_ID`, `CLIENT_EMAIL`, `PRIVATE_KEY`) |
| `CLOUDINARY_*` | Cloudinary credentials (`CLOUD_NAME`, `API_KEY`, `API_SECRET`) |
| `ADMIN_EMAILS` | Comma-separated admin emails for `/admin` access |

### 3. Seed Data & Run Locally

```bash
# Sync enriched exercise metadata to MongoDB
npm run enrich:assets -- --sync-db

# Seed system training programs
npm run seed:program

# Start development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server (Turbopack) |
| `npm run build` | Build production bundle (`next build`) |
| `npm run start` | Run compiled production server |
| `npm run lint` | Run ESLint across the codebase |
| `npm test` | Run core unit test suite (`tsx --test tests/*.test.ts`) |
| `npm run enrich:assets -- --sync-db` | Recompute canonical tags and upsert `enriched-assets.json` into MongoDB |
| `npm run seed:program` | Upsert all 9 system programs into MongoDB |

---

## License

Licensed under the [MIT License](LICENSE).
