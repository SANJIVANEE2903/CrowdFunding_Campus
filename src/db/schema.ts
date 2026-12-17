import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface BudgetLineItem {
  item: string;
  amountInr: number;
  notes?: string;
}

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    fullName: text('full_name').notNull(),
    role: text('role').notNull().default('donor'), // 'student' | 'donor' | 'admin'
    emailVerified: boolean('email_verified').notNull().default(false),
    verificationToken: text('verification_token'),
    resetToken: text('reset_token'),
    resetTokenExpires: timestamp('reset_token_expires'),
    avatarUrl: text('avatar_url'),
    isSuspended: boolean('is_suspended').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_profiles_role').on(table.role),
    index('idx_profiles_email').on(table.email),
  ],
);

export const institutions = pgTable(
  'institutions',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull().unique(),
    shortName: text('short_name').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    country: text('country').notNull().default('India'),
    website: text('website'),
    verified: boolean('verified').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_institutions_city').on(table.city)],
);

export const studentProfiles = pgTable(
  'student_profiles',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .notNull()
      .unique()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    institutionId: integer('institution_id').references(() => institutions.id),
    institutionName: text('institution_name').notNull(),
    course: text('course').notNull(),
    department: text('department').notNull(),
    academicYear: text('academic_year').notNull(),
    studentIdNumber: text('student_id_number').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    bio: text('bio').notNull().default(''),
    verificationStatus: text('verification_status').notNull().default('pending'), // 'unverified' | 'pending' | 'verified' | 'rejected'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_student_profiles_status').on(table.verificationStatus)],
);

export const donorProfiles = pgTable('donor_profiles', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id')
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  donorType: text('donor_type').notNull().default('individual'), // 'individual' | 'alumni' | 'organization'
  graduationYear: text('graduation_year'),
  almaMater: text('alma_mater'),
  city: text('city'),
  anonymousDefault: boolean('anonymous_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const campaignCategories = pgTable('campaign_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull().unique(),
  description: text('description').notNull(),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const campaigns = pgTable(
  'campaigns',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    studentProfileId: integer('student_profile_id')
      .notNull()
      .references(() => studentProfiles.id, { onDelete: 'cascade' }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => campaignCategories.id),
    institutionId: integer('institution_id').references(() => institutions.id),
    title: text('title').notNull(),
    shortDescription: text('short_description').notNull(),
    detailedStory: text('detailed_story').notNull(),
    reasonForFundraising: text('reason_for_fundraising').notNull(),
    coverImageUrl: text('cover_image_url').notNull(),
    targetAmountInr: integer('target_amount_inr').notNull(),
    raisedAmountInr: integer('raised_amount_inr').notNull().default(0),
    processedAmountInr: integer('processed_amount_inr').notNull().default(0),
    disbursedAmountInr: integer('disbursed_amount_inr').notNull().default(0),
    supporterCount: integer('supporter_count').notNull().default(0),
    status: text('status').notNull().default('draft'), // 'draft' | 'pending_verification' | 'approved' | 'rejected' | 'active' | 'completed' | 'suspended'
    verificationBadge: boolean('verification_badge').notNull().default(false),
    rejectionReason: text('rejection_reason'),
    location: text('location').notNull(),
    estimatedCompletionDate: text('estimated_completion_date').notNull(),
    deadlineDate: text('deadline_date').notNull(),
    budgetBreakdown: jsonb('budget_breakdown').$type<BudgetLineItem[]>().notNull().default([]),
    isDemoData: boolean('is_demo_data').notNull().default(false),
    isFeatured: boolean('is_featured').notNull().default(false),
    isSuccessStory: boolean('is_success_story').notNull().default(false),
    outcomeSummary: text('outcome_summary'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_campaigns_status').on(table.status),
    index('idx_campaigns_category').on(table.categoryId),
    index('idx_campaigns_student').on(table.studentProfileId),
    check('chk_target_positive', sql`${table.targetAmountInr} > 0`),
    check('chk_raised_non_negative', sql`${table.raisedAmountInr} >= 0`),
  ],
);

export const campaignDocuments = pgTable(
  'campaign_documents',
  {
    id: serial('id').primaryKey(),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    docType: text('doc_type').notNull(), // 'student_id' | 'bonafide_certificate' | 'proposal' | 'photo' | 'progress_evidence'
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    fileSize: integer('file_size').notNull(),
    fileUrl: text('file_url').notNull(),
    verifiedByAdmin: boolean('verified_by_admin').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_campaign_docs_campaign').on(table.campaignId)],
);

export const campaignMilestones = pgTable(
  'campaign_milestones',
  {
    id: serial('id').primaryKey(),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    targetAmountInr: integer('target_amount_inr').notNull(),
    status: text('status').notNull().default('upcoming'), // 'upcoming' | 'in_progress' | 'completed'
    completedAt: timestamp('completed_at'),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_milestones_campaign').on(table.campaignId)],
);

export const campaignUpdates = pgTable(
  'campaign_updates',
  {
    id: serial('id').primaryKey(),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    authorProfileId: integer('author_profile_id')
      .notNull()
      .references(() => profiles.id),
    updateType: text('update_type').notNull(), // 'project_started' | 'equipment_purchased' | 'prototype_completed' | 'competition_attended' | 'research_published' | 'general'
    title: text('title').notNull(),
    content: text('content').notNull(),
    evidenceUrl: text('evidence_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_updates_campaign').on(table.campaignId)],
);

export const donations = pgTable(
  'donations',
  {
    id: serial('id').primaryKey(),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    donorProfileId: integer('donor_profile_id').references(() => profiles.id),
    donorDisplayName: text('donor_display_name').notNull(),
    donorEmail: text('donor_email').notNull(),
    amountInr: integer('amount_inr').notNull(),
    isAnonymous: boolean('is_anonymous').notNull().default(false),
    message: text('message'),
    status: text('status').notNull().default('created'), // 'created' | 'authorized' | 'captured' | 'failed' | 'refunded'
    isDemoData: boolean('is_demo_data').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_donations_campaign').on(table.campaignId),
    index('idx_donations_donor').on(table.donorProfileId),
    index('idx_donations_status').on(table.status),
    check('chk_donation_positive', sql`${table.amountInr} > 0`),
  ],
);

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: serial('id').primaryKey(),
    donationId: integer('donation_id')
      .notNull()
      .references(() => donations.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull().default('razorpay_test'),
    razorpayOrderId: text('razorpay_order_id').notNull().unique(),
    razorpayPaymentId: text('razorpay_payment_id').unique(),
    razorpaySignatureVerified: boolean('razorpay_signature_verified').notNull().default(false),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    amountPaise: integer('amount_paise').notNull(),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('created'), // 'created' | 'captured' | 'failed'
    failureReason: text('failure_reason'),
    rawWebhookVerified: boolean('raw_webhook_verified').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_tx_donation').on(table.donationId)],
);

export const donationReceipts = pgTable('donation_receipts', {
  id: serial('id').primaryKey(),
  donationId: integer('donation_id')
    .notNull()
    .unique()
    .references(() => donations.id, { onDelete: 'cascade' }),
  receiptNumber: text('receipt_number').notNull().unique(),
  donorName: text('donor_name').notNull(),
  campaignTitle: text('campaign_title').notNull(),
  amountInr: integer('amount_inr').notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
  verificationHash: text('verification_hash').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savedCampaigns = pgTable(
  'saved_campaigns',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uq_saved_profile_campaign').on(table.profileId, table.campaignId)],
);

export const campaignReports = pgTable(
  'campaign_reports',
  {
    id: serial('id').primaryKey(),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    reporterProfileId: integer('reporter_profile_id').references(() => profiles.id),
    reason: text('reason').notNull(),
    details: text('details').notNull(),
    status: text('status').notNull().default('open'), // 'open' | 'investigating' | 'resolved' | 'dismissed'
    adminNotes: text('admin_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_reports_status').on(table.status)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('info'),
    linkPath: text('link_path'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_notifications_profile').on(table.profileId)],
);

export const adminAuditLogs = pgTable(
  'admin_audit_logs',
  {
    id: serial('id').primaryKey(),
    adminProfileId: integer('admin_profile_id')
      .notNull()
      .references(() => profiles.id),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: integer('target_id').notNull(),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_audit_admin').on(table.adminProfileId)],
);

// Relations
export const profilesRelations = relations(profiles, ({ one, many }) => ({
  studentProfile: one(studentProfiles, {
    fields: [profiles.id],
    references: [studentProfiles.profileId],
  }),
  donorProfile: one(donorProfiles, {
    fields: [profiles.id],
    references: [donorProfiles.profileId],
  }),
  donations: many(donations),
  savedCampaigns: many(savedCampaigns),
  notifications: many(notifications),
}));

export const studentProfilesRelations = relations(studentProfiles, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [studentProfiles.profileId],
    references: [profiles.id],
  }),
  institution: one(institutions, {
    fields: [studentProfiles.institutionId],
    references: [institutions.id],
  }),
  campaigns: many(campaigns),
}));

export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  studentProfile: one(studentProfiles, {
    fields: [campaigns.studentProfileId],
    references: [studentProfiles.id],
  }),
  category: one(campaignCategories, {
    fields: [campaigns.categoryId],
    references: [campaignCategories.id],
  }),
  institution: one(institutions, {
    fields: [campaigns.institutionId],
    references: [institutions.id],
  }),
  documents: many(campaignDocuments),
  milestones: many(campaignMilestones),
  updates: many(campaignUpdates),
  donations: many(donations),
  reports: many(campaignReports),
}));

export const donationsRelations = relations(donations, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [donations.campaignId],
    references: [campaigns.id],
  }),
  donorProfile: one(profiles, {
    fields: [donations.donorProfileId],
    references: [profiles.id],
  }),
  transaction: one(paymentTransactions, {
    fields: [donations.id],
    references: [paymentTransactions.donationId],
  }),
  receipt: one(donationReceipts, {
    fields: [donations.id],
    references: [donationReceipts.donationId],
  }),
}));
