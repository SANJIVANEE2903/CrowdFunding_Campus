import crypto from 'crypto';
import express, { type Router } from 'express';
import rateLimit from 'express-rate-limit';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  adminAuditLogs,
  campaignCategories,
  campaignDocuments,
  campaignMilestones,
  campaignReports,
  campaignUpdates,
  campaigns,
  donationReceipts,
  donations,
  donorProfiles,
  institutions,
  notifications,
  paymentTransactions,
  profiles,
  savedCampaigns,
  studentProfiles,
} from '../db/schema.ts';
import { ensureSeeded } from '../db/seed.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  hashPassword,
  isInitialAdminEmail,
  optionalAuth,
  requireAuth,
  requireRole,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
} from './auth.ts';
import { improveCampaignDescription, recommendCampaignsWithAI } from './gemini.ts';
import { openApiSpec, renderSwaggerHtml } from './openapi.ts';
import {
  createRazorpayTestOrder,
  generateTestCheckoutSignature,
  isRazorpayConfigured,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from './razorpay.ts';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication requests. Please wait a few minutes.' },
});

const paymentLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many payment requests. Please wait before retrying.' },
});

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'campaign'}-${suffix}`;
}

async function logAdminAction(params: {
  adminProfileId: number;
  action: string;
  targetType: string;
  targetId: number;
  details?: Record<string, unknown>;
}) {
  await db.insert(adminAuditLogs).values({
    adminProfileId: params.adminProfileId,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    details: params.details || {},
  });
}

async function notifyProfile(params: {
  profileId: number;
  title: string;
  message: string;
  type?: string;
  linkPath?: string;
}) {
  await db.insert(notifications).values({
    profileId: params.profileId,
    title: params.title,
    message: params.message,
    type: params.type || 'info',
    linkPath: params.linkPath || null,
  });
}

export function createApiRouter(): Router {
  const router = express.Router();

  // Lazy DB seed check on API requests (never during server boot)
  router.use(async (_req, res, next) => {
    try {
      await ensureSeeded();
      next();
    } catch (error) {
      console.error('Database initialization error:', error);
      res.status(503).json({ error: 'Database service temporarily unavailable.' });
    }
  });

  // Health & OpenAPI Docs
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CampusCause',
      paymentMode: isRazorpayConfigured() ? 'razorpay_test_api' : 'razorpay_test_sandbox',
      livePaymentsEnabled: false,
    });
  });

  router.get('/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });

  router.get('/docs', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.send(renderSwaggerHtml());
  });

  // =========================================================
  // 1. AUTHENTICATION & PROFILE SYNC
  // =========================================================

  const registerSchema = z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email().max(180),
    password: z.string().min(8).max(128),
    role: z.enum(['student', 'donor']),
    institutionName: z.string().max(180).optional(),
    course: z.string().max(120).optional(),
    department: z.string().max(120).optional(),
    academicYear: z.string().max(60).optional(),
    studentIdNumber: z.string().max(80).optional(),
    city: z.string().max(80).optional(),
    state: z.string().max(80).optional(),
    donorType: z.enum(['individual', 'alumni', 'organization']).optional(),
    graduationYear: z.string().max(16).optional(),
    almaMater: z.string().max(180).optional(),
  });

  router.post('/auth/register', authLimiter, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
      return;
    }
    const data = parsed.data;
    const email = data.email.trim().toLowerCase();

    try {
      const existing = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
      if (existing[0]) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const assignedRole = isInitialAdminEmail(email) ? 'admin' : data.role;
      const verificationToken = crypto.randomBytes(24).toString('hex');
      const uid = `local_${crypto.randomBytes(12).toString('hex')}`;

      const [created] = await db
        .insert(profiles)
        .values({
          uid,
          email,
          passwordHash: hashPassword(data.password),
          fullName: data.fullName.trim(),
          role: assignedRole,
          emailVerified: isInitialAdminEmail(email),
          verificationToken,
        })
        .returning();

      if (assignedRole === 'student') {
        await db.insert(studentProfiles).values({
          profileId: created.id,
          institutionName: data.institutionName?.trim() || 'University / College',
          course: data.course?.trim() || 'Undergraduate / Graduate',
          department: data.department?.trim() || 'Engineering & Sciences',
          academicYear: data.academicYear?.trim() || 'Current Year',
          studentIdNumber: data.studentIdNumber?.trim() || `STU-${created.id}`,
          city: data.city?.trim() || 'India',
          state: data.state?.trim() || '',
          verificationStatus: 'pending',
        });
      } else if (assignedRole === 'donor') {
        await db.insert(donorProfiles).values({
          profileId: created.id,
          donorType: data.donorType || 'individual',
          graduationYear: data.graduationYear?.trim() || null,
          almaMater: data.almaMater?.trim() || null,
          city: data.city?.trim() || null,
        });
      }

      await notifyProfile({
        profileId: created.id,
        title: 'Welcome to CampusCause',
        message: 'Your account is ready. Please verify your email address to unlock all actions.',
        type: 'welcome',
      });

      const token = signSessionToken({
        profileId: created.id,
        uid: created.uid,
        email: created.email,
        role: created.role,
      });

      res.status(201).json({
        token,
        verificationToken, // Returned so preview users can verify immediately without SMTP
        profile: {
          id: created.id,
          uid: created.uid,
          email: created.email,
          fullName: created.fullName,
          role: created.role,
          emailVerified: created.emailVerified,
          avatarUrl: created.avatarUrl,
        },
      });
    } catch (error) {
      console.error('Registration failed:', error);
      res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });

  router.post('/auth/login', authLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }
    const email = parsed.data.email.trim().toLowerCase();

    try {
      const rows = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
      const user = rows[0];
      if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (user.isSuspended) {
        res.status(403).json({ error: 'This account has been suspended by an administrator.' });
        return;
      }

      const token = signSessionToken({
        profileId: user.id,
        uid: user.uid,
        email: user.email,
        role: user.role,
      });

      res.json({
        token,
        profile: {
          id: user.id,
          uid: user.uid,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          emailVerified: user.emailVerified,
          avatarUrl: user.avatarUrl,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed. Please try again.' });
    }
  });

  router.post('/auth/google', authLimiter, async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Firebase Google ID token required.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    const roleChoice = req.body?.role === 'student' ? 'student' : 'donor';

    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = (decoded.email || '').toLowerCase();
      if (!email) {
        res.status(400).json({ error: 'Google account has no email address.' });
        return;
      }

      const existingRows = await db
        .select()
        .from(profiles)
        .where(or(eq(profiles.uid, decoded.uid), eq(profiles.email, email)))
        .limit(1);

      let user = existingRows[0];
      if (!user) {
        const assignedRole = isInitialAdminEmail(email) ? 'admin' : roleChoice;
        const [inserted] = await db
          .insert(profiles)
          .values({
            uid: decoded.uid,
            email,
            fullName: decoded.name || email.split('@')[0],
            role: assignedRole,
            emailVerified: true,
            avatarUrl: decoded.picture || null,
          })
          .returning();
        user = inserted;

        if (assignedRole === 'student') {
          await db.insert(studentProfiles).values({
            profileId: user.id,
            institutionName: 'Update Institution in Profile',
            course: 'Undergraduate / Graduate',
            department: 'Academic Department',
            academicYear: 'Current Year',
            studentIdNumber: `STU-${user.id}`,
            city: 'India',
            state: '',
            verificationStatus: 'pending',
          });
        } else if (assignedRole === 'donor') {
          await db.insert(donorProfiles).values({
            profileId: user.id,
            donorType: 'individual',
          });
        }
      } else {
        const nextRole = isInitialAdminEmail(email) ? 'admin' : user.role;
        const [updated] = await db
          .update(profiles)
          .set({
            uid: decoded.uid,
            role: nextRole,
            emailVerified: true,
            avatarUrl: user.avatarUrl || decoded.picture || null,
            updatedAt: new Date(),
          })
          .where(eq(profiles.id, user.id))
          .returning();
        user = updated;
      }

      if (user.isSuspended) {
        res.status(403).json({ error: 'This account is suspended.' });
        return;
      }

      res.json({
        profile: {
          id: user.id,
          uid: user.uid,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          emailVerified: user.emailVerified,
          avatarUrl: user.avatarUrl,
        },
      });
    } catch (error) {
      console.error('Google sync error:', error);
      res.status(401).json({ error: 'Could not verify Google sign-in token.' });
    }
  });

  router.post('/auth/verify-email', async (req, res) => {
    const token = String(req.body?.token || '').trim();
    if (!token) {
      res.status(400).json({ error: 'Verification token is required.' });
      return;
    }
    const rows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.verificationToken, token))
      .limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'Invalid or already used verification token.' });
      return;
    }
    await db
      .update(profiles)
      .set({ emailVerified: true, verificationToken: null, updatedAt: new Date() })
      .where(eq(profiles.id, rows[0].id));
    res.json({ message: 'Email address verified successfully.' });
  });

  router.post('/auth/forgot-password', authLimiter, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Email address is required.' });
      return;
    }
    const rows = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
    if (!rows[0]) {
      // Do not leak user existence in production text, return standard confirmation
      res.json({
        message: 'If an account matches that email, a password reset code has been generated.',
      });
      return;
    }
    const resetToken = crypto.randomBytes(16).toString('hex');
    const expires = new Date(Date.now() + 30 * 60 * 1000);
    await db
      .update(profiles)
      .set({ resetToken, resetTokenExpires: expires, updatedAt: new Date() })
      .where(eq(profiles.id, rows[0].id));

    res.json({
      message: 'Password reset token generated. Enter the token below to set a new password.',
      previewResetToken: resetToken,
    });
  });

  router.post('/auth/reset-password', authLimiter, async (req, res) => {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!token || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid reset token and password (min 8 chars) are required.' });
      return;
    }
    const rows = await db.select().from(profiles).where(eq(profiles.resetToken, token)).limit(1);
    const user = rows[0];
    if (!user || !user.resetTokenExpires || user.resetTokenExpires < new Date()) {
      res.status(400).json({ error: 'Reset token is invalid or expired.' });
      return;
    }
    await db
      .update(profiles)
      .set({
        passwordHash: hashPassword(newPassword),
        resetToken: null,
        resetTokenExpires: null,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, user.id));
    res.json({ message: 'Password updated successfully. You may now sign in.' });
  });

  router.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
    const profile = req.profile!;
    const [studentProfile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.profileId, profile.id))
      .limit(1);
    const [donorProfile] = await db
      .select()
      .from(donorProfiles)
      .where(eq(donorProfiles.profileId, profile.id))
      .limit(1);
    const unreadRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.profileId, profile.id), eq(notifications.isRead, false)));

    res.json({
      profile,
      studentProfile: studentProfile || null,
      donorProfile: donorProfile || null,
      unreadNotifications: Number(unreadRows[0]?.count || 0),
    });
  });

  router.patch('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
    const profile = req.profile!;
    const body = req.body as Record<string, unknown>;
    try {
      if (typeof body.fullName === 'string' && body.fullName.trim().length >= 2) {
        await db
          .update(profiles)
          .set({ fullName: body.fullName.trim(), updatedAt: new Date() })
          .where(eq(profiles.id, profile.id));
      }

      if (profile.role === 'student') {
        const existingStudent = await db
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.profileId, profile.id))
          .limit(1);
        if (existingStudent[0]) {
          await db
            .update(studentProfiles)
            .set({
              institutionName:
                typeof body.institutionName === 'string' && body.institutionName.trim()
                  ? body.institutionName.trim()
                  : existingStudent[0].institutionName,
              course:
                typeof body.course === 'string' && body.course.trim()
                  ? body.course.trim()
                  : existingStudent[0].course,
              department:
                typeof body.department === 'string' && body.department.trim()
                  ? body.department.trim()
                  : existingStudent[0].department,
              academicYear:
                typeof body.academicYear === 'string' && body.academicYear.trim()
                  ? body.academicYear.trim()
                  : existingStudent[0].academicYear,
              studentIdNumber:
                typeof body.studentIdNumber === 'string' && body.studentIdNumber.trim()
                  ? body.studentIdNumber.trim()
                  : existingStudent[0].studentIdNumber,
              city:
                typeof body.city === 'string' && body.city.trim()
                  ? body.city.trim()
                  : existingStudent[0].city,
              state:
                typeof body.state === 'string' ? body.state.trim() : existingStudent[0].state,
              bio: typeof body.bio === 'string' ? body.bio.trim() : existingStudent[0].bio,
              updatedAt: new Date(),
            })
            .where(eq(studentProfiles.profileId, profile.id));
        }
      } else if (profile.role === 'donor') {
        const existingDonor = await db
          .select()
          .from(donorProfiles)
          .where(eq(donorProfiles.profileId, profile.id))
          .limit(1);
        if (existingDonor[0]) {
          await db
            .update(donorProfiles)
            .set({
              donorType:
                body.donorType === 'alumni' ||
                body.donorType === 'organization' ||
                body.donorType === 'individual'
                  ? body.donorType
                  : existingDonor[0].donorType,
              graduationYear:
                typeof body.graduationYear === 'string'
                  ? body.graduationYear.trim()
                  : existingDonor[0].graduationYear,
              almaMater:
                typeof body.almaMater === 'string'
                  ? body.almaMater.trim()
                  : existingDonor[0].almaMater,
              city: typeof body.city === 'string' ? body.city.trim() : existingDonor[0].city,
              anonymousDefault:
                typeof body.anonymousDefault === 'boolean'
                  ? body.anonymousDefault
                  : existingDonor[0].anonymousDefault,
              updatedAt: new Date(),
            })
            .where(eq(donorProfiles.profileId, profile.id));
        }
      }

      res.json({ message: 'Profile updated successfully.' });
    } catch (error) {
      console.error('Profile update failed:', error);
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  // =========================================================
  // 2. PUBLIC STATS, CATEGORIES, INSTITUTIONS & DISCOVERY
  // =========================================================

  router.get('/platform-stats', async (_req, res) => {
    try {
      const allCampaigns = await db.select().from(campaigns);
      const visible = allCampaigns.filter((c) => c.status === 'active' || c.status === 'completed');
      const totalRaisedInr = visible.reduce((acc, c) => acc + c.raisedAmountInr, 0);
      const totalSupporters = visible.reduce((acc, c) => acc + c.supporterCount, 0);
      const completedCount = visible.filter((c) => c.status === 'completed').length;
      const studentsSupported = new Set(visible.map((c) => c.studentProfileId)).size;
      const hasDemoData = visible.some((c) => c.isDemoData);

      res.json({
        totalFundsRaisedInr: totalRaisedInr,
        studentsSupported,
        successfulCampaigns: completedCount,
        activeCampaigns: visible.filter((c) => c.status === 'active').length,
        activeSupporters: totalSupporters,
        includesDemonstrationData: hasDemoData,
      });
    } catch (error) {
      console.error('Platform stats failed:', error);
      res.status(500).json({ error: 'Failed to load platform statistics.' });
    }
  });

  router.get('/categories', async (_req, res) => {
    const cats = await db
      .select()
      .from(campaignCategories)
      .orderBy(campaignCategories.displayOrder);
    const activeCounts = await db
      .select({
        categoryId: campaigns.categoryId,
        count: sql<number>`count(*)`,
      })
      .from(campaigns)
      .where(or(eq(campaigns.status, 'active'), eq(campaigns.status, 'completed')))
      .groupBy(campaigns.categoryId);

    const countMap = new Map(activeCounts.map((r) => [r.categoryId, Number(r.count)]));
    res.json({
      categories: cats.map((c) => ({
        ...c,
        campaignCount: countMap.get(c.id) || 0,
      })),
    });
  });

  router.get('/institutions', async (_req, res) => {
    const list = await db.select().from(institutions).orderBy(institutions.name);
    res.json({ institutions: list });
  });

  router.get('/campaigns', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const institutionFilter =
        typeof req.query.institution === 'string' ? req.query.institution.trim().toLowerCase() : '';
      const locationFilter =
        typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';
      const progressFilter = typeof req.query.progress === 'string' ? req.query.progress.trim() : '';
      const verifiedFilter = req.query.verified === 'true';
      const featuredOnly = req.query.featured === 'true';
      const successOnly = req.query.successStory === 'true';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'most_supported';
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(24, Math.max(1, Number(req.query.limit || 9)));

      const rows = await db
        .select({
          campaign: campaigns,
          category: campaignCategories,
          student: studentProfiles,
          studentUser: {
            fullName: profiles.fullName,
            avatarUrl: profiles.avatarUrl,
          },
          institution: institutions,
        })
        .from(campaigns)
        .innerJoin(campaignCategories, eq(campaigns.categoryId, campaignCategories.id))
        .innerJoin(studentProfiles, eq(campaigns.studentProfileId, studentProfiles.id))
        .innerJoin(profiles, eq(studentProfiles.profileId, profiles.id))
        .leftJoin(institutions, eq(campaigns.institutionId, institutions.id))
        .where(or(eq(campaigns.status, 'active'), eq(campaigns.status, 'completed')));

      let filtered = rows.map((r) => ({
        ...r.campaign,
        categoryName: r.category.name,
        categorySlug: r.category.slug,
        studentName: r.studentUser.fullName,
        institutionName: r.institution?.name || r.student.institutionName,
        institutionShortName: r.institution?.shortName || r.student.institutionName,
        course: r.student.course,
        department: r.student.department,
        academicYear: r.student.academicYear,
        studentVerified: r.student.verificationStatus === 'verified',
      }));

      if (q) {
        filtered = filtered.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.shortDescription.toLowerCase().includes(q) ||
            c.studentName.toLowerCase().includes(q) ||
            c.institutionName.toLowerCase().includes(q) ||
            c.categoryName.toLowerCase().includes(q),
        );
      }
      if (categorySlug && categorySlug !== 'all') {
        filtered = filtered.filter((c) => c.categorySlug === categorySlug);
      }
      if (institutionFilter) {
        filtered = filtered.filter((c) =>
          c.institutionName.toLowerCase().includes(institutionFilter),
        );
      }
      if (locationFilter) {
        filtered = filtered.filter((c) => c.location.toLowerCase().includes(locationFilter));
      }
      if (verifiedFilter) {
        filtered = filtered.filter((c) => c.verificationBadge);
      }
      if (featuredOnly) {
        filtered = filtered.filter((c) => c.isFeatured && c.status === 'active');
      }
      if (successOnly) {
        filtered = filtered.filter((c) => c.isSuccessStory || c.status === 'completed');
      }
      if (progressFilter) {
        filtered = filtered.filter((c) => {
          const pct = (c.raisedAmountInr / c.targetAmountInr) * 100;
          if (progressFilter === 'under25') return pct < 25;
          if (progressFilter === '25to75') return pct >= 25 && pct < 75;
          if (progressFilter === 'over75') return pct >= 75 && pct < 100;
          if (progressFilter === 'completed') return pct >= 100 || c.status === 'completed';
          return true;
        });
      }

      if (sort === 'newest') {
        filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } else if (sort === 'ending_soon') {
        filtered.sort(
          (a, b) => new Date(a.deadlineDate).getTime() - new Date(b.deadlineDate).getTime(),
        );
      } else {
        filtered.sort((a, b) => b.supporterCount - a.supporterCount);
      }

      const total = filtered.length;
      const start = (page - 1) * limit;
      const items = filtered.slice(start, start + limit);

      res.json({
        campaigns: items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (error) {
      console.error('List campaigns failed:', error);
      res.status(500).json({ error: 'Unable to fetch campaigns.' });
    }
  });

  router.get('/campaigns/:slugOrId', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const param = String(req.params.slugOrId);
      const isNumeric = /^\d+$/.test(param);

      const rows = await db
        .select({
          campaign: campaigns,
          category: campaignCategories,
          student: studentProfiles,
          studentUser: {
            id: profiles.id,
            fullName: profiles.fullName,
            avatarUrl: profiles.avatarUrl,
          },
          institution: institutions,
        })
        .from(campaigns)
        .innerJoin(campaignCategories, eq(campaigns.categoryId, campaignCategories.id))
        .innerJoin(studentProfiles, eq(campaigns.studentProfileId, studentProfiles.id))
        .innerJoin(profiles, eq(studentProfiles.profileId, profiles.id))
        .leftJoin(institutions, eq(campaigns.institutionId, institutions.id))
        .where(isNumeric ? eq(campaigns.id, Number(param)) : eq(campaigns.slug, param))
        .limit(1);

      const row = rows[0];
      if (!row) {
        res.status(404).json({ error: 'Campaign not found.' });
        return;
      }

      const isOwner = req.profile && req.profile.id === row.studentUser.id;
      const isAdmin = req.profile && req.profile.role === 'admin';
      if (
        row.campaign.status !== 'active' &&
        row.campaign.status !== 'completed' &&
        !isOwner &&
        !isAdmin
      ) {
        res.status(403).json({ error: 'This campaign is not publicly available yet.' });
        return;
      }

      const [milestones, updates, docs, recentDonations, relatedRows] = await Promise.all([
        db
          .select()
          .from(campaignMilestones)
          .where(eq(campaignMilestones.campaignId, row.campaign.id))
          .orderBy(campaignMilestones.displayOrder),
        db
          .select()
          .from(campaignUpdates)
          .where(eq(campaignUpdates.campaignId, row.campaign.id))
          .orderBy(desc(campaignUpdates.createdAt)),
        db
          .select({
            id: campaignDocuments.id,
            docType: campaignDocuments.docType,
            fileName: campaignDocuments.fileName,
            verifiedByAdmin: campaignDocuments.verifiedByAdmin,
            createdAt: campaignDocuments.createdAt,
            fileUrl: campaignDocuments.fileUrl,
          })
          .from(campaignDocuments)
          .where(eq(campaignDocuments.campaignId, row.campaign.id)),
        db
          .select({
            id: donations.id,
            donorDisplayName: donations.donorDisplayName,
            amountInr: donations.amountInr,
            isAnonymous: donations.isAnonymous,
            message: donations.message,
            isDemoData: donations.isDemoData,
            createdAt: donations.createdAt,
          })
          .from(donations)
          .where(and(eq(donations.campaignId, row.campaign.id), eq(donations.status, 'captured')))
          .orderBy(desc(donations.createdAt))
          .limit(20),
        db
          .select({
            campaign: campaigns,
            category: campaignCategories,
            student: studentProfiles,
            studentUser: { fullName: profiles.fullName },
          })
          .from(campaigns)
          .innerJoin(campaignCategories, eq(campaigns.categoryId, campaignCategories.id))
          .innerJoin(studentProfiles, eq(campaigns.studentProfileId, studentProfiles.id))
          .innerJoin(profiles, eq(studentProfiles.profileId, profiles.id))
          .where(
            and(
              eq(campaigns.status, 'active'),
              sql`${campaigns.id} != ${row.campaign.id}`,
            ),
          )
          .limit(3),
      ]);

      let isSaved = false;
      if (req.profile) {
        const saved = await db
          .select()
          .from(savedCampaigns)
          .where(
            and(
              eq(savedCampaigns.profileId, req.profile.id),
              eq(savedCampaigns.campaignId, row.campaign.id),
            ),
          )
          .limit(1);
        isSaved = Boolean(saved[0]);
      }

      res.json({
        campaign: {
          ...row.campaign,
          categoryName: row.category.name,
          categorySlug: row.category.slug,
          studentName: row.studentUser.fullName,
          studentProfileId: row.student.id,
          studentBio: row.student.bio,
          course: row.student.course,
          department: row.student.department,
          academicYear: row.student.academicYear,
          studentVerified: row.student.verificationStatus === 'verified',
          institutionName: row.institution?.name || row.student.institutionName,
          institutionShortName: row.institution?.shortName || row.student.institutionName,
          institutionVerified: row.institution?.verified ?? true,
        },
        milestones,
        updates,
        documents: docs.map((d) => ({
          id: d.id,
          docType: d.docType,
          fileName: d.fileName,
          verifiedByAdmin: d.verifiedByAdmin,
          createdAt: d.createdAt,
          // Never leak raw student ID document URLs publicly; admins/owners see full URL
          fileUrl: isOwner || isAdmin ? d.fileUrl : undefined,
        })),
        supporters: recentDonations.map((d) => ({
          id: d.id,
          donorName: d.isAnonymous ? 'Anonymous Supporter' : d.donorDisplayName,
          amountInr: d.amountInr,
          isAnonymous: d.isAnonymous,
          message: d.message,
          isDemoData: d.isDemoData,
          createdAt: d.createdAt,
        })),
        relatedCampaigns: relatedRows.map((r) => ({
          ...r.campaign,
          categoryName: r.category.name,
          categorySlug: r.category.slug,
          studentName: r.studentUser.fullName,
          institutionName: r.student.institutionName,
        })),
        isSaved,
      });
    } catch (error) {
      console.error('Campaign detail error:', error);
      res.status(500).json({ error: 'Unable to load campaign details.' });
    }
  });

  router.post('/campaigns/:id/report', optionalAuth, async (req: AuthRequest, res) => {
    const campaignId = Number(req.params.id);
    const reason = String(req.body?.reason || '').trim();
    const details = String(req.body?.details || '').trim();
    if (!campaignId || reason.length < 3 || details.length < 10) {
      res.status(400).json({ error: 'Please provide a clear reason and details (min 10 chars).' });
      return;
    }

    await db.insert(campaignReports).values({
      campaignId,
      reporterProfileId: req.profile?.id || null,
      reason,
      details,
      status: 'open',
    });

    res.status(201).json({
      message: 'Report submitted to the CampusCause Trust & Safety team for review.',
    });
  });

  // =========================================================
  // 3. STUDENT DASHBOARD & MULTI-STEP CAMPAIGN WORKFLOW
  // =========================================================

  router.get(
    '/student/overview',
    requireAuth,
    requireRole('student', 'admin'),
    async (req: AuthRequest, res) => {
      const profile = req.profile!;
      try {
        const [sp] = await db
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.profileId, profile.id))
          .limit(1);

        if (!sp) {
          res.json({
            studentProfile: null,
            stats: {
              totalRaisedInr: 0,
              activeCampaigns: 0,
              totalSupporters: 0,
              averageCompletionPct: 0,
            },
            campaigns: [],
            recentDonations: [],
            updates: [],
            fundingChart: [],
          });
          return;
        }

        const myCampaigns = await db
          .select({
            campaign: campaigns,
            category: campaignCategories,
          })
          .from(campaigns)
          .innerJoin(campaignCategories, eq(campaigns.categoryId, campaignCategories.id))
          .where(eq(campaigns.studentProfileId, sp.id))
          .orderBy(desc(campaigns.createdAt));

        const campaignIds = myCampaigns.map((c) => c.campaign.id);
        let myDonations: Array<{
          id: number;
          campaignId: number;
          campaignTitle: string;
          donorName: string;
          amountInr: number;
          message: string | null;
          status: string;
          createdAt: Date;
        }> = [];

        let myUpdates: Array<typeof campaignUpdates.$inferSelect & { campaignTitle: string }> = [];

        if (campaignIds.length > 0) {
          const allDon = await db
            .select({
              donation: donations,
              campaignTitle: campaigns.title,
            })
            .from(donations)
            .innerJoin(campaigns, eq(donations.campaignId, campaigns.id))
            .where(eq(campaigns.studentProfileId, sp.id))
            .orderBy(desc(donations.createdAt))
            .limit(25);

          myDonations = allDon.map((r) => ({
            id: r.donation.id,
            campaignId: r.donation.campaignId,
            campaignTitle: r.campaignTitle,
            donorName: r.donation.isAnonymous
              ? 'Anonymous Supporter'
              : r.donation.donorDisplayName,
            amountInr: r.donation.amountInr,
            message: r.donation.message,
            status: r.donation.status,
            createdAt: r.donation.createdAt,
          }));

          const updRows = await db
            .select({
              update: campaignUpdates,
              campaignTitle: campaigns.title,
            })
            .from(campaignUpdates)
            .innerJoin(campaigns, eq(campaignUpdates.campaignId, campaigns.id))
            .where(eq(campaigns.studentProfileId, sp.id))
            .orderBy(desc(campaignUpdates.createdAt));

          myUpdates = updRows.map((r) => ({
            ...r.update,
            campaignTitle: r.campaignTitle,
          }));
        }

        const totalRaisedInr = myCampaigns.reduce((s, r) => s + r.campaign.raisedAmountInr, 0);
        const totalSupporters = myCampaigns.reduce((s, r) => s + r.campaign.supporterCount, 0);
        const activeCampaigns = myCampaigns.filter((r) => r.campaign.status === 'active').length;
        const avgPct =
          myCampaigns.length > 0
            ? Math.round(
                myCampaigns.reduce(
                  (s, r) =>
                    s +
                    Math.min(100, (r.campaign.raisedAmountInr / r.campaign.targetAmountInr) * 100),
                  0,
                ) / myCampaigns.length,
              )
            : 0;

        // Build chart series from campaigns & donations
        const fundingChart = myCampaigns.map((r) => ({
          name: r.campaign.title.slice(0, 22) + (r.campaign.title.length > 22 ? '…' : ''),
          raised: r.campaign.raisedAmountInr,
          goal: r.campaign.targetAmountInr,
        }));

        res.json({
          studentProfile: sp,
          stats: {
            totalRaisedInr,
            activeCampaigns,
            totalSupporters,
            averageCompletionPct: avgPct,
          },
          campaigns: myCampaigns.map((r) => ({
            ...r.campaign,
            categoryName: r.category.name,
            categorySlug: r.category.slug,
          })),
          recentDonations: myDonations,
          updates: myUpdates,
          fundingChart,
        });
      } catch (error) {
        console.error('Student overview error:', error);
        res.status(500).json({ error: 'Unable to load student dashboard.' });
      }
    },
  );

  const createCampaignSchema = z.object({
    title: z.string().min(8).max(160),
    categoryId: z.number().int().positive(),
    shortDescription: z.string().min(20).max(320),
    detailedStory: z.string().min(50).max(8000),
    reasonForFundraising: z.string().min(10).max(600),
    targetAmountInr: z.number().int().min(1000).max(5000000),
    estimatedCompletionDate: z.string().min(4),
    deadlineDate: z.string().min(4),
    location: z.string().min(2).max(120),
    coverImageUrl: z.string().min(1).max(500).optional(),
    institutionName: z.string().min(2).max(180),
    course: z.string().min(2).max(120),
    department: z.string().min(2).max(120),
    academicYear: z.string().min(1).max(60),
    studentIdNumber: z.string().min(2).max(80),
    submitForVerification: z.boolean().optional(),
    budgetBreakdown: z
      .array(
        z.object({
          item: z.string().min(2),
          amountInr: z.number().int().positive(),
          notes: z.string().optional(),
        }),
      )
      .min(1),
    milestones: z
      .array(
        z.object({
          title: z.string().min(2),
          description: z.string().min(2),
          targetAmountInr: z.number().int().positive(),
        }),
      )
      .optional(),
    documents: z
      .array(
        z.object({
          docType: z.enum([
            'student_id',
            'bonafide_certificate',
            'proposal',
            'photo',
            'progress_evidence',
          ]),
          fileName: z.string().min(1).max(180),
          mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
          fileSize: z.number().int().min(1).max(5 * 1024 * 1024),
          fileUrl: z.string().min(1),
        }),
      )
      .optional(),
  });

  router.post(
    '/campaigns',
    requireAuth,
    requireRole('student', 'admin'),
    async (req: AuthRequest, res) => {
      const parsed = createCampaignSchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message || 'Invalid campaign submission.' });
        return;
      }
      const data = parsed.data;
      const profile = req.profile!;

      try {
        let [sp] = await db
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.profileId, profile.id))
          .limit(1);

        if (!sp) {
          const [createdSp] = await db
            .insert(studentProfiles)
            .values({
              profileId: profile.id,
              institutionName: data.institutionName,
              course: data.course,
              department: data.department,
              academicYear: data.academicYear,
              studentIdNumber: data.studentIdNumber,
              city: data.location,
              state: '',
              verificationStatus: 'pending',
            })
            .returning();
          sp = createdSp;
        } else {
          const [updatedSp] = await db
            .update(studentProfiles)
            .set({
              institutionName: data.institutionName,
              course: data.course,
              department: data.department,
              academicYear: data.academicYear,
              studentIdNumber: data.studentIdNumber,
              updatedAt: new Date(),
            })
            .where(eq(studentProfiles.id, sp.id))
            .returning();
          sp = updatedSp;
        }

        const safeCover =
          data.coverImageUrl && data.coverImageUrl.startsWith('/src/assets/images/')
            ? data.coverImageUrl
            : '/src/assets/images/hero_campus_innovation_1797513382733.jpg';

        const status = data.submitForVerification ? 'pending_verification' : 'draft';

        const [createdCampaign] = await db
          .insert(campaigns)
          .values({
            slug: slugify(data.title),
            studentProfileId: sp.id,
            categoryId: data.categoryId,
            title: data.title.trim(),
            shortDescription: data.shortDescription.trim(),
            detailedStory: data.detailedStory.trim(),
            reasonForFundraising: data.reasonForFundraising.trim(),
            coverImageUrl: safeCover,
            targetAmountInr: data.targetAmountInr,
            status,
            verificationBadge: false,
            location: data.location.trim(),
            estimatedCompletionDate: data.estimatedCompletionDate,
            deadlineDate: data.deadlineDate,
            budgetBreakdown: data.budgetBreakdown,
            isDemoData: false,
          })
          .returning();

        if (data.milestones && data.milestones.length > 0) {
          await db.insert(campaignMilestones).values(
            data.milestones.map((m, idx) => ({
              campaignId: createdCampaign.id,
              title: m.title,
              description: m.description,
              targetAmountInr: m.targetAmountInr,
              status: 'upcoming',
              displayOrder: idx + 1,
            })),
          );
        }

        if (data.documents && data.documents.length > 0) {
          await db.insert(campaignDocuments).values(
            data.documents.map((d) => ({
              campaignId: createdCampaign.id,
              docType: d.docType,
              fileName: d.fileName,
              mimeType: d.mimeType,
              fileSize: d.fileSize,
              fileUrl: d.fileUrl,
              verifiedByAdmin: false,
            })),
          );
        }

        await notifyProfile({
          profileId: profile.id,
          title:
            status === 'pending_verification'
              ? 'Campaign submitted for verification'
              : 'Campaign draft saved',
          message:
            status === 'pending_verification'
              ? `"${createdCampaign.title}" is now in the administrator review queue.`
              : `"${createdCampaign.title}" has been saved as a draft.`,
          linkPath: `/student`,
        });

        res.status(201).json({ campaign: createdCampaign });
      } catch (error) {
        console.error('Create campaign error:', error);
        res.status(500).json({ error: 'Unable to save campaign.' });
      }
    },
  );

  router.post(
    '/campaigns/:id/submit',
    requireAuth,
    requireRole('student', 'admin'),
    async (req: AuthRequest, res) => {
      const id = Number(req.params.id);
      const profile = req.profile!;
      const [sp] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.profileId, profile.id))
        .limit(1);
      const [camp] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
      if (!camp) {
        res.status(404).json({ error: 'Campaign not found.' });
        return;
      }
      if (profile.role !== 'admin' && (!sp || camp.studentProfileId !== sp.id)) {
        res.status(403).json({ error: 'You can only submit your own campaigns.' });
        return;
      }
      if (camp.status !== 'draft' && camp.status !== 'rejected') {
        res.status(400).json({ error: 'Only draft or rejected campaigns can be submitted.' });
        return;
      }
      const [updated] = await db
        .update(campaigns)
        .set({ status: 'pending_verification', rejectionReason: null, updatedAt: new Date() })
        .where(eq(campaigns.id, id))
        .returning();
      res.json({ campaign: updated });
    },
  );

  const updatePostSchema = z.object({
    updateType: z.enum([
      'project_started',
      'equipment_purchased',
      'prototype_completed',
      'competition_attended',
      'research_published',
      'general',
    ]),
    title: z.string().min(4).max(160),
    content: z.string().min(10).max(3000),
    evidenceUrl: z.string().max(500).optional(),
  });

  router.post(
    '/campaigns/:id/updates',
    requireAuth,
    requireRole('student', 'admin'),
    async (req: AuthRequest, res) => {
      const campaignId = Number(req.params.id);
      const parsed = updatePostSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update.' });
        return;
      }
      const profile = req.profile!;
      const [sp] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.profileId, profile.id))
        .limit(1);
      const [camp] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
      if (!camp) {
        res.status(404).json({ error: 'Campaign not found.' });
        return;
      }
      if (profile.role !== 'admin' && (!sp || camp.studentProfileId !== sp.id)) {
        res.status(403).json({ error: 'You can only post updates to your own campaigns.' });
        return;
      }

      const [created] = await db
        .insert(campaignUpdates)
        .values({
          campaignId,
          authorProfileId: profile.id,
          updateType: parsed.data.updateType,
          title: parsed.data.title.trim(),
          content: parsed.data.content.trim(),
          evidenceUrl: parsed.data.evidenceUrl || null,
        })
        .returning();

      // Notify all captured donors of this campaign
      const donorRows = await db
        .select({ donorProfileId: donations.donorProfileId })
        .from(donations)
        .where(and(eq(donations.campaignId, campaignId), eq(donations.status, 'captured')));

      const uniqueDonorIds = Array.from(
        new Set(donorRows.map((d) => d.donorProfileId).filter((id): id is number => Boolean(id))),
      );

      for (const donorId of uniqueDonorIds) {
        await notifyProfile({
          profileId: donorId,
          title: `Progress update on ${camp.title}`,
          message: parsed.data.title.trim(),
          type: 'campaign_update',
          linkPath: `/campaigns/${camp.slug}`,
        });
      }

      res.status(201).json({ update: created });
    },
  );

  router.post('/uploads/validate', requireAuth, async (req, res) => {
    const schema = z.object({
      fileName: z.string().min(1).max(180),
      mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
      fileSize: z.number().int().min(1).max(5 * 1024 * 1024),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Only PDF, JPEG, PNG, or WebP files under 5 MB are accepted.',
      });
      return;
    }
    const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const docRef = `verified-upload://${crypto.randomBytes(8).toString('hex')}/${safeName}`;
    res.json({
      fileName: safeName,
      mimeType: parsed.data.mimeType,
      fileSize: parsed.data.fileSize,
      fileUrl: docRef,
    });
  });

  // =========================================================
  // 4. DONOR DASHBOARD & SAVED CAMPAIGNS
  // =========================================================

  router.get('/donor/overview', requireAuth, async (req: AuthRequest, res) => {
    const profile = req.profile!;
    try {
      const myDonations = await db
        .select({
          donation: donations,
          campaignTitle: campaigns.title,
          campaignSlug: campaigns.slug,
          studentName: profiles.fullName,
          institutionName: studentProfiles.institutionName,
          receipt: donationReceipts,
          transaction: paymentTransactions,
        })
        .from(donations)
        .innerJoin(campaigns, eq(donations.campaignId, campaigns.id))
        .innerJoin(studentProfiles, eq(campaigns.studentProfileId, studentProfiles.id))
        .innerJoin(profiles, eq(studentProfiles.profileId, profiles.id))
        .leftJoin(donationReceipts, eq(donationReceipts.donationId, donations.id))
        .leftJoin(paymentTransactions, eq(paymentTransactions.donationId, donations.id))
        .where(eq(donations.donorProfileId, profile.id))
        .orderBy(desc(donations.createdAt));

      const savedRows = await db
        .select({
          saved: savedCampaigns,
          campaign: campaigns,
          category: campaignCategories,
          student: studentProfiles,
          studentUser: { fullName: profiles.fullName },
        })
        .from(savedCampaigns)
        .innerJoin(campaigns, eq(savedCampaigns.campaignId, campaigns.id))
        .innerJoin(campaignCategories, eq(campaigns.categoryId, campaignCategories.id))
        .innerJoin(studentProfiles, eq(campaigns.studentProfileId, studentProfiles.id))
        .innerJoin(profiles, eq(studentProfiles.profileId, profiles.id))
        .where(eq(savedCampaigns.profileId, profile.id))
        .orderBy(desc(savedCampaigns.createdAt));

      const supportedCampaignIds = Array.from(
        new Set(myDonations.filter((d) => d.donation.status === 'captured').map((d) => d.donation.campaignId)),
      );

      let updatesFromSupported: Array<typeof campaignUpdates.$inferSelect & { campaignTitle: string; campaignSlug: string }> = [];
      if (supportedCampaignIds.length > 0) {
        const upd = await db
          .select({
            update: campaignUpdates,
            campaignTitle: campaigns.title,
            campaignSlug: campaigns.slug,
          })
          .from(campaignUpdates)
          .innerJoin(campaigns, eq(campaignUpdates.campaignId, campaigns.id))
          .orderBy(desc(campaignUpdates.createdAt))
          .limit(30);
        updatesFromSupported = upd
          .filter((u) => supportedCampaignIds.includes(u.update.campaignId))
          .map((u) => ({
            ...u.update,
            campaignTitle: u.campaignTitle,
            campaignSlug: u.campaignSlug,
          }));
      }

      const capturedDonations = myDonations.filter((d) => d.donation.status === 'captured');
      const totalContributedInr = capturedDonations.reduce(
        (sum, d) => sum + d.donation.amountInr,
        0,
      );

      res.json({
        stats: {
          totalContributedInr,
          campaignsSupportedCount: supportedCampaignIds.length,
          savedCount: savedRows.length,
          receiptsCount: capturedDonations.filter((d) => d.receipt).length,
        },
        donations: myDonations.map((d) => ({
          id: d.donation.id,
          campaignId: d.donation.campaignId,
          campaignTitle: d.campaignTitle,
          campaignSlug: d.campaignSlug,
          studentName: d.studentName,
          institutionName: d.institutionName,
          amountInr: d.donation.amountInr,
          isAnonymous: d.donation.isAnonymous,
          message: d.donation.message,
          status: d.donation.status,
          createdAt: d.donation.createdAt,
          receipt: d.receipt || null,
          paymentId: d.transaction?.razorpayPaymentId || null,
        })),
        savedCampaigns: savedRows.map((r) => ({
          ...r.campaign,
          categoryName: r.category.name,
          categorySlug: r.category.slug,
          studentName: r.studentUser.fullName,
          institutionName: r.student.institutionName,
        })),
        updates: updatesFromSupported,
      });
    } catch (error) {
      console.error('Donor overview error:', error);
      res.status(500).json({ error: 'Unable to load donor dashboard.' });
    }
  });

  router.post('/donor/saved/:campaignId', requireAuth, async (req: AuthRequest, res) => {
    const campaignId = Number(req.params.campaignId);
    const profileId = req.profile!.id;
    await db
      .insert(savedCampaigns)
      .values({ profileId, campaignId })
      .onConflictDoNothing();
    res.json({ saved: true });
  });

  router.delete('/donor/saved/:campaignId', requireAuth, async (req: AuthRequest, res) => {
    const campaignId = Number(req.params.campaignId);
    const profileId = req.profile!.id;
    await db
      .delete(savedCampaigns)
      .where(
        and(eq(savedCampaigns.profileId, profileId), eq(savedCampaigns.campaignId, campaignId)),
      );
    res.json({ saved: false });
  });

  router.get('/receipts/:receiptNumber', async (req, res) => {
    const receiptNumber = String(req.params.receiptNumber);
    const rows = await db
      .select()
      .from(donationReceipts)
      .where(eq(donationReceipts.receiptNumber, receiptNumber))
      .limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }
    res.json({ receipt: rows[0] });
  });

  // =========================================================
  // 5. RAZORPAY TEST MODE PAYMENTS & DONATION FLOW
  // =========================================================

  const createOrderSchema = z.object({
    campaignId: z.number().int().positive(),
    amountInr: z.number().int().min(100).max(500000),
    donorName: z.string().min(2).max(120),
    donorEmail: z.string().email().max(180),
    isAnonymous: z.boolean().default(false),
    message: z.string().max(400).optional(),
    idempotencyKey: z.string().min(8).max(100).optional(),
  });

  router.post('/payments/create-order', paymentLimiter, optionalAuth, async (req: AuthRequest, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid donation input.' });
      return;
    }
    const data = parsed.data;
    const idempotencyKey = data.idempotencyKey || `idem_${crypto.randomBytes(12).toString('hex')}`;

    try {
      // Duplicate payment protection via idempotencyKey
      const existingTx = await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.idempotencyKey, idempotencyKey))
        .limit(1);

      if (existingTx[0]) {
        res.json({
          orderId: existingTx[0].razorpayOrderId,
          amountPaise: existingTx[0].amountPaise,
          currency: existingTx[0].currency,
          donationId: existingTx[0].donationId,
          keyId: process.env['RAZORPAY_KEY_ID'] || 'rzp_test_campus_sandbox',
          mode: isRazorpayConfigured() ? 'razorpay_test_live_api' : 'razorpay_test_sandbox',
          duplicatePrevented: true,
        });
        return;
      }

      const [camp] = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, data.campaignId))
        .limit(1);

      if (!camp || camp.status !== 'active') {
        res.status(400).json({ error: 'Only verified active campaigns can accept donations.' });
        return;
      }

      const [donation] = await db
        .insert(donations)
        .values({
          campaignId: camp.id,
          donorProfileId: req.profile?.id || null,
          donorDisplayName: data.isAnonymous ? 'Anonymous Supporter' : data.donorName.trim(),
          donorEmail: data.donorEmail.trim().toLowerCase(),
          amountInr: data.amountInr,
          isAnonymous: data.isAnonymous,
          message: data.message?.trim() || null,
          status: 'created',
          isDemoData: false,
        })
        .returning();

      const order = await createRazorpayTestOrder({
        amountInr: data.amountInr,
        receipt: `cc_don_${donation.id}`,
        campaignId: camp.id,
      });

      await db.insert(paymentTransactions).values({
        donationId: donation.id,
        provider: 'razorpay_test',
        razorpayOrderId: order.orderId,
        idempotencyKey,
        amountPaise: order.amountPaise,
        currency: order.currency,
        status: 'created',
      });

      res.status(201).json({
        donationId: donation.id,
        orderId: order.orderId,
        amountPaise: order.amountPaise,
        currency: order.currency,
        keyId: order.keyId,
        mode: order.mode,
        campaignTitle: camp.title,
      });
    } catch (error) {
      console.error('Create payment order failed:', error);
      res.status(500).json({ error: 'Unable to initialize payment order.' });
    }
  });

  // Sandbox signing endpoint (only active when live Razorpay keys are unset — mimics Razorpay Test Checkout returning paymentId + signature)
  router.post('/payments/sandbox-authorize', paymentLimiter, async (req, res) => {
    const orderId = String(req.body?.orderId || '').trim();
    if (!orderId) {
      res.status(400).json({ error: 'Order ID is required.' });
      return;
    }
    const [tx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.razorpayOrderId, orderId))
      .limit(1);

    if (!tx) {
      res.status(404).json({ error: 'Payment order not found.' });
      return;
    }
    if (tx.status === 'captured') {
      res.status(409).json({ error: 'This payment order has already been captured.' });
      return;
    }

    const paymentId = `pay_test_${crypto.randomBytes(8).toString('hex')}`;
    const signature = generateTestCheckoutSignature(orderId, paymentId);
    res.json({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    });
  });

  router.post('/payments/verify', paymentLimiter, async (req, res) => {
    const schema = z.object({
      razorpay_order_id: z.string().min(4),
      razorpay_payment_id: z.string().min(4),
      razorpay_signature: z.string().min(8),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Incomplete payment verification payload.' });
      return;
    }
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

    try {
      const [tx] = await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.razorpayOrderId, razorpay_order_id))
        .limit(1);

      if (!tx) {
        res.status(404).json({ error: 'Payment transaction record not found.' });
        return;
      }

      // Duplicate verification guard
      if (tx.status === 'captured' && tx.razorpaySignatureVerified) {
        const [existingReceipt] = await db
          .select()
          .from(donationReceipts)
          .where(eq(donationReceipts.donationId, tx.donationId))
          .limit(1);
        res.json({
          verified: true,
          duplicate: true,
          receipt: existingReceipt || null,
        });
        return;
      }

      const valid = verifyRazorpaySignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      });

      if (!valid) {
        await db
          .update(paymentTransactions)
          .set({
            status: 'failed',
            failureReason: 'Invalid HMAC payment signature',
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.id, tx.id));
        await db
          .update(donations)
          .set({ status: 'failed', updatedAt: new Date() })
          .where(eq(donations.id, tx.donationId));
        res.status(400).json({ error: 'Payment signature verification failed.' });
        return;
      }

      const [donation] = await db
        .select()
        .from(donations)
        .where(eq(donations.id, tx.donationId))
        .limit(1);
      if (!donation) {
        res.status(404).json({ error: 'Donation record missing.' });
        return;
      }

      const [camp] = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, donation.campaignId))
        .limit(1);
      if (!camp) {
        res.status(404).json({ error: 'Campaign missing.' });
        return;
      }

      // Atomic DB transaction for capture + campaign totals + receipt
      const receipt = await db.transaction(async (trx) => {
        await trx
          .update(paymentTransactions)
          .set({
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignatureVerified: true,
            status: 'captured',
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.id, tx.id));

        await trx
          .update(donations)
          .set({ status: 'captured', updatedAt: new Date() })
          .where(eq(donations.id, donation.id));

        const nextRaised = camp.raisedAmountInr + donation.amountInr;
        const nextStatus =
          nextRaised >= camp.targetAmountInr && camp.status === 'active'
            ? 'completed'
            : camp.status;

        await trx
          .update(campaigns)
          .set({
            raisedAmountInr: sql`${campaigns.raisedAmountInr} + ${donation.amountInr}`,
            processedAmountInr: sql`${campaigns.processedAmountInr} + ${donation.amountInr}`,
            supporterCount: sql`${campaigns.supporterCount} + 1`,
            status: nextStatus,
            updatedAt: new Date(),
          })
          .where(eq(campaigns.id, camp.id));

        const receiptNum = `CC-${new Date().getFullYear()}-${String(donation.id).padStart(6, '0')}`;
        const verificationHash = crypto
          .createHash('sha256')
          .update(`${razorpay_order_id}|${razorpay_payment_id}|${donation.amountInr}`)
          .digest('hex')
          .slice(0, 16);

        const [createdReceipt] = await trx
          .insert(donationReceipts)
          .values({
            donationId: donation.id,
            receiptNumber: receiptNum,
            donorName: donation.isAnonymous ? 'Anonymous Supporter' : donation.donorDisplayName,
            campaignTitle: camp.title,
            amountInr: donation.amountInr,
            verificationHash,
          })
          .returning();

        return createdReceipt;
      });

      // Notify student owner
      const [student] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.id, camp.studentProfileId))
        .limit(1);
      if (student) {
        await notifyProfile({
          profileId: student.profileId,
          title: `New ₹${donation.amountInr.toLocaleString('en-IN')} contribution`,
          message: `${donation.isAnonymous ? 'An anonymous supporter' : donation.donorDisplayName} supported "${camp.title}".`,
          type: 'donation',
          linkPath: '/student',
        });
      }

      if (donation.donorProfileId) {
        await notifyProfile({
          profileId: donation.donorProfileId,
          title: 'Donation receipt issued',
          message: `Receipt ${receipt.receiptNumber} for ₹${donation.amountInr.toLocaleString('en-IN')} is ready in your dashboard.`,
          type: 'receipt',
          linkPath: '/donor',
        });
      }

      res.json({ verified: true, receipt });
    } catch (error) {
      console.error('Verify payment error:', error);
      res.status(500).json({ error: 'Payment verification failed due to a server error.' });
    }
  });

  router.post('/payments/fail', paymentLimiter, async (req, res) => {
    const orderId = String(req.body?.orderId || '').trim();
    const reason = String(req.body?.reason || 'Cancelled or declined by user in test mode').slice(
      0,
      200,
    );
    if (!orderId) {
      res.status(400).json({ error: 'Order ID is required.' });
      return;
    }
    const [tx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.razorpayOrderId, orderId))
      .limit(1);

    if (tx && tx.status !== 'captured') {
      await db
        .update(paymentTransactions)
        .set({ status: 'failed', failureReason: reason, updatedAt: new Date() })
        .where(eq(paymentTransactions.id, tx.id));
      await db
        .update(donations)
        .set({ status: 'failed', updatedAt: new Date() })
        .where(eq(donations.id, tx.donationId));
    }
    res.json({ recorded: true, status: 'failed', reason });
  });

  router.post('/payments/webhook', async (req, res) => {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = JSON.stringify(req.body || {});
    if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature)) {
      res.status(400).json({ error: 'Invalid webhook signature.' });
      return;
    }
    const orderId = req.body?.payload?.payment?.entity?.order_id;
    if (typeof orderId === 'string') {
      await db
        .update(paymentTransactions)
        .set({ rawWebhookVerified: true, updatedAt: new Date() })
        .where(eq(paymentTransactions.razorpayOrderId, orderId));
    }
    res.json({ status: 'acknowledged' });
  });

  // =========================================================
  // 6. NOTIFICATIONS
  // =========================================================

  router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
    const list = await db
      .select()
      .from(notifications)
      .where(eq(notifications.profileId, req.profile!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    res.json({ notifications: list });
  });

  router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.profileId, req.profile!.id)));
    res.json({ read: true });
  });

  router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.profileId, req.profile!.id));
    res.json({ readAll: true });
  });

  // =========================================================
  // 7. ADMINISTRATOR DASHBOARD & GOVERNANCE
  // =========================================================

  router.get(
    '/admin/overview',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthRequest, res) => {
      try {
        const [
          allCampaigns,
          allStudents,
          allDonors,
          allDonations,
          allTx,
          allReports,
          allCategories,
          allLogs,
        ] = await Promise.all([
          db
            .select({
              campaign: campaigns,
              categoryName: campaignCategories.name,
              studentName: profiles.fullName,
              studentEmail: profiles.email,
              institutionName: studentProfiles.institutionName,
              studentIdNumber: studentProfiles.studentIdNumber,
              studentVerificationStatus: studentProfiles.verificationStatus,
            })
            .from(campaigns)
            .innerJoin(campaignCategories, eq(campaigns.categoryId, campaignCategories.id))
            .innerJoin(studentProfiles, eq(campaigns.studentProfileId, studentProfiles.id))
            .innerJoin(profiles, eq(studentProfiles.profileId, profiles.id))
            .orderBy(desc(campaigns.createdAt)),
          db
            .select({
              student: studentProfiles,
              profile: {
                id: profiles.id,
                fullName: profiles.fullName,
                email: profiles.email,
                isSuspended: profiles.isSuspended,
                emailVerified: profiles.emailVerified,
                createdAt: profiles.createdAt,
              },
            })
            .from(studentProfiles)
            .innerJoin(profiles, eq(studentProfiles.profileId, profiles.id))
            .orderBy(desc(studentProfiles.createdAt)),
          db
            .select({
              donor: donorProfiles,
              profile: {
                id: profiles.id,
                fullName: profiles.fullName,
                email: profiles.email,
                isSuspended: profiles.isSuspended,
                emailVerified: profiles.emailVerified,
                createdAt: profiles.createdAt,
              },
            })
            .from(donorProfiles)
            .innerJoin(profiles, eq(donorProfiles.profileId, profiles.id))
            .orderBy(desc(donorProfiles.createdAt)),
          db
            .select({
              donation: donations,
              campaignTitle: campaigns.title,
            })
            .from(donations)
            .innerJoin(campaigns, eq(donations.campaignId, campaigns.id))
            .orderBy(desc(donations.createdAt))
            .limit(60),
          db
            .select()
            .from(paymentTransactions)
            .orderBy(desc(paymentTransactions.createdAt))
            .limit(60),
          db
            .select({
              report: campaignReports,
              campaignTitle: campaigns.title,
            })
            .from(campaignReports)
            .innerJoin(campaigns, eq(campaignReports.campaignId, campaigns.id))
            .orderBy(desc(campaignReports.createdAt)),
          db.select().from(campaignCategories).orderBy(campaignCategories.displayOrder),
          db
            .select({
              log: adminAuditLogs,
              adminName: profiles.fullName,
            })
            .from(adminAuditLogs)
            .innerJoin(profiles, eq(adminAuditLogs.adminProfileId, profiles.id))
            .orderBy(desc(adminAuditLogs.createdAt))
            .limit(50),
        ]);

        const docs = await db.select().from(campaignDocuments);
        const docsByCampaign = new Map<number, typeof docs>();
        for (const d of docs) {
          const arr = docsByCampaign.get(d.campaignId) || [];
          arr.push(d);
          docsByCampaign.set(d.campaignId, arr);
        }

        const totalVolumeInr = allCampaigns.reduce(
          (sum, c) => sum + c.campaign.raisedAmountInr,
          0,
        );
        const pendingVerificationCount = allCampaigns.filter(
          (c) => c.campaign.status === 'pending_verification',
        ).length;
        const openReportsCount = allReports.filter((r) => r.report.status === 'open').length;

        res.json({
          stats: {
            totalVolumeInr,
            totalCampaigns: allCampaigns.length,
            pendingVerificationCount,
            openReportsCount,
            studentsCount: allStudents.length,
            donorsCount: allDonors.length,
          },
          campaigns: allCampaigns.map((r) => ({
            ...r.campaign,
            categoryName: r.categoryName,
            studentName: r.studentName,
            studentEmail: r.studentEmail,
            institutionName: r.institutionName,
            studentIdNumber: r.studentIdNumber,
            studentVerificationStatus: r.studentVerificationStatus,
            documents: docsByCampaign.get(r.campaign.id) || [],
          })),
          students: allStudents.map((s) => ({ ...s.student, ...s.profile, studentId: s.student.id })),
          donors: allDonors.map((d) => ({ ...d.donor, ...d.profile })),
          donations: allDonations.map((d) => ({ ...d.donation, campaignTitle: d.campaignTitle })),
          transactions: allTx,
          reports: allReports.map((r) => ({ ...r.report, campaignTitle: r.campaignTitle })),
          categories: allCategories,
          auditLogs: allLogs.map((l) => ({ ...l.log, adminName: l.adminName })),
        });
      } catch (error) {
        console.error('Admin overview failed:', error);
        res.status(500).json({ error: 'Unable to load administrator dashboard.' });
      }
    },
  );

  router.post(
    '/admin/campaigns/:id/verify',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      const id = Number(req.params.id);
      const decision = String(req.body?.decision || '');
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

      const [camp] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
      if (!camp) {
        res.status(404).json({ error: 'Campaign not found.' });
        return;
      }

      if (!['approve', 'reject', 'suspend', 'activate'].includes(decision)) {
        res.status(400).json({ error: 'Invalid verification decision.' });
        return;
      }
      if ((decision === 'reject' || decision === 'suspend') && reason.length < 5) {
        res.status(400).json({ error: 'Please provide a clear reason (min 5 chars).' });
        return;
      }

      let nextStatus = camp.status;
      let badge = camp.verificationBadge;
      if (decision === 'approve' || decision === 'activate') {
        nextStatus = 'active';
        badge = true;
      } else if (decision === 'reject') {
        nextStatus = 'rejected';
        badge = false;
      } else if (decision === 'suspend') {
        nextStatus = 'suspended';
        badge = false;
      }

      const [updated] = await db
        .update(campaigns)
        .set({
          status: nextStatus,
          verificationBadge: badge,
          rejectionReason: decision === 'reject' || decision === 'suspend' ? reason : null,
          updatedAt: new Date(),
        })
        .where(eq(campaigns.id, id))
        .returning();

      if (decision === 'approve') {
        await db
          .update(studentProfiles)
          .set({ verificationStatus: 'verified', updatedAt: new Date() })
          .where(eq(studentProfiles.id, camp.studentProfileId));
        await db
          .update(campaignDocuments)
          .set({ verifiedByAdmin: true, updatedAt: new Date() })
          .where(eq(campaignDocuments.campaignId, camp.id));
      }

      const [sp] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.id, camp.studentProfileId))
        .limit(1);
      if (sp) {
        await notifyProfile({
          profileId: sp.profileId,
          title: `Campaign ${nextStatus.replace('_', ' ')}`,
          message:
            decision === 'approve'
              ? `"${camp.title}" is now verified and live for supporters.`
              : `Update on "${camp.title}": ${reason || nextStatus}`,
          type: 'verification',
          linkPath: '/student',
        });
      }

      await logAdminAction({
        adminProfileId: req.profile!.id,
        action: `campaign_${decision}`,
        targetType: 'campaign',
        targetId: camp.id,
        details: { reason: reason || null, nextStatus },
      });

      res.json({ campaign: updated });
    },
  );

  router.post(
    '/admin/campaigns/:id/disburse',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      const id = Number(req.params.id);
      const amountInr = Number(req.body?.amountInr || 0);
      const [camp] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
      if (!camp) {
        res.status(404).json({ error: 'Campaign not found.' });
        return;
      }
      const maxDisbursable = camp.processedAmountInr - camp.disbursedAmountInr;
      if (!Number.isInteger(amountInr) || amountInr <= 0 || amountInr > maxDisbursable) {
        res.status(400).json({
          error: `Disbursement amount must be between ₹1 and ₹${maxDisbursable}.`,
        });
        return;
      }

      const [updated] = await db
        .update(campaigns)
        .set({
          disbursedAmountInr: camp.disbursedAmountInr + amountInr,
          updatedAt: new Date(),
        })
        .where(eq(campaigns.id, id))
        .returning();

      await logAdminAction({
        adminProfileId: req.profile!.id,
        action: 'record_provider_disbursement',
        targetType: 'campaign',
        targetId: camp.id,
        details: { amountInr },
      });

      res.json({ campaign: updated });
    },
  );

  router.patch(
    '/admin/reports/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      const id = Number(req.params.id);
      const status = String(req.body?.status || '');
      const adminNotes = typeof req.body?.adminNotes === 'string' ? req.body.adminNotes.trim() : '';
      if (!['investigating', 'resolved', 'dismissed'].includes(status)) {
        res.status(400).json({ error: 'Invalid report status.' });
        return;
      }
      const [updated] = await db
        .update(campaignReports)
        .set({ status, adminNotes: adminNotes || null, updatedAt: new Date() })
        .where(eq(campaignReports.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }

      await logAdminAction({
        adminProfileId: req.profile!.id,
        action: `report_${status}`,
        targetType: 'campaign_report',
        targetId: id,
        details: { adminNotes },
      });

      res.json({ report: updated });
    },
  );

  router.patch(
    '/admin/users/:profileId/suspend',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      const profileId = Number(req.params.profileId);
      const isSuspended = Boolean(req.body?.isSuspended);
      if (profileId === req.profile!.id) {
        res.status(400).json({ error: 'Administrators cannot suspend their own account.' });
        return;
      }
      const [updated] = await db
        .update(profiles)
        .set({ isSuspended, updatedAt: new Date() })
        .where(eq(profiles.id, profileId))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      await logAdminAction({
        adminProfileId: req.profile!.id,
        action: isSuspended ? 'user_suspended' : 'user_reactivated',
        targetType: 'profile',
        targetId: profileId,
      });
      res.json({ profile: { id: updated.id, isSuspended: updated.isSuspended } });
    },
  );

  router.post(
    '/admin/categories',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      const name = String(req.body?.name || '').trim();
      const description = String(req.body?.description || '').trim();
      if (name.length < 2 || description.length < 5) {
        res.status(400).json({ error: 'Category name and description are required.' });
        return;
      }
      const [created] = await db
        .insert(campaignCategories)
        .values({
          name,
          slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description,
          displayOrder: 99,
        })
        .returning();
      await logAdminAction({
        adminProfileId: req.profile!.id,
        action: 'category_created',
        targetType: 'category',
        targetId: created.id,
        details: { name },
      });
      res.status(201).json({ category: created });
    },
  );

  router.get(
    '/admin/reports/export',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthRequest, res) => {
      const rows = await db
        .select({
          donation: donations,
          campaignTitle: campaigns.title,
          tx: paymentTransactions,
        })
        .from(donations)
        .innerJoin(campaigns, eq(donations.campaignId, campaigns.id))
        .leftJoin(paymentTransactions, eq(paymentTransactions.donationId, donations.id))
        .orderBy(desc(donations.createdAt));

      const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const header = [
        'Donation ID',
        'Campaign',
        'Donor',
        'Amount (INR)',
        'Status',
        'Order ID',
        'Payment ID',
        'Demo Data',
        'Created At',
      ].join(',');

      const body = rows
        .map((r) =>
          [
            r.donation.id,
            escapeCsv(r.campaignTitle),
            escapeCsv(r.donation.isAnonymous ? 'Anonymous' : r.donation.donorDisplayName),
            r.donation.amountInr,
            r.donation.status,
            escapeCsv(r.tx?.razorpayOrderId || ''),
            escapeCsv(r.tx?.razorpayPaymentId || ''),
            r.donation.isDemoData ? 'Yes' : 'No',
            r.donation.createdAt.toISOString(),
          ].join(','),
        )
        .join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="campuscause-ledger.csv"');
      res.send(`${header}\n${body}`);
    },
  );

  // =========================================================
  // 8. AI-ASSISTED FEATURES (GEMINI INTERACTIONS API)
  // =========================================================

  router.post('/ai/improve-description', requireAuth, async (req, res) => {
    const schema = z.object({
      title: z.string().min(4),
      category: z.string().min(2),
      shortDescription: z.string().min(5),
      detailedStory: z.string().min(10),
      reasonForFundraising: z.string().min(5),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please fill in your title, summary, and story first.' });
      return;
    }

    try {
      const result = await improveCampaignDescription(parsed.data);
      res.json(result);
    } catch (error) {
      console.error('AI description helper error:', error);
      res.status(502).json({
        error:
          error instanceof Error
            ? error.message
            : 'Unable to reach AI writing assistant right now.',
      });
    }
  });

  router.post('/ai/recommendations', async (req, res) => {
    const interestQuery = String(req.body?.interest || '').trim();
    if (interestQuery.length < 3) {
      res.status(400).json({ error: 'Please enter a topic or cause you care about.' });
      return;
    }

    try {
      const active = await db
        .select({
          id: campaigns.id,
          title: campaigns.title,
          slug: campaigns.slug,
          shortDescription: campaigns.shortDescription,
          raisedAmountInr: campaigns.raisedAmountInr,
          targetAmountInr: campaigns.targetAmountInr,
          coverImageUrl: campaigns.coverImageUrl,
          categoryName: campaignCategories.name,
          institutionName: studentProfiles.institutionName,
        })
        .from(campaigns)
        .innerJoin(campaignCategories, eq(campaigns.categoryId, campaignCategories.id))
        .innerJoin(studentProfiles, eq(campaigns.studentProfileId, studentProfiles.id))
        .where(eq(campaigns.status, 'active'));

      const recs = await recommendCampaignsWithAI({
        interestQuery,
        campaigns: active,
      });

      const byId = new Map(active.map((c) => [c.id, c]));
      const hydrated = recs
        .map((r) => {
          const camp = byId.get(r.campaignId);
          return camp ? { ...camp, reason: r.reason } : null;
        })
        .filter(Boolean);

      res.json({ recommendations: hydrated });
    } catch (error) {
      console.error('AI recommendation error:', error);
      res.status(502).json({
        error:
          error instanceof Error
            ? error.message
            : 'Unable to generate AI recommendations right now.',
      });
    }
  });

  return router;
}
