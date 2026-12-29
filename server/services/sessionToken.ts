import crypto from 'crypto';
import type { VerifiedCampusRole } from '../middleware/firebaseAuth.js';

const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export interface MongoSessionClaims {
  uid: string;
  email: string;
  role: VerifiedCampusRole;
  displayName: string;
  department: string;
  institution: string;
  campusId: string;
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function signMongoSessionToken(
  claims: Omit<MongoSessionClaims, 'exp'>,
): string {
  const fullClaims: MongoSessionClaims = {
    ...claims,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullClaims), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload);
  return `cgm.${encodedPayload}.${signature}`;
}

export function verifyMongoSessionToken(token: string): MongoSessionClaims | null {
  if (!token.startsWith('cgm.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signPayload(encodedPayload);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<MongoSessionClaims>;

    if (
      !decoded ||
      typeof decoded.uid !== 'string' ||
      typeof decoded.email !== 'string' ||
      (decoded.role !== 'student' && decoded.role !== 'faculty' && decoded.role !== 'admin') ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }

    return {
      uid: decoded.uid,
      email: decoded.email,
      role: decoded.role,
      displayName: typeof decoded.displayName === 'string' ? decoded.displayName : 'Campus Member',
      department: typeof decoded.department === 'string' ? decoded.department : 'General Studies',
      institution:
        typeof decoded.institution === 'string'
          ? decoded.institution
          : 'CampusGenie University',
      campusId: typeof decoded.campusId === 'string' ? decoded.campusId : 'CG-USER',
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}
