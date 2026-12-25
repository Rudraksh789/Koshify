# Koshify — K-12 Financial Literacy Platform

> **Live Production Site:** [https://koshify-kf.vercel.app](https://koshify-kf.vercel.app)  
> **Repository:** [Rudraksh789/Koshify](https://github.com/Rudraksh789/Koshify)  
> **Current Curriculum Milestone:** Class 6 Complete — **10 Units · 100 / 100 Interactive Sessions**

Koshify is a full-stack, multi-tenant financial literacy platform built for K-12 Indian students. It combines a modular, **caption-only cinematic story engine**, interactive playgrounds, randomized quick-check quizzes, a **syllabus-guarded AI mentor (Kosh AI)**, strict healthy-habit daily guardrails (15-minute learning timer & 1-new-session/day limit), and multi-role school management portals — deployed on **Vercel** with **Firebase Auth + Cloud Firestore** and **Google Gemini API**.

---

## Table of Contents

1. [Platform Highlights](#platform-highlights)
2. [High-Level System Architecture](#high-level-system-architecture)
3. [Complete Directory Structure](#complete-directory-structure)
4. [Pages & Portals Overview](#pages--portals-overview)
5. [Modular Session Engine (`/koshify-sessions`)](#modular-session-engine-koshify-sessions)
6. [Class 6 Curriculum Map (10 Units · 100 Sessions)](#class-6-curriculum-map-10-units--100-sessions)
7. [Student Dashboard](#student-dashboard)
8. [Kosh AI — Syllabus-Guarded Multimodal Mentor](#kosh-ai--syllabus-guarded-multimodal-mentor)
9. [Daily Guardrails, Progression & Mastery Rules](#daily-guardrails-progression--mastery-rules)
10. [Backend API Architecture (Vercel Hobby 4-Function Limit)](#backend-api-architecture-vercel-hobby-4-function-limit)
11. [Firestore & LocalStorage Data Model](#firestore--localstorage-data-model)
12. [Brand Identity & Design System](#brand-identity--design-system)
13. [Developer Sandbox (`dev.html`)](#developer-sandbox-devhtml)
14. [Security, Privacy & Vercel Configuration](#security-privacy--vercel-configuration)
15. [Environment Variables](#environment-variables)
16. [Local Development & Validation](#local-development--validation)
17. [Planned Roadmap & Future Scaling](#planned-roadmap--future-scaling)

---

## Platform Highlights

- **Separation of Concerns:** The entire 100-session curriculum runs through a generic, data-driven engine in `/koshify-sessions/core/`. Zero story text, titles, or quiz questions are hardcoded in the engine.
- **100% Caption-Only Video-Like Stories:** No voiceover or Web Speech API anywhere. Every scene plays smoothly with crisp frosted bottom captions synced to text-length-derived `durationMs`, GSAP animations, and layered SVG/image props.
- **Strict Daily Learning Guardrails:**
  - **15-minute daily learning timer** (900 seconds) synced across wall-clock time and Firestore, automatically resetting at **12:00 AM IST**.
  - **1 new session per day limit** (replays of completed sessions never consume the daily limit), also resetting at **12:00 AM IST**.
  - **2-star minimum mastery gate** to unlock the next sequential session.
- **Kosh AI Mentor:** Context-aware Gemini AI assistant that answers *only* from the student's **completed** Class 6 sessions, gives spoiler-free teasers for locked sessions, supports **image uploads & paste**, persists up to **10 chats** per student across Firestore and `localStorage`, and renders saved history as a physical **10-sheet overlapping paper pile**.
- **Vercel Hobby-Compliant Backend:** All backend logic is consolidated into **exactly 4 serverless functions** inside `/api/` (`admin.js`, `master.js`, `student.js`, `kosh-ai.js`) plus shared helpers in `/api/_lib/`.

---

## High-Level System Architecture

```mermaid
flowchart TB
  subgraph Client["Frontend (Static HTML / Vanilla JS / CSS)"]
    PUB["Public Site\nindex · curriculum · vision · contact\nchoose · login · admlogin · legal"]
    STU["Student Portal (student.html)\nDashboard · Curriculum · Kosh AI · Profile"]
    ADM["School Admin Portal (admin.html)"]
    MST["Master Console (main.html)"]
    DEV["Developer Sandbox (dev.html)"]
    ENG["Modular Session Engine\n/koshify-sessions/core/\n(story.json + flashcards.json)"]
  end

  subgraph Vercel["Vercel Serverless Layer (/api/ — 4 Functions)"]
    API_S["POST/GET /api/student"]
    API_A["POST /api/admin"]
    API_M["POST /api/master"]
    API_K["POST /api/kosh-ai"]
    LIB["/api/_lib/\nauth.js · firebaseAdmin.js"]
  end

  subgraph Cloud["External Services"]
    FB_AUTH["Firebase Authentication\n(ID Tokens + Custom Claims)"]
    FS["Cloud Firestore\n(schools · students · koshChats · progress)"]
    GEMINI["Google Gemini & Imagen APIs\n(Chat · Multimodal · Image Gen)"]
  end

  PUB --> STU
  PUB --> ADM
  PUB --> MST
  STU --> ENG
  STU --> API_S
  STU --> API_K
  ADM --> API_A
  MST --> API_M
  DEV --> API_S

  API_S --> LIB
  API_A --> LIB
  API_M --> LIB
  API_K --> LIB

  LIB --> FB_AUTH
  LIB --> FS
  API_K --> GEMINI
  STU -. "Real-time onSnapshot" .-> FS
```

### Key Architectural Principles

1. **Zero Build-Step Frontend:** Pure HTML5, CSS3, and modular ES/IIFE JavaScript served directly by Vercel with `cleanUrls: true` and `trailingSlash: false`. Fast cold loads, easy debugging, zero bundler lock-in.
2. **Data-Driven Content:** Adding Class 7, Class 8, or Session 101+ requires **only** adding new `story.json` / `flashcards.json` folders and registering them in a class config file.
3. **Dual-Layer Persistence:** Student progress and Kosh AI conversations write to both **Cloud Firestore** (source of truth across devices) and scoped **`localStorage`** (instant paint & offline resilience).
4. **Role-Based Token Verification:** Every privileged API endpoint verifies Firebase ID tokens and custom role claims (`student`, `admin`, `master`) server-side in `/api/_lib/auth.js`.
5. **Respects User Motion & Accessibility:** Full `prefers-reduced-motion: reduce` support across Dashboard, Kosh AI, FLIP lightbox, Hold-to-Delete, and card stack animations.

---

## Complete Directory Structure

```text
Koshify/
├── api/                                # Vercel Serverless Functions (STRICTLY 4 files)
│   ├── _lib/                           # Ignored by Vercel function counter
│   │   ├── auth.js                     # Firebase ID token & role-claim verification
│   │   └── firebaseAdmin.js            # Singleton Firebase Admin SDK initializer
│   ├── admin.js                        # Action router for School Admin operations
│   ├── kosh-ai.js                      # Gemini chat, syllabus guard, multimodal & image gen
│   ├── master.js                       # Action router for Master Admin operations
│   └── student.js                      # Action router for student auth, progress & dev tools
│
├── Assets/                             # Brand & Kosh AI media assets
│   ├── Avatar/                         # Boy.png, Girl.png (student PFPs, watermark-cropped in circle)
│   ├── Coins/                          # 1.jpeg, 2.jpeg, 5.jpeg, 10.jpeg, 20.avif
│   ├── Favicon/                        # Site icons & favicons
│   ├── Graphics/                       # pcardyps.png (piggy-bank illustration for Profile card)
│   ├── KoshAI/                         # avatar.mp4 (looping video), avatar.png (poster)
│   ├── Logo/                           # brand_mark.png & wordmark assets
│   ├── Notes/                          # 10.avif, 20.jpeg, 50.avif, 100.webp, 200.avif, 500.avif
│   └── Koshify Brand Identity Kit.pdf  # Official brand guidelines
│
├── css/                                # Page-specific stylesheets
│   ├── 404.css
│   ├── admin.css
│   ├── admlogin.css
│   ├── choose.css
│   ├── contact.css
│   ├── curriculum.css
│   ├── dev.css
│   ├── kosh-ai.css                     # Isolated Kosh AI workspace, pile, gallery & FLIP lightbox
│   ├── legal.css
│   ├── login.css
│   ├── main.css
│   ├── parent.css                      # Parent Portal Dashboard overrides (loaded after student.css)
│   ├── student.css                     # Sidebar, timer pill, Dashboard, Curriculum, Profile & modals
│   ├── styles.css                      # Public marketing home styles
│   └── vision.css
│
├── js/                                 # Page-specific JavaScript modules
│   ├── 404.js
│   ├── admin.js                        # School Admin CRUD UI
│   ├── admlogin.js                     # Admin / Master login
│   ├── choose.js                       # Role/portal chooser
│   ├── contact.js                      # Contact form handling
│   ├── curriculum.js                   # Public curriculum overview interactions
│   ├── dev.js                          # Developer sandbox controls
│   ├── firebase-config.js              # Firebase client SDK initialization
│   ├── home.js                         # Public landing page logic
│   ├── kosh-ai.js                      # Kosh AI chat, pile cycler, upload, FLIP lightbox, persistence
│   ├── legal.js                        # Legal pages helpers
│   ├── liquid.js                       # Fluid visual effects for marketing pages
│   ├── login.js                        # Student login flow
│   ├── main.js                         # Master school management console
│   ├── parent-koshai.js                # Read-only real-time Kosh AI Logs viewer for parents
│   ├── parent.js                       # Parent auth lock, Dashboard (4 KPIs) & live Firestore sync
│   ├── spiral3d.js                     # 3D decorative canvas animation
│   ├── student.js                      # Auth gate, timer, Dashboard, Curriculum & player bridge
│   └── vision.js                       # Vision page interactions
│
├── koshify-sessions/                   # MODULAR, REUSABLE SESSION ENGINE
│   ├── assets/
│   │   ├── backgrounds/                # 16:9 shared backdrops
│   │   │   ├── classroom.png
│   │   │   ├── home.png
│   │   │   ├── market.png
│   │   │   └── phone-screen.png
│   │   ├── characters/                 # Shared Koshify characters
│   │   │   ├── aarav.png               # 11-year-old learner (cyan & dark-slate tee)
│   │   │   └── diya.png                # Older sister/mentor (emerald top)
│   │   └── icons/                      # Clean SVG financial icons (11 icons)
│   │       ├── bank-vault.svg
│   │       ├── card.svg
│   │       ├── passbook.svg
│   │       ├── piggy-bank.svg
│   │       ├── qr-code.svg
│   │       ├── rupee-transfer.svg
│   │       ├── rupee.svg
│   │       ├── scam-alert.svg
│   │       ├── science-kit.svg
│   │       ├── shield.svg
│   │       └── upi.svg
│   ├── core/                           # SHARED ENGINE (Zero hardcoded class/session content)
│   │   ├── components/
│   │   │   ├── character-rig.js        # Character state & speaker focus renderer
│   │   │   └── ui-controls.js          # Story bar (Prev, Play/Pause, Next, Restart, Scrubber, Time)
│   │   ├── engine/
│   │   │   ├── animation-presets.js    # Reusable GSAP + CSS animation preset library
│   │   │   ├── flashcard-engine.js     # Interactive Playground & Quick Check renderer + shuffling
│   │   │   └── story-player.js         # Master JSON-driven cinematic stage controller
│   │   └── styles/
│   │       ├── flashcards.css          # 3D flip-card & quiz styling
│   │       ├── stage.css               # 16:9 layered cinematic stage layout
│   │       └── theme.css               # Brand color, typography & spacing tokens
│   └── classes/
│       └── class6/
│           ├── class6-config.js        # Master registry for Class 6 (Units 1–10, Sessions 1–100)
│           └── sessions/
│               ├── session-01/         # story.json + flashcards.json
│               ├── ...
│               └── session-100/        # 100 validated session folders total
│
├── index.html                          # Public marketing homepage
├── curriculum.html                     # Public curriculum showcase
├── vision.html                         # Platform vision & mission
├── contact.html                        # Contact & inquiry page
├── choose.html                         # Portal selection (Student / Admin)
├── login.html                          # Student login
├── admlogin.html                       # School Admin / Master login
├── student.html                        # Student portal (Dashboard, Curriculum, Kosh AI, Your Profile)
├── parent.html                         # Parent portal (Dashboard, Unit Status, Kosh AI Logs, Student Profile)
├── admin.html                          # School Admin dashboard
├── main.html                           # Master Console (multi-school management)
├── dev.html                            # Internal Developer Sandbox & QA panel
├── privacy-policy.html                 # Legal — Privacy Policy
├── terms-and-conditions.html           # Legal — Terms & Conditions
├── 404.html                            # Custom 404 error page
├── package.json                        # Node dependency manifest (firebase-admin)
├── vercel.json                         # Clean URLs & X-Robots-Tag noindex headers
├── .gitignore                          # Excludes .env, .env.local, node_modules, etc.
└── README.md                           # This document
```

---

## Pages & Portals Overview

| Route | File | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | `index.html` | Public | Marketing landing page, brand story, animated visuals |
| `/curriculum` | `curriculum.html` | Public | Public overview of Koshify's structured curriculum |
| `/vision` | `vision.html` | Public | Mission, educational philosophy, and K-12 roadmap |
| `/contact` | `contact.html` | Public | School partnership & support inquiry page |
| `/choose` | `choose.html` | Public | Role picker routing to Student or Admin login |
| `/login` | `login.html` | Public | Student sign-in (school/student ID + PIN) |
| `/admlogin` | `admlogin.html` | Public | School Admin & Master Admin login |
| `/student` | `student.html` | `student` (`noindex`) | Full learning portal: Dashboard, Curriculum, Kosh AI, Your Profile |
| `/parent` | `parent.html` | `parent` (`noindex`) | Parent Hub: Dashboard (4 KPIs incl. Session Limit & Time Left), Unit Status, read-only Kosh AI Logs, Student Profile |
| `/admin` | `admin.html` | `admin` (`noindex`) | School Admin portal: class-gated student CRUD, vacant ID reuse, Hold-to-Sign-Out |
| `/main` | `main.html` | `master` (`noindex`) | Master Console: school CRUD, allowed classes (1–12), Edit/Reset Pass modals, cascade delete |
| `/dev` | `dev.html` | Dev/QA (`noindex`) | Timer/limit freeze toggles, instant Unit 1–10 completion, progress tools |
| `/privacy-policy` | `privacy-policy.html` | Public | Privacy Policy |
| `/terms-and-conditions` | `terms-and-conditions.html` | Public | Terms & Conditions |
| `/*` (missing) | `404.html` | Public | Custom styled 404 error page |

---

## Modular Session Engine (`/koshify-sessions`)

The session player is built as a **self-contained, class-agnostic micro-framework** mounted inside `#session-player-modal` in `student.html`.

### Session Lifecycle Flow

```mermaid
stateDiagram-v2
  [*] --> CheckGates: Student clicks session
  CheckGates --> DailyLimitModal: New session & limit >= 1 today
  CheckGates --> StarGateModal: Previous session < 2 stars
  CheckGates --> Story: Eligible (or Replay)

  Story --> Story: Caption-synced scenes (Prev / Pause / Next / Restart)
  Story --> Playground: All scenes completed (Next unlocked)
  Playground --> QuickCheck: Interactive cards/activities completed
  QuickCheck --> Results: Randomized options shuffled on load & Retry
  Results --> [*]: 2+ stars unlocks next session
  Results --> QuickCheck: Retry Quick Check (options re-shuffled)
```

### Strict Engine Design Rules

1. **Zero Hardcoded Content in `/core`:** Story dialogue, titles, animations, scene props, flashcards, and quiz questions live exclusively in each session's `story.json` and `flashcards.json`.
2. **100% Caption-Only:** No audio, voiceover, or `speechSynthesis` API anywhere in `/core`. Scene playback duration is computed from caption length so every student has comfortable reading time.
3. **No Outro / Teaser Bloat:** Quick Check ends cleanly with the score summary, **Back to Playground**, **Retry Quick Check**, and **Return to Home** buttons — no extra wrap-up or Kosh AI outro cards.
4. **Fixed `1x` Playback:** Playback speed selector (`1x` / `1.25x`) is removed for focused, consistent pacing.
5. **No Fullscreen Toggle:** Story renders cleanly inside the responsive 16:9 stage frame.
6. **Gated Scene Progression:** On **new** sessions, `Next` stays disabled until the current story scene finishes playing; once unlocked, stepping back with `Prev` keeps `Next` enabled. On **already-completed** sessions (replays), `Next` is immediately enabled.
7. **Mid-Session Resume:** Leaving mid-story, mid-playground, or mid-quiz syncs state to Firestore (`save-mid-progress`) and `localStorage`, returning the student to the exact spot upon reopening.
8. **Option Shuffling:** `flashcard-engine.js` shuffles answer options on both initial load and every **Retry**.

### Cinematic Stage Layering (`z-index` Contract)

| Layer | `z-index` | Element | Layout Rule |
| :--- | :---: | :--- | :--- |
| Layer 0 | `0` | Backdrop (`home.png`, `classroom.png`, `market.png`, `phone-screen.png`) | `object-fit: cover`, 100% width/height, subtle Ken Burns motion |
| Layer 1 | `1` | Atmospheric FX | Rain lines, grid pulse, frost, sparkles, lightning flash |
| Layer 2 | `2` | Characters (`aarav.png`, `diya.png`) | `height: 62%`, `bottom: 14%`, `left/right: 8%` (active speaker `opacity: 1, scale(1.03)`; listener `0.78`; hidden or `46%` on `phone-screen.png`) |
| Layer 3 | `3` | Visual Props / Cards / Timelines / Tables / Badges | Open center zone (`top: 12%` to `58%`) — never blocks character faces |
| Layer 4 | `4` | Frosted Bottom Caption Bar | Always visible, centered dark pill (`bottom: 16px`, `max-width: 82%`) |
| Layer 5 | `5` | Story Control Bar | `← Prev`, `⏸ Pause / ▶ Play`, `Next →`, `↻ Restart`, segmented progress scrubber, `MM:SS / MM:SS` |

---

## Class 6 Curriculum Map (10 Units · 100 Sessions)

All **100 sessions** across **10 units** are populated, validated (`0 errors`), and registered in `/koshify-sessions/classes/class6/class6-config.js`:

| Unit | Sessions | Title | Core Themes |
| :---: | :---: | :--- | :--- |
| **1** | 01 – 10 | **Everyday Banking** | Banks, student savings accounts, passbooks, cash vs. digital transfers, card controls & safety |
| **2** | 11 – 20 | **Evolution of Money & Currency** | Barter, commodity money, coins, banknotes, currency security features, digital comparison |
| **3** | 21 – 30 | **Percentages & Simple Interest** | Fractions/percentages, `I = P × r × t`, comparing offers, saving vs. borrowing math |
| **4** | 31 – 40 | **Smart Goal Planning & Saving Habits** | Pocket money, Pay Yourself First, weekly/yearly goal roadmaps, patience & discipline |
| **5** | 41 – 50 | **Personal Budgeting & Money Tracking** | 3-jar system, 5-column trackers, micro-spending leaks, sinking funds, spreadsheet `=SUM` |
| **6** | 51 – 60 | **Smart Consumerism & Ad Psychology** | Needs vs. wants, peer pressure, ad tactics, 48-hour rule, unit pricing & label audits |
| **7** | 61 – 70 | **Digital Safety & Cybersecurity** | OTPs, passphrases, 2FA, phishing detection, public Wi-Fi risks, app permissions & logout |
| **8** | 71 – 80 | **Digital Payments & UPI Safety** | QR verification, payment receipts, pending/failed txns, spending limits, refund scams |
| **9** | 81 – 90 | **Earning, Value & Mini-Businesses** | Craft/lemonade stands, revenue/cost/profit, pricing, customer service, reinvestment splits |
| **10** | 91 – 100 | **Giving, Community & Citizenship** | Give jar, charity verification, lending boundaries, public goods & taxes, Session 100 Capstone |

### Curriculum Accordion Behavior (`student.html`)

- **Completed Units:** Highlighted in emerald green and **collapsed by default**.
- **Current Active Unit:** Standard surface and **expanded by default**.
- **Locked Units:** Greyed out with lock affordance and prevented from expanding until unlocked.

---

## Student Dashboard

Located inside `#tab-dashboard` in `student.html` (styled in `css/student.css`, hydrated by `renderDashboard()` in `js/student.js`):

- **Fluid 100% Width Layout:** Uses percentage/fraction CSS Grid tracks (`minmax(0, 62%) minmax(0, 1fr)`) with `0.36s cubic-bezier(0.22, 1, 0.36, 1)` transitions that smoothly widen and narrow as the sidebar collapses/expands.
- **Top Header Bar:** `"Dashboard"` title on the left, dynamic student avatar circle (`#147B68` initial) + student name seated beside the fixed top-right daily timer pill.
- **Hero Welcome Card:**
  - Deep-to-bright emerald gradient (`linear-gradient(125deg, #0D5C4E 0%, #147B68 48%, #0B3A32 100%)`), radial glow, diagonal sheen sweep, and hollow inline SVG line-art illustrations (**tilted ₹ banknote** + **overlapping stacked coins**).
  - **Active Course State:** Glowing CTA (`▶ Start Session {N}: {Title}`) launching `openSessionPlayer()` + frosted glass status bar showing **Session Limit** (`Not Completed` / `Completed` / `Unlimited`) and **Next Milestone** (`Unit {N}`).
  - **100% Completed State:** Automatically hides the CTA, Session Limit, and Next Milestone bar and displays **"🎉 Course Fully Completed!"** with a **"Replay Sessions Now →"** button routing straight to Curriculum.
- **Middle KPI Row (2 Equal Cards):**
  - **Kosh Stars Earned** (glowing gold star icon + live total).
  - **Average Quiz Score** (emerald seal icon + mastery `%` + quiz count).
- **Bottom Asymmetric Row:**
  - **Unit-Wise Progress:** All 10 Class 6 units with animated emerald bars, right-aligned `%`, and status pills (`✓ Completed`, `In Progress`, `Upcoming`).
  - **Overall Progress:** Animated SVG donut ring (`stroke-dashoffset` sweep) with center `%`, completion caption, and summary rows (`Sessions Done`, `Class 6 Mastery Rate`, `Units Completed`, `Quizzes Completed`, `Completion Goal: 100%`).

---

## Kosh AI — Syllabus-Guarded Multimodal Mentor

Implemented across `api/kosh-ai.js`, `css/kosh-ai.css`, and `js/kosh-ai.js` (locked outer viewport via `body.is-koshai-active` so only the message list scrolls).

### AI Pipeline & Pedagogical Guardrails

```mermaid
flowchart LR
  U["Student Prompt\n(+ Optional Image Upload / Paste)"] --> FE["js/kosh-ai.js\nCanvas Compress (max 1024px)\nDisable Send + Typing Dots"]
  FE --> API["POST /api/kosh-ai"]
  API --> AUTH["verifyIdToken(['student'])"]
  AUTH --> SYS["Build System Prompt\nCompleted vs Locked Sessions"]
  SYS --> GEM["Gemini Chat Models\n25s Timeout · 2x Backoff Retry"]
  GEM --> PARSE["Fence Strip + Safe {...} Slice\n(Never crashes on raw text)"]
  PARSE --> IMG{"Explicit Image\nIntent?"}
  IMG -- "No" --> RES["Return { reply, visual }"]
  IMG -- "Yes" --> IMAGEN["Imagen 3 (:predict)\n→ Gemini Image Fallback\n(No retries on 429)"]
  IMAGEN -- "OK" --> RES
  IMAGEN -- "Fail / 429" --> HONEST["Honest Simple Reply:\n'Cannot generate images right now.'"]
  HONEST --> RES
```

### Kosh AI Rules & Capabilities

1. **Completed Sessions (Full Help):** Explains concepts thoroughly using Indian Rupees (₹), worked math cards, flowcharts, or official `/Assets/` visuals (notes, coins, icons).
2. **Locked Sessions (Teaser-Only Mystery Rule):** Names the exact upcoming session number & title, gives only a 1–2 sentence teaser (zero formulas/answers), and sets `visual: null`.
3. **Off-Topic Queries:** Politely declines and redirects back to Class 6 financial literacy.
4. **Student Image Upload & Paste:** Paperclip button + `Ctrl+V` / `Cmd+V` clipboard paste (PNG/JPEG/WebP, max 4 MB raw, client-side `<canvas>` compression), thumbnail preview chip with `×`, sent to Gemini as multimodal `inline_data`.
5. **Real AI Image Generation:**
   - Primary: `imagen-3.0-generate-002:predict` (`4:3` PNG bytes).
   - Fallback: `gemini-2.0-flash-exp-image-generation:generateContent` → `gemini-2.5-flash-image:generateContent`.
   - Zero static `/Assets/` substitution for explicit image requests, zero false `"Here is..."` captions on failure, and `retryOn429: false` so free-tier quota limits (`HTTP 429`) fail fast with a friendly message (`"Cannot generate images right now. Please try again later!"`) while logging full diagnostics under `[Kosh AI Image Error]`.
6. **Hover Zoom & FLIP Animated Lightbox:** Every image inside chat bubbles (AI-generated, student-uploaded, and `/Assets/` currency/icons) has a subtle hover scale (`1.025`), translucent bottom-right zoom badge, smooth **FLIP expand-from-origin** (`420ms`) and **reverse shrink-back** (`380ms`) animations, blurred backdrop, top-right `×`, caption pill, scroll lock, and `Escape` close.

### Past Conversations Paper Pile & Expanded Gallery

- **Exact 10-Sheet Overlapping Desk Pile (`420 × 390 px`, fixed compact height):**
  - Always displays **10 layered sheets** (`N` filled white cards in the lowest slots + `10 - N` soft-tinted blank filler sheets tucked underneath, with `N = 0` showing `"No conversations"` at center).
  - Real titles, real timestamps (never invented), dynamic student name, clean message boxes (`#F4F6F9`, `1px solid #DDE2EA`), `16px` folded top-right dog-ear triangle, and a `14 × 40 px` silver-grey metal paperclip pinned to **slot 3**.
  - Scaled responsively (`min(1.16, availW / 420)`) and centered horizontally/vertically with a subtle whole-stack hover scale (`1.03`).
  - **One-by-One Staggered Entrance:** On opening Kosh AI, all 10 sheets drop in back-to-front one by one (`190ms` stagger, `230ms` drop). An `isEntrancePlaying` guard prevents async Firestore refreshes from interrupting the animation.
  - **In-Place Zero-Blink Updates:** Subsequent actions (Back/Forward, New Chat, sending a message) patch existing card DOM nodes in place via content signatures — zero full-stack blinking, with subtle fade-in (`kaiMsgSoftFade`) on updated message previews.
  - **Back / Forward Cycler Pill:** Rounded-rectangle control beneath the pile (`#kai-stack-nav`) that plays a physical **lift-and-tuck** (`kaiLiftToBack`) or **pull-to-front** (`kaiPullToFront`) animation while shifting the remaining cards smoothly.
  - **Click Stack to Expand:** Clicking anywhere on the pile opens the **View All** 2-row horizontal scrolling gallery (with `scroll-padding-inline: 40px` so left cards keep clean bezel spacing).
- **10-Conversation Cap & Hold-to-Delete:**
  - Hard cap of **10 saved conversations** (`Past Conversations (N / 10)`).
  - **Individual Hold-to-Delete (`1200ms`):** Pointer/touch hold sweeps a red progress gradient across the button; releasing early retracts it cleanly.
  - **Hold-to-Delete All (`#kai-delete-all-btn`):** Brighter-red hold button beside the `×` close button in the View All overlay.
  - Deletes from both **Firestore** (`students/{studentId}/koshChats/{chatId}`) and **`localStorage`** (`koshChats_${studentId}`).

---

## Daily Guardrails, Progression & Mastery Rules

| Rule | Value / Behavior |
| :--- | :--- |
| **Daily Learning Timer** | `900s` (15 minutes) tracked against wall-clock time; warns as time runs low; shows lockout modal at `00:00`. |
| **Daily New Session Limit** | `1` new session per IST calendar day. Shown inside the Curriculum hero card (`0 / 1` or `1 / 1`), Student Dashboard, and Parent Dashboard. |
| **Kosh AI Daily Message Limit** | `10` messages per IST calendar day, enforced server-side in `/api/kosh-ai.js`. Swaps the input row for `"Daily limit of 10 messages reached. Chat again tomorrow!"` until midnight. |
| **Replay Safety** | Replaying an already-completed session preserves its original `completedAt` timestamp, so replays **never** count toward the daily limit. |
| **Midnight Reset** | Automatically resets timer to `15:00`, daily session limit to `0 / 1`, Kosh AI message limit to `0 / 10`, and refreshes UI at **12:00 AM IST**. |
| **Mastery Star Threshold** | `100%` → **3 stars**, `>= 66%` → **2 stars**, else **1 star**. Minimum **2 stars** required to unlock the next sequential session. |
| **Mid-Session Sync** | Debounced (`450ms`) save of current phase/scene/question index to Firestore & `localStorage`. |
| **Freeze Overrides** | Admin/Dev Sandbox can freeze the 15-min timer or daily session limit independently for QA testing. |

---

## Backend API Architecture (Vercel Hobby 4-Function Limit)

Vercel Hobby deployments cap serverless functions at **12**. Koshify consolidates **all 13 endpoints** into **exactly 4 serverless function files** directly inside `/api/` (routed via `action` parameter). Helpers inside `/api/_lib/` are ignored by Vercel's function detector.

| Function File | Method(s) | `action` Values | Auth Role | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `/api/admin.js` | `POST` | `login`, `create-student`, `update-student`, `delete-student`, `reset-pin` | `admin` (except `login`) | School Admin student management |
| `/api/master.js` | `POST` | `login`, `create-school`, `update-school`, `delete-school`, `reset-school-password` | `master` (except `login`) | Multi-school provisioning, allowed classes (1–12), password resets & cascade delete |
| `/api/student.js` | `POST`, `GET` | `login`, `save-progress` (`heartbeat`, `save-mid-progress`, `clear-mid-progress`, `complete_session`), `get-kosh-chats`, `save-kosh-chat`, `delete-kosh-chat`, `delete-all-kosh-chats`, `dev-update-progress` | `student` / `parent` / dev (except `login`) | Student auth, timer heartbeats, progress, Admin SDK Kosh AI chat CRUD & completions |
| `/api/kosh-ai.js` | `POST` | `chat` (default), `generate-image` | `student` | Gemini 4-tier Class 6–10 routing, authoritative progress check, 10 msg/day limit, multimodal vision & Imagen/Gemini image gen |

### Shared Server Helpers (`/api/_lib/`)

- **`firebaseAdmin.js`:** Singleton Firebase Admin SDK initializer reading service account credentials from environment variables.
- **`auth.js`:** Verifies `Authorization: Bearer <idToken>` headers and validates custom role claims (`student`, `admin`, `master`), returning structured HTTP `401` / `403` JSON errors.

---

## Firestore & LocalStorage Data Model

### Cloud Firestore Collections

```text
schools/{schoolId}
  ├── name: string
  ├── code: string
  ├── passwordHash: string
  └── createdAt: timestamp

students/{studentId}
  ├── fullName: string
  ├── studentId: string
  ├── schoolId: string
  ├── pinHash: string
  ├── classLevel: number (6)
  ├── progress: {
  │     dateKey: string (IST YYYY-MM-DD),
  │     secondsUsedToday: number (0..900),
  │     timerFrozen: boolean,
  │     dailySessionOverride: 'reset' | 'locked' | 'frozen' | null,
  │     dailySessionOverrideDate: string,
  │     sessionsResetAt: number,
  │     sessions: {
  │       "1": {
  │         completed: boolean,
  │         stars: 1 | 2 | 3,
  │         score: number,
  │         total: number,
  │         completedAt: number (ms epoch — preserved on replay),
  │         inProgress?: { phase, sceneIdx, quizIdx, ... }
  │       },
  │       ...
  │     }
  │   }
  └── koshChats/{chatId}                 # Max 10 saved chats per student
        ├── title: string
        ├── createdAt: timestamp
        ├── updatedAt: timestamp
        └── messages: [
              {
                role: 'user' | 'assistant',
                text: string,
                imageDataUrl?: string,   # Compressed base64 JPEG (user uploads)
                visual?: { type, title, nodes|steps|items|url, caption },
                timestamp: number
              }
            ]
```

### Scoped `localStorage` Keys

- `koshify_c6_progress_{studentId}` — Local mirror of `sessions` progress map
- `koshify_last_screen_{studentId}` — Last active tab, session ID, and phase
- `koshify_reset_ts_{studentId}` — Last dev/admin session reset timestamp
- `koshChats_{studentId}` — Local mirror of up to 10 Kosh AI conversations (automatically strips oversized base64 images on quota fallback without affecting Firestore)

---

## Brand Identity & Design System

| Token | Value | Usage |
| :--- | :--- | :--- |
| Primary Deep Emerald | `#0D5C4E` / `#0A1D19` | Sidebar, hero gradient start, dark surfaces |
| Brand Emerald | `#147B68` | Active pills, avatars, progress bars, donut ring |
| Bright Accent Emerald | `#10B981` / `#059669` | Primary CTA glows, scrollbars, success accents |
| Gold Highlight | `#F59E0B` / `#FBBF24` / `#FDE047` | Kosh Stars, warning timer state, brand wordmark dot |
| Warm Parchment BG | `#F7F6F2` / `#F8F7F4` | Main workspace & Kosh AI paper-pile stage |
| Clean Surface | `#FFFFFF` | Cards, message bubbles, modals |
| Ink / Secondary Text | `#0F172A` / `#1E293B` / `#64748B` | Headings, body copy, captions |
| Typography | `Plus Jakarta Sans`, `Fredoka`, `Inter`, `DM Mono` | Loaded via Google Fonts in `student.html` |
| Standard Motion Curve | `cubic-bezier(0.22, 1, 0.36, 1)` | Sidebar resize, FLIP lightbox, Dashboard sweeps, card shifts |

---

## Developer Sandbox (`dev.html`)

An internal QA tool (`noindex, nofollow`) for testing every state without waiting for real-time timers or manually playing 100 sessions:

- **Freeze Timer Toggle:** Pauses the 15-minute daily countdown indefinitely.
- **Freeze Daily Limit Toggle:** Allows playing unlimited new sessions per day during QA.
- **Kosh AI Daily Message Limit Controls:** Instant **Reset (`0 / 10`)** and **Finish Limit (`10 / 10`)** buttons synced with IST date keys.
- **Reset Today's Timer / Limit:** Instantly resets daily counters without wiping session completions.
- **Unit 1–10 Instant Completion Controls (`#dev-units-grid`):** Mark entire units complete/incomplete to verify Curriculum accordion states, Dashboard donut/bar animations, and the **100% Course Fully Completed** hero banner.

---

## Security, Privacy & Vercel Configuration

### `vercel.json`

- `cleanUrls: true` — Serves `/student` instead of `/student.html`.
- `trailingSlash: false` — Canonical URLs without trailing slashes.
- `X-Robots-Tag: noindex, nofollow` applied to `/main`, `/admin`, `/admlogin`, `/student`, `/parent`, and `/dev`.

### Secrets & Hygiene

- `.env` and `.env.local` are strictly listed in `.gitignore` and never committed.
- All Gemini / Imagen API requests route server-side through `/api/kosh-ai.js` — `GEMINI_API_KEY` is never exposed to the browser.
- All Firestore Admin mutations require verified Firebase ID tokens and role claims.

---

## Environment Variables

Configure these in **Vercel Project Settings → Environment Variables**:

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | Yes | Google AI Studio key for Kosh AI text, multimodal vision & image generation (note: Tier 1 billing required on Google AI Studio for Imagen / Gemini image generation quota > 0) |
| `FIREBASE_PROJECT_ID` | Yes | Firebase project identifier for Admin SDK |
| `FIREBASE_CLIENT_EMAIL` | Yes | Firebase service account email |
| `FIREBASE_PRIVATE_KEY` | Yes | Firebase service account private key (with `\n` newlines) |

---

## Local Development & Validation

### Prerequisites
- Node.js 18+
- Vercel CLI (`npm i -g vercel`) for testing `/api/*` serverless routes locally

### Setup & Run
```bash
git clone https://github.com/Rudraksh789/Koshify.git
cd Koshify
npm install
vercel dev
```

### Quick Sanity Checks
```bash
# 1. Syntax-check core frontend & API modules
node --check api/kosh-ai.js
node --check api/student.js
node --check js/student.js
node --check js/kosh-ai.js
node --check koshify-sessions/core/engine/story-player.js
node --check koshify-sessions/core/components/ui-controls.js

# 2. Verify Vercel Hobby function count (MUST be <= 12; target is 4)
# PowerShell:
(Get-ChildItem api -File).Count

# 3. Verify zero voiceover / speechSynthesis in /koshify-sessions/core
# PowerShell:
Select-String -Path "koshify-sessions\core\**\*" -Pattern "speechSynthesis"
```

---

## Planned Roadmap & Future Scaling

Because Koshify was engineered from day one around **strict separation of concerns**, scaling beyond Class 6 requires zero engine rewrites:

### Phase 1 — Multi-Grade Curriculum Expansion (Classes 7–12)
- [ ] **Class 7** (`koshify-sessions/classes/class7/`): Compounding basics, digital banking apps, budgeting frameworks, consumer rights.
- [ ] **Class 8** (`koshify-sessions/classes/class8/`): Taxes (GST/income overview), insurance fundamentals, credit vs. debit, scam forensics.
- [ ] **Class 9–10**: Investing concepts (mutual funds, FDs, SIP math, inflation erosion), entrepreneurship unit economics, reading financial statements.
- [ ] **Class 11–12**: Personal tax planning, asset allocation, retirement compounding, credit scores, macroeconomic literacy.

### Phase 2 — Institutional & Teacher Tooling
- [ ] **Classrooms / Sections inside `admin.html`:** Bulk CSV student onboarding, section-level mastery heatmaps, and printable progress reports.
- [ ] **Teacher Dashboard:** View average unit quiz scores, identify struggling sessions, and assign optional revision goals.
- [ ] **Parent Weekly Digest:** Automated summary emails/PDFs showing minutes learned, stars earned, and completed topics.

### Phase 3 — Kosh AI Enhancements
- [ ] **Multi-Grade Syllabus Scoping:** Dynamically load the student's enrolled class config (`class6`–`class12`) inside `/api/kosh-ai.js`.
- [ ] **Paid Image Tier / Fallback Provider:** Enable Tier 1 Google AI Studio billing (or wire an alternate image provider fallback on HTTP 429) for consistent live illustrations.
- [ ] **Concept Flashcard Generation:** Generate on-demand quick revision cards strictly from completed sessions.
- [ ] **Bilingual / Regional Support:** Hindi and regional-language captions & Kosh AI responses for wider K-12 Indian reach.

### Phase 4 — Engagement, Reliability & Scale
- [ ] **Achievement Badges & Streak Milestones:** Visual badges inside the Student Profile & Dashboard (e.g., *7-Day Saver*, *Unit Master*, *Cyber Guardian*).
- [ ] **Student Profile Tab (`#tab-profile`):** Editable avatar accents, password/PIN change requests, certificates for 100% class completion.
- [ ] **Automated CI Validation Pipeline:** GitHub Actions check validating all `story.json` and `flashcards.json` schemas, asset path integrity, `api/` file count (`<= 4`), and JS syntax on every push to `main`.
- [ ] **PWA / Offline Caching:** Service worker caching for session JSON and shared `/Assets/` to deliver instant loads on low-bandwidth school networks.
- [ ] **Comprehensive Analytics:** Privacy-safe event tracking for session drop-off points and quiz difficulty calibration.

---

<p align="center">
  <strong>Koshify</strong> — Building financially fearless Indian students, 15 minutes a day.<br/>
  <a href="https://koshify-kf.vercel.app">koshify-kf.vercel.app</a>
</p>
