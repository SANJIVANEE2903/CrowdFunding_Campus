export type UserRole = 'student' | 'donor' | 'admin';

export type CampaignStatus =
  | 'draft'
  | 'pending_verification'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'completed'
  | 'suspended';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  emailVerified: boolean;
  avatarUrl: string | null;
}

export interface StudentProfile {
  id: number;
  profileId: number;
  institutionId: number | null;
  institutionName: string;
  course: string;
  department: string;
  academicYear: string;
  studentIdNumber: string;
  city: string;
  state: string;
  bio: string;
  verificationStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
}

export interface DonorProfile {
  id: number;
  profileId: number;
  donorType: 'individual' | 'alumni' | 'organization';
  graduationYear: string | null;
  almaMater: string | null;
  city: string | null;
  anonymousDefault: boolean;
}

export interface BudgetLineItem {
  item: string;
  amountInr: number;
  notes?: string;
}

export interface CategoryItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  campaignCount?: number;
}

export interface InstitutionItem {
  id: number;
  name: string;
  shortName: string;
  city: string;
  state: string;
  verified: boolean;
}

export interface CampaignSummary {
  id: number;
  slug: string;
  title: string;
  shortDescription: string;
  detailedStory?: string;
  reasonForFundraising?: string;
  coverImageUrl: string;
  targetAmountInr: number;
  raisedAmountInr: number;
  processedAmountInr: number;
  disbursedAmountInr: number;
  supporterCount: number;
  status: CampaignStatus;
  verificationBadge: boolean;
  rejectionReason?: string | null;
  location: string;
  estimatedCompletionDate: string;
  deadlineDate: string;
  budgetBreakdown?: BudgetLineItem[];
  isDemoData: boolean;
  isFeatured: boolean;
  isSuccessStory: boolean;
  outcomeSummary?: string | null;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  studentName: string;
  institutionName: string;
  institutionShortName?: string;
  course?: string;
  department?: string;
  academicYear?: string;
  studentVerified?: boolean;
  createdAt: string;
}

export interface CampaignMilestone {
  id: number;
  campaignId: number;
  title: string;
  description: string;
  targetAmountInr: number;
  status: 'upcoming' | 'in_progress' | 'completed';
  completedAt: string | null;
  displayOrder: number;
}

export interface CampaignUpdate {
  id: number;
  campaignId: number;
  updateType: string;
  title: string;
  content: string;
  evidenceUrl: string | null;
  createdAt: string;
  campaignTitle?: string;
  campaignSlug?: string;
}

export interface CampaignDocument {
  id: number;
  docType: string;
  fileName: string;
  verifiedByAdmin: boolean;
  createdAt: string;
  fileUrl?: string;
}

export interface SupporterEntry {
  id: number;
  donorName: string;
  amountInr: number;
  isAnonymous: boolean;
  message: string | null;
  isDemoData: boolean;
  createdAt: string;
}

export interface DonationReceipt {
  id: number;
  donationId: number;
  receiptNumber: string;
  donorName: string;
  campaignTitle: string;
  amountInr: number;
  issuedAt: string;
  verificationHash: string;
}

export interface PlatformStats {
  totalFundsRaisedInr: number;
  studentsSupported: number;
  successfulCampaigns: number;
  activeCampaigns: number;
  activeSupporters: number;
  includesDemonstrationData: boolean;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  linkPath: string | null;
  isRead: boolean;
  createdAt: string;
}
