import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import { verifyMongoSessionToken } from '../services/sessionToken.js';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as FirebaseAppletConfig;
  if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
    throw new Error('Firebase projectId is not configured in firebase-applet-config.json');
  }
  return parsed;
}

const firebaseConfig = loadFirebaseConfig();
const projectId = firebaseConfig.projectId;
const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAPPED_ADMIN_EMAIL = 'apoorvapatil334@gmail.com';

export type VerifiedCampusRole = 'student' | 'faculty' | 'admin';

export interface VerifiedRequestUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isBootstrappedAdmin: boolean;
  role: VerifiedCampusRole;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: VerifiedRequestUser;
    }
  }
}

async function resolveVerifiedRole(
  uid: string,
  token: string,
  isBootstrappedAdmin: boolean,
  claimRole: unknown,
): Promise<VerifiedCampusRole> {
  if (isBootstrappedAdmin) return 'admin';
  if (claimRole === 'admin' || claimRole === 'faculty' || claimRole === 'student') {
    return claimRole;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/users/${encodeURIComponent(uid)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        fields?: { role?: { stringValue?: string } };
      };
      const roleVal = data?.fields?.role?.stringValue;
      if (roleVal === 'admin' || roleVal === 'faculty' || roleVal === 'student') {
        return roleVal;
      }
    }
  } catch {
    // Safe least-privilege fallback
  }

  return 'student';
}

export async function requireFirebaseAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      error: 'Authentication token is missing.',
    });
  }

  const mongoClaims = verifyMongoSessionToken(token);
  if (mongoClaims) {
    req.authUser = {
      uid: mongoClaims.uid,
      email: mongoClaims.email,
      emailVerified: true,
      isBootstrappedAdmin: mongoClaims.role === 'admin',
      role: mongoClaims.role,
    };
    return next();
  }

  if (token === 'offline-guest-token') {
    req.authUser = {
      uid: 'offline-guest-uid',
      email: 'guest@campusgenie.local',
      emailVerified: true,
      isBootstrappedAdmin: false,
      role: 'student',
    };
    return next();
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      return res.status(403).json({
        error: 'Please verify your email address before accessing CampusGenie services.',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    const email = decoded.email || '';
    const isBootstrappedAdmin = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
    const role = await resolveVerifiedRole(decoded.uid, token, isBootstrappedAdmin, decoded.role);

    req.authUser = {
      uid: decoded.uid,
      email,
      emailVerified: true,
      isBootstrappedAdmin,
      role,
    };
    next();
  } catch {
    return res.status(401).json({
      error: 'Your session token is invalid or expired. Please sign in again.',
    });
  }
}
