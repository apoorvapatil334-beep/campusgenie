# CampusGenie Production Deployment Guide

CampusGenie is an enterprise-grade AI-powered campus management platform built with React, TypeScript, Tailwind CSS, Express, Firebase Authentication, MongoDB Atlas, and Google Gemini AI.

This guide details the steps required to deploy CampusGenie to production:
1. Frontend Deployment on Vercel
2. Backend Deployment on Render
3. MongoDB Atlas Database Setup
4. Firebase Authentication Configuration
5. Gemini API Setup
6. End-to-End Verification

---

## 1. Prerequisites
- **GitHub Repository**: Push your CampusGenie repository to GitHub.
- **MongoDB Atlas Account**: Set up a production MongoDB cluster (`mongodb+srv://...`).
- **Firebase Project**: Configure Firebase Authentication and Firestore rules.
- **Google AI Studio Account**: Generate a Gemini API key.

---

## 2. Backend Deployment (Render)

Render provides robust hosting for Node.js Express backend APIs.

1. **Create a New Web Service**:
   - Connect your GitHub repository containing CampusGenie.
   - Set **Environment**: `Node`
   - Set **Build Command**: `npm install && npm run build`
   - Set **Start Command**: `tsx server.ts` (or `node server.js` after compilation)
2. **Configure Environment Variables**:
   In your Render Dashboard, add the following environment variables:
   - `NODE_ENV`: `production`
   - `PORT`: `10000` (or Render's assigned port)
   - `GEMINI_API_KEY`: Your secure Google Gemini API key
   - `MONGODB_URI`: Your MongoDB Atlas connection string (`mongodb+srv://user:pass@cluster.mongodb.net/...`)
   - `MONGODB_DB_NAME`: `campusgenie`
3. **Deploy**:
   Click **Create Web Service**. Once deployed, note your Render backend URL (e.g., `https://campusgenie-backend.onrender.com`).

---

## 3. Frontend Deployment (Vercel)

Vercel offers high-performance global CDN hosting for React SPAs.

1. **Import Project**:
   - Import your GitHub repository into Vercel.
   - Framework Preset: `Vite`
   - Root Directory: `./` (or leave default)
   - Build Command: `npm run build`
   - Output Directory: `dist`
2. **Configure Environment Variables**:
   - `VITE_FIREBASE_API_KEY`: Your Firebase Web API Key
   - `VITE_FIREBASE_AUTH_DOMAIN`: Your Firebase Auth Domain
   - `VITE_FIREBASE_PROJECT_ID`: Your Firebase Project ID
   - `VITE_FIREBASE_STORAGE_BUCKET`: Your Firebase Storage Bucket
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`: Your Firebase Messaging Sender ID
   - `VITE_FIREBASE_APP_ID`: Your Firebase App ID
   - `VITE_API_BASE_URL`: Your Render backend URL (`https://campusgenie-backend.onrender.com`)
3. **Configure API Rewrites (`vercel.json`)**:
   Ensure `vercel.json` routes `/api/*` requests to your Render backend and handles SPA client-side routing.
4. **Deploy**:
   Click **Deploy**. Your Vercel production URL will be generated (e.g., `https://campusgenie.vercel.app`).

---

## 4. MongoDB Atlas & Firebase Configuration

1. **MongoDB Atlas**:
   - Whitelist Render server IP addresses (or allow access from anywhere `0.0.0.0/0` for serverless/cloud connections).
   - Verify collections for Users, Conversations, Messages, Campus Documents, Notices, Events, and Study Notes.
2. **Firebase Auth Authorized Domains**:
   - In Firebase Console > Authentication > Settings > Authorized Domains, add your Vercel production domain (`campusgenie.vercel.app`).

---

## 5. Post-Deployment Verification

Once deployed, verify the following core workflows:
1. **Authentication**: Register a new student/faculty/admin account, verify email, log in, and test password recovery.
2. **Dashboards**: Confirm role-based access for Student, Faculty, and Administrator dashboards.
3. **AI Chatbot & RAG**: Ask campus-related questions and verify grounded answers with source references.
4. **Multilingual Support**: Switch between English, Kannada, Hindi, Tamil, and Telugu and test responses.
5. **Voice Assistant**: Test speech-to-text input and text-to-speech AI voice playback.
6. **PDF Analyzer**: Upload sample study notes or syllabus PDFs and verify AI summarization and flashcard generation.
7. **Study Assistant**: Test AI notes generator, doubt solver, and study planner.
8. **Mobile Responsiveness**: Test the application layout across mobile devices and tablets.
