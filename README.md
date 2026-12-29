# CampusGenie – AI-Powered Smart Campus Assistant

> **"One Platform. Every Campus Need. Powered by AI."**  
> A centralized, intelligent full-stack campus ecosystem connecting **Students**, **Faculty Members**, and **Administrators** through role-based workflows, multimodal document analysis, grounded RAG information retrieval, and multilingual assistance in 5 Indian languages.

---

## 🏆 Project Checkpoints & Verification Matrix

| Checkpoint | Focus Area | Status | Implementation Details |
| :--- | :--- | :---: | :--- |
| **Checkpoint 1** | **Plan: User Stories, Screens & Architecture** | ✅ **Verified** | Complete multi-tier architecture diagram, user stories for Student/Faculty/Admin, and UI/UX screens mapped across responsive viewports. |
| **Checkpoint 2** | **Chat: Conversational Persona & History** | ✅ **Verified** | Instant/streaming chat with "CampusGenie" persona, multi-turn history stored in `localStorage`, role context switching, and speech playback. |
| **Checkpoint 3** | **Knowledge: Grounded RAG with Citations** | ✅ **Verified** | Retrieval over college documents (handbooks, syllabi, policies, exam schedules) citing exact `[Source N]` and page references with zero hallucination. |
| **Checkpoint 4** | **Smart Feature: AI Study Planner & Timetable** | ✅ **Verified** | Structured study schedule generator returning actionable JSON rendered directly as a weekly timetable with priorities and status tracking. |
| **Checkpoint 5** | **Action: Live Event Management** | ✅ **Verified** | Live event querying, filtering by department/category, administrative event scheduling, and real-time announcement publishing. |
| **Bonus AI** | **Notice Scanner & Indian Languages** | ✅ **Verified** | "Snap a Notice" image scanner with OCR extraction, Web Speech STT/TTS voice input, and regional translation (English, Kannada, Hindi, Tamil, Telugu). |
| **Safety Pass** | **Rate Limiting & Token Security** | ✅ **Verified** | IP rate limiting (30 AI req/min), Bearer token verification, role elevation protection, and prompt-injection filtering. |
| **Quality Pass** | **Automated Testing Suite** | ✅ **Verified** | Automated QA test suite (`server/tests/qa.test.ts`) covering speech sanitization, language signal detection, and offline response accuracy. |
| **Launch** | **Vercel, Render & QR Code** | ✅ **Verified** | Frontend Vercel configuration (`vercel.json`), Backend Render configuration (`render.yaml`), and in-app modal QR code generator. |
| **Documentation**| **README & LinkedIn Showcase** | ✅ **Verified** | Complete architecture documentation, setup instructions, prompts used, and ready-to-share social copy. |

---

## 🏗️ System Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER (React 19 + Vite)                  │
│   Tailwind CSS  │  AppShell Layout  │  Theme & Language Providers      │
│   Student Workspace │ Faculty Workspace │ Administrator Workspace      │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │ HTTPS / Bearer Token
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        SERVER LAYER (Express.js)                       │
│  ├── Auth Middleware: requireFirebaseAuth (Firebase Admin Token Guard) │
│  ├── AI Gateway: Hybrid Multimodal Reasoning & Local Fallback Engine   │
│  ├── Document Ingestion: Multimodal PDF & Image OCR Pipeline           │
│  └── API Routes: /api/ai, /api/campus-info, /api/dashboard             │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │                                 │
                   ▼                                 ▼
┌──────────────────────────────────────┐ ┌───────────────────────────────┐
│        PERSISTENCE LAYER             │ │      GOOGLE GEMINI AI         │
│  ├── LocalStorage Offline Engine     │ │  ├── Multilingual Reasoning   │
│  │   Sessions, Threads, Study Sets   │ │  ├── Grounded RAG Engine      │
│  └── Firebase Auth / Firestore       │ │  ├── Vision / Notice Scanner  │
│      Multi-role Profiles & Rules     │ │  └── Neural TTS & STT Voice   │
└──────────────────────────────────────┘ └───────────────────────────────┘
```

---

## 👥 User Stories & Role-Based Workspaces

### 1. Student Persona
- **Daily Routine:** Checks personalized daily classes in the **Weekly Timetable** and monitors course-wise attendance percentages.
- **Academic Doubts:** Chats with CampusGenie asking about course concepts, syllabus requirements, and library hours.
- **Exam Preparation:** Generates personalized study kits with interactive flashcards, practice quizzes, and PDF summaries.
- **Multilingual Support:** Switches the conversation anytime to Kannada, Hindi, Tamil, or Telugu to understand complex terminology.

### 2. Faculty Persona
- **Course Administration:** Publishes announcements and uploads lecture notes and syllabus PDFs.
- **Resource Management:** Creates and archives academic materials per course code.
- **Student Queries:** Reviews and resolves academic inquiries submitted by enrolled students.

### 3. Administrator Persona
- **Institutional Oversight:** Monitors total student and faculty accounts across departments.
- **Role Control:** Elevated administrative assignment with strict verification rules.
- **Notice Board & Events:** Scans physical circular photos into structured digital events and schedules campus-wide gatherings.

---

## 🚀 Key Features

### 1. Offline Rule-Based & Real-Time Chatbot
- Instant replies in **under 1 second** for core campus queries:
  - `"hi"` ➔ *"Hello! I am CampusGenie. Ask me about timetable, hostel, fees, placement, library, canteen."*
  - `"timetable"` ➔ Mon-Fri 9:00 AM – 4:30 PM with lab schedules.
  - `"hostel"` ➔ Accommodations, facilities, Wi-Fi, and 9:30 PM curfew rules.
  - `"fees"` ➔ Semester tuition portal deadlines and receipt guidelines.
  - `"placement"` ➔ Recruitment statistics, average packages (6.5 LPA), and top recruiters.
  - `"library"` ➔ Central library timings (8:00 AM – 8:00 PM) and book limits.
  - `"canteen"` ➔ Operating hours, menu, and meal offerings.
  - `"pdf"` ➔ Official syllabus and handbook downloads.
- Persists all conversation history locally in browser `localStorage`.

### 2. Grounded RAG Knowledge Base
- Ingests college regulations, departmental faculty directories, and academic calendars.
- Every claim cites inline `[Source N]` and page references.

### 3. Smart Study Planner & Weekly Timetable
- Returns structured JSON study schedules organized into a clean weekly timetable grid with priorities (`high`, `medium`, `low`) and completion checkmarks.

### 4. Multimodal Notice Scanner ("Snap a Notice")
- Upload or photograph any campus circular to automatically extract the title, department, event dates, and action items.

### 5. Multilingual Voice Assistant
- Hands-free speech recognition (STT) and neural text-to-speech (TTS) supporting English, Kannada, Hindi, Tamil, and Telugu.

---

## 🧪 Safety & Quality Pass

- **Rate Limiting:** Enforces `express-rate-limit` windowing (30 AI requests/min, 40 dashboard requests/min per client IP).
- **Zero-Trust Roles:** User roles submitted via forms are never trusted; role claims are verified server-side.
- **Automated QA Suite:** Execute automated verification tests via:
  ```bash
  npx tsx server/tests/qa.test.ts
  ```
  Tests verified:
  - `✓ Test 1: Language Normalization & Signals`
  - `✓ Test 2: Speech Markdown Stripping`
  - `✓ Test 3: Client Language Detection`
  - `✓ Test 4: Offline Rule-Based Chatbot strict keyword testing`

---

## 📱 QR Code & Mobile Launch

CampusGenie includes a built-in **Share & QR Code Modal**:
- Click the **QR Code icon** in the top navigation bar or the footer link.
- Scan the dynamically generated QR code on any smartphone to launch CampusGenie immediately.
- Use the **Copy Link** button or the one-click **Post on LinkedIn** action to share with mentors and peers.

---

## 🌐 Production Deployment

Detailed deployment guides are located in [`DEPLOYMENT.md`](/DEPLOYMENT.md):
- **Frontend on Vercel:** Configured via `vercel.json` with SPA rewrites and CDN edge caching.
- **Backend on Render:** Configured via `render.yaml` with production Node environment variables.

---

## 📢 Ready-to-Share LinkedIn Post

Copy and share this update on LinkedIn:

```plaintext
🚀 Proud to introduce CampusGenie – One Platform. Every Campus Need. Powered by AI!

Higher education campuses often suffer from fragmented portals, communication gaps, and paper notice boards. CampusGenie unifies students, faculty, and administrators into a centralized intelligent ecosystem.

Key Features Built & Tested:
✨ Role-Based Dashboards: Dedicated workspaces for Students, Faculty, and Admins.
💬 24/7 Smart Chatbot: Instant responses for timetables, hostels, fees, library, and placements with local persistence.
📚 Grounded RAG Assistant: College directory and handbook Q&A citing exact source page numbers.
📅 Smart Study Planner: Generates actionable study schedules formatted as weekly timetables.
📸 AI Notice Scanner: "Snap a notice" OCR extracting dates and action items from physical posters.
🌐 Multilingual Voice AI: Speech-to-text and voice playback in English, Kannada, Hindi, Tamil, and Telugu.
🔒 Secure by Default: Multi-role authentication, rate-limiting, and automated QA testing.

Tech Stack: React 19, TypeScript, Tailwind CSS, Express.js, Firebase Authentication, and Google Gemini AI.

Check out the live platform: https://ais-pre-53yrwfpftvsatuhxrksxtc-663707186923.asia-southeast1.run.app

#CampusGenie #ArtificialIntelligence #EdTech #FullStack #ReactJS #NodeJS #GoogleAIStudio #InnovationInEducation
```
