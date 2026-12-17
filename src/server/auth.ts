import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_SESSION_SECRET;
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
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface SessionPayload {
  profileId: number;
  uid: string;
  email: string;
  role: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `cc_${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('cc_')) return null;
  const raw = token.slice(3);
  const dotIdx = raw.indexOf('.');
  if (dotIdx === -1) return null;
  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function isInitialAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const bootstrap = (process.env['ADMIN_BOOTSTRAP_EMAIL'] || '').trim().toLowerCase();
  return (
    normalized === 'pallavitodakar38@gmail.com' ||
    (bootstrap.length > 0 && normalized === bootstrap)
  );
}

export interface AuthenticatedProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'student' | 'donor' | 'admin';
  emailVerified: boolean;
  avatarUrl: string | null;
  isSuspended: boolean;
}

export interface AuthRequest extends Request {
  profile?: AuthenticatedProfile;
}

async function resolveBearerToken(token: string): Promise<AuthenticatedProfile | null> {
  // 1. Check CampusCause signed session token
  if (token.startsWith('cc_')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const rows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, payload.profileId))
      .limit(1);
    const p = rows[0];
    if (!p || p.isSuspended) return null;
    return {
      id: p.id,
      uid: p.uid,
      email: p.email,
      fullName: p.fullName,
      role: p.role as 'student' | 'donor' | 'admin',
      emailVerified: p.emailVerified,
      avatarUrl: p.avatarUrl,
      isSuspended: p.isSuspended,
    };
  }

  // 2. Verify Firebase ID Token
  const decoded = await adminAuth.verifyIdToken(token);
  const email = (decoded.email || '').toLowerCase();
  if (!email) return null;

  const existing = await db
    .select()
    .from(profiles)
    .where(eq(profiles.uid, decoded.uid))
    .limit(1);

  if (existing[0]) {
    const p = existing[0];
    if (p.isSuspended) return null;
    return {
      id: p.id,
      uid: p.uid,
      email: p.email,
      fullName: p.fullName,
      role: p.role as 'student' | 'donor' | 'admin',
      emailVerified: p.emailVerified,
      avatarUrl: p.avatarUrl,
      isSuspended: p.isSuspended,
    };
  }

  // Check if profile exists by email and link UID
  const byEmail = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  if (byEmail[0]) {
    const [updated] = await db
      .update(profiles)
      .set({
        uid: decoded.uid,
        emailVerified: true,
        avatarUrl: byEmail[0].avatarUrl || decoded.picture || null,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, byEmail[0].id))
      .returning();
    if (updated.isSuspended) return null;
    return {
      id: updated.id,
      uid: updated.uid,
      email: updated.email,
      fullName: updated.fullName,
      role: updated.role as 'student' | 'donor' | 'admin',
      emailVerified: updated.emailVerified,
      avatarUrl: updated.avatarUrl,
      isSuspended: updated.isSuspended,
    };
  }

  return null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }

  try {
    const profile = await resolveBearerToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }
    req.profile = profile;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const profile = await resolveBearerToken(token);
        if (profile) req.profile = profile;
      } catch {
        // Ignore invalid optional auth
      }
    }
  }
  next();
};

export const requireRole = (...allowedRoles: Array<'student' | 'donor' | 'admin'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.profile) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.profile.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
};
