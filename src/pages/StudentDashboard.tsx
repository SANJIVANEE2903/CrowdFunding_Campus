import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  FilePlus2,
  FolderKanban,
  HeartHandshake,
  LayoutDashboard,
  Megaphone,
  Settings,
  Sparkles,
  UserCheck,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DashboardLayout, type SidebarNavItem } from '../layouts/DashboardLayout.tsx';
import { apiRequest } from '../services/api.ts';
import type {
  BudgetLineItem,
  CampaignSummary,
  CampaignUpdate,
  CategoryItem,
  NotificationItem,
} from '../types/index.ts';
import { formatInr, formatShortDate, formatStatusLabel } from '../utils/format.ts';

interface StudentOverviewResponse {
  studentProfile: {
    institutionName: string;
    course: string;
    department: string;
    academicYear: string;
    studentIdNumber: string;
    city: string;
    state: string;
    bio: string;
    verificationStatus: string;
  } | null;
  stats: {
    totalRaisedInr: number;
    activeCampaigns: number;
    totalSupporters: number;
    averageCompletionPct: number;
  };
  campaigns: CampaignSummary[];
  recentDonations: Array<{
    id: number;
    campaignId: number;
    campaignTitle: string;
    donorName: string;
    amountInr: number;
    message: string | null;
    status: string;
    createdAt: string;
  }>;
  updates: CampaignUpdate[];
  fundingChart: Array<{ name: string; raised: number; goal: number }>;
}

const COVER_PRESETS = [
  {
    label: 'Fabrication Workshop & Prototype',
    url: '/src/assets/images/hero_campus_innovation_1797513382733.jpg',
  },
  {
    label: 'Agricultural Field Robotics',
    url: '/src/assets/images/campaign_agri_robot_1797513383230.jpg',
  },
  {
    label: 'Robotics Competition Team',
    url: '/src/assets/images/campaign_robotics_team_1797513381447.jpg',
  },
  {
    label: 'Clean Energy Laboratory',
    url: '/src/assets/images/campaign_clean_energy_1797513382999.jpg',
  },
  {
    label: 'Biomedical Electronics Bench',
    url: '/src/assets/images/campaign_medical_prototype_1797513383386.jpg',
  },
];

export const StudentDashboard: React.FC = () => {
  const { profile, studentProfile, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');

  // Create Campaign 5-step state
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<number>(2);
  const [shortDescription, setShortDescription] = useState('');
  const [detailedStory, setDetailedStory] = useState('');
  const [reasonForFundraising, setReasonForFundraising] = useState('');
  const [institutionName, setInstitutionName] = useState(studentProfile?.institutionName || '');
  const [course, setCourse] = useState(studentProfile?.course || '');
  const [department, setDepartment] = useState(studentProfile?.department || '');
  const [academicYear, setAcademicYear] = useState(studentProfile?.academicYear || '3rd Year');
  const [studentIdNumber, setStudentIdNumber] = useState(studentProfile?.studentIdNumber || '');
  const [location, setLocation] = useState(studentProfile?.city || 'Bengaluru, Karnataka');
  const [targetAmountInr, setTargetAmountInr] = useState<number>(100000);
  const [estimatedCompletionDate, setEstimatedCompletionDate] = useState('2027-05-15');
  const [deadlineDate, setDeadlineDate] = useState('2027-03-31');
  const [coverImageUrl, setCoverImageUrl] = useState(COVER_PRESETS[0].url);
  const [budgetItems, setBudgetItems] = useState<BudgetLineItem[]>([
    { item: 'Core Equipment / Tuition Fee', amountInr: 65000, notes: 'Primary allocation' },
    { item: 'Lab Testing & Materials', amountInr: 35000, notes: 'Verification & build' },
  ]);
  const [milestones, setMilestones] = useState([
    {
      title: 'Procurement & Initial Setup',
      description: 'Purchase verified components and begin assembly.',
      targetAmountInr: 50000,
    },
    {
      title: 'Prototype Validation & Final Report',
      description: 'Complete testing and publish results for supporters.',
      targetAmountInr: 100000,
    },
  ]);
  const [uploadedDocs, setUploadedDocs] = useState<
    Array<{
      docType: 'student_id' | 'bonafide_certificate' | 'proposal' | 'photo';
      fileName: string;
      mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
      fileSize: number;
      fileUrl: string;
    }>
  >([]);

  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [formErr, setFormErr] = useState('');
  const [submittingCampaign, setSubmittingCampaign] = useState(false);

  // Update posting state
  const [updateCampaignId, setUpdateCampaignId] = useState<number>(0);
  const [updateType, setUpdateType] = useState('equipment_purchased');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateContent, setUpdateContent] = useState('');
  const [updateStatusMsg, setUpdateStatusMsg] = useState('');

  // Profile edit state
  const [bioInput, setBioInput] = useState(studentProfile?.bio || '');
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['student-overview'],
    queryFn: () => apiRequest<StudentOverviewResponse>('/student/overview', { requireAuth: true }),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: CategoryItem[] }>('/categories'),
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiRequest<{ notifications: NotificationItem[] }>('/notifications', { requireAuth: true }),
  });

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'campaigns', label: 'My Campaigns', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'create', label: 'Create Campaign', icon: <FilePlus2 className="w-4 h-4" /> },
    { id: 'donations', label: 'Donations Received', icon: <HeartHandshake className="w-4 h-4" /> },
    { id: 'updates', label: 'Campaign Updates', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserCheck className="w-4 h-4" /> },
    {
      id: 'settings',
      label: 'Notifications & Settings',
      icon: <Settings className="w-4 h-4" />,
      badge: notifData?.notifications.filter((n) => !n.isRead).length || 0,
    },
  ];

  const handleAiImprove = async () => {
    setFormErr('');
    setAiLoading(true);
    try {
      const catName =
        categoriesData?.categories.find((c) => c.id === categoryId)?.name || 'Innovation';
      const res = await apiRequest<{
        improvedShortDescription: string;
        improvedStory: string;
        claritySuggestions: string[];
      }>('/ai/improve-description', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          title: title || 'Student Project',
          category: catName,
          shortDescription: shortDescription || 'Supporting student innovation.',
          detailedStory: detailedStory || 'Building an academic prototype.',
          reasonForFundraising: reasonForFundraising || 'Equipment and lab resources.',
        }),
      });
      setShortDescription(res.improvedShortDescription);
      setDetailedStory(res.improvedStory);
      setAiSuggestions(res.claritySuggestions);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'AI writing helper unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleFileUploadValidation = async (
    docType: 'student_id' | 'bonafide_certificate' | 'proposal',
    file: File | null,
  ) => {
    if (!file) return;
    setFormErr('');
    try {
      const validated = await apiRequest<{
        fileName: string;
        mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
        fileSize: number;
        fileUrl: string;
      }>('/uploads/validate', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          fileSize: file.size,
        }),
      });
      setUploadedDocs((prev) => [
        ...prev.filter((d) => d.docType !== docType),
        { docType, ...validated },
      ]);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'File validation failed.');
    }
  };

  const handleCreateCampaign = async (submitForVerification: boolean) => {
    setFormErr('');
    setFormMsg('');
    setSubmittingCampaign(true);
    try {
      await apiRequest('/campaigns', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          title,
          categoryId,
          shortDescription,
          detailedStory,
          reasonForFundraising,
          targetAmountInr: Number(targetAmountInr),
          estimatedCompletionDate,
          deadlineDate,
          location,
          coverImageUrl,
          institutionName: institutionName || studentProfile?.institutionName || 'University',
          course: course || studentProfile?.course || 'Undergraduate',
          department: department || studentProfile?.department || 'Engineering',
          academicYear: academicYear || '3rd Year',
          studentIdNumber: studentIdNumber || studentProfile?.studentIdNumber || 'STU-001',
          submitForVerification,
          budgetBreakdown: budgetItems,
          milestones,
          documents: uploadedDocs,
        }),
      });
      setFormMsg(
        submitForVerification
          ? 'Campaign submitted for administrator verification!'
          : 'Campaign saved as draft.',
      );
      await queryClient.invalidateQueries({ queryKey: ['student-overview'] });
      setActiveTab('campaigns');
      setStep(1);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Unable to create campaign.');
    } finally {
      setSubmittingCampaign(false);
    }
  };

  const handleSubmitDraft = async (campaignId: number) => {
    await apiRequest(`/campaigns/${campaignId}/submit`, {
      method: 'POST',
      requireAuth: true,
    });
    await queryClient.invalidateQueries({ queryKey: ['student-overview'] });
  };

  const handlePostUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = updateCampaignId || data?.campaigns[0]?.id;
    if (!targetId) return;
    setUpdateStatusMsg('');
    await apiRequest(`/campaigns/${targetId}/updates`, {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({
        updateType,
        title: updateTitle,
        content: updateContent,
      }),
    });
    setUpdateTitle('');
    setUpdateContent('');
    setUpdateStatusMsg('Progress update published and supporters notified.');
    await queryClient.invalidateQueries({ queryKey: ['student-overview'] });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/auth/profile', {
      method: 'PATCH',
      requireAuth: true,
      body: JSON.stringify({
        institutionName,
        course,
        department,
        academicYear,
        studentIdNumber,
        bio: bioInput,
      }),
    });
    await refreshProfile();
    setProfileSavedMsg('Academic profile saved.');
  };

  const myCampaigns = data?.campaigns || [];

  return (
    <DashboardLayout
      title="Student Workspace"
      subtitle="Student Dashboard"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      topAction={
        <button
          type="button"
          onClick={() => setActiveTab('create')}
          className="px-4 py-2 bg-[#183D32] hover:bg-[#112C24] text-white text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
        >
          + New Campaign
        </button>
      }
    >
      {isLoading ? (
        <div className="h-64 bg-white border border-[#DED5C5] rounded-xl animate-pulse" />
      ) : (
        <>
          {activeTab === 'overview' && data && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
                  <div className="text-xs text-[#292D29]/65">Total Raised</div>
                  <div className="font-editorial text-2xl font-bold text-[#183D32] tabular-nums">
                    {formatInr(data.stats.totalRaisedInr)}
                  </div>
                </div>
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
                  <div className="text-xs text-[#292D29]/65">Active Campaigns</div>
                  <div className="font-editorial text-2xl font-bold text-[#292D29] tabular-nums">
                    {data.stats.activeCampaigns}
                  </div>
                </div>
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
                  <div className="text-xs text-[#292D29]/65">Total Supporters</div>
                  <div className="font-editorial text-2xl font-bold text-[#292D29] tabular-nums">
                    {data.stats.totalSupporters}
                  </div>
                </div>
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
                  <div className="text-xs text-[#292D29]/65">Avg Completion</div>
                  <div className="font-editorial text-2xl font-bold text-[#D77B4A] tabular-nums">
                    {data.stats.averageCompletionPct}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
                  <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                    Funding Progress by Campaign
                  </h2>
                  {data.fundingChart.length === 0 ? (
                    <div className="py-12 text-center space-y-3">
                      <p className="text-sm text-[#292D29]/70">
                        Create your first student campaign to track funding activity here.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('create')}
                        className="px-4 py-2 bg-[#183D32] text-white text-xs font-medium rounded-lg cursor-pointer"
                      >
                        Start Campaign Wizard
                      </button>
                    </div>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.fundingChart}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#DED5C5" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="raised" name="Raised (₹)" fill="#183D32" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="goal" name="Goal (₹)" fill="#DED5C5" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
                  <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                    Recent Donations Received
                  </h2>
                  {data.recentDonations.length === 0 ? (
                    <p className="text-sm text-[#292D29]/65 py-6">
                      No donations received yet. Share your active campaign link with alumni and
                      supporters.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#DED5C5]/70 text-xs">
                      {data.recentDonations.slice(0, 6).map((d) => (
                        <li key={d.id} className="py-3 flex justify-between gap-3">
                          <div>
                            <div className="font-semibold text-[#292D29]">{d.donorName}</div>
                            <div className="text-[#292D29]/65 truncate max-w-[190px]">
                              {d.campaignTitle}
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="font-semibold text-[#183D32]">
                              {formatInr(d.amountInr)}
                            </div>
                            <div className="text-[#292D29]/60">{formatStatusLabel(d.status)}</div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'campaigns' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                  My Campaigns ({myCampaigns.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="px-4 py-2 bg-[#183D32] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Create Campaign
                </button>
              </div>
              {formMsg && (
                <div className="p-3 bg-[#183D32]/10 border border-[#183D32]/30 rounded-lg text-xs text-[#183D32]">
                  {formMsg}
                </div>
              )}
              {myCampaigns.length === 0 ? (
                <p className="text-sm text-[#292D29]/70 py-8 text-center">
                  You have not created any campaigns yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                        <th className="py-3 pr-4">Campaign</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4 text-right">Raised / Goal</th>
                        <th className="py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DED5C5]/60">
                      {myCampaigns.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3.5 pr-4">
                            <div className="font-semibold text-[#292D29]">{c.title}</div>
                            <div className="text-xs text-[#292D29]/65">
                              {c.categoryName} · {c.supporterCount} supporters
                            </div>
                            {c.rejectionReason && (
                              <div className="text-xs text-[#D77B4A] mt-1">
                                Reviewer Note: {c.rejectionReason}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 pr-4 text-xs font-medium text-[#183D32]">
                            {formatStatusLabel(c.status)}
                          </td>
                          <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-xs">
                            {formatInr(c.raisedAmountInr)} / {formatInr(c.targetAmountInr)}
                          </td>
                          <td className="py-3.5 text-right space-x-2">
                            {(c.status === 'draft' || c.status === 'rejected') && (
                              <button
                                type="button"
                                onClick={() => handleSubmitDraft(c.id)}
                                className="px-3 py-1.5 bg-[#183D32] text-white text-xs rounded cursor-pointer"
                              >
                                Submit for Verification
                              </button>
                            )}
                            {(c.status === 'active' || c.status === 'completed') && (
                              <Link
                                to={`/campaigns/${c.slug}`}
                                className="text-xs font-medium text-[#183D32] hover:underline"
                              >
                                View Live
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'create' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 sm:p-8 space-y-6 max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DED5C5]">
                <div>
                  <h2 className="font-editorial text-2xl font-bold text-[#292D29]">
                    Create Student Campaign
                  </h2>
                  <p className="text-xs text-[#292D29]/70">
                    Step {step} of 5 · Save as draft anytime or submit for administrator review
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStep(s)}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums cursor-pointer ${
                        step === s
                          ? 'bg-[#183D32] text-white'
                          : 'bg-[#F5F1E8] text-[#292D29] border border-[#DED5C5]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {formErr && (
                <div className="p-3 bg-[#D77B4A]/10 border border-[#D77B4A]/40 rounded-lg text-xs text-[#292D29]">
                  {formErr}
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-base text-[#183D32]">
                    Step 1: Basic Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">Campaign Title</label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Low-Cost Solar Desalination Prototype for Coastal Villages"
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Category</label>
                      <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(Number(e.target.value))}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white"
                      >
                        {categoriesData?.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Short Summary (max 300 chars)
                    </label>
                    <input
                      type="text"
                      value={shortDescription}
                      onChange={(e) => setShortDescription(e.target.value)}
                      placeholder="A clear 1-2 sentence overview of your project or academic need"
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium">Detailed Story</label>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={handleAiImprove}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#183D32] hover:underline cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#D77B4A]" />
                        <span>{aiLoading ? 'Refining Copy...' : 'AI Writing Coach'}</span>
                      </button>
                    </div>
                    <textarea
                      rows={6}
                      value={detailedStory}
                      onChange={(e) => setDetailedStory(e.target.value)}
                      placeholder="Explain the problem, your academic approach, what you have built or achieved so far, and how donations help..."
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                  </div>
                  {aiSuggestions.length > 0 && (
                    <div className="p-4 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg space-y-1.5 text-xs">
                      <div className="font-semibold text-[#183D32]">
                        Editorial Clarity Suggestions (AI Assistant — does not auto-verify):
                      </div>
                      <ul className="list-disc pl-5 space-y-1 text-[#292D29]/80">
                        {aiSuggestions.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-base text-[#183D32]">
                    Step 2: Academic Verification Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Student Full Name</label>
                      <input
                        type="text"
                        readOnly
                        value={profile?.fullName || ''}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg bg-[#F5F1E8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        College / University
                      </label>
                      <input
                        type="text"
                        value={institutionName}
                        onChange={(e) => setInstitutionName(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Course / Degree</label>
                      <input
                        type="text"
                        value={course}
                        onChange={(e) => setCourse(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Department</label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Academic Year</label>
                      <input
                        type="text"
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Student ID / Roll Number
                      </label>
                      <input
                        type="text"
                        value={studentIdNumber}
                        onChange={(e) => setStudentIdNumber(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">City &amp; State</label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <h3 className="font-semibold text-base text-[#183D32]">
                    Step 3: Funding Details &amp; Itemized Budget
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Target Goal (₹ INR)</label>
                      <input
                        type="number"
                        min={1000}
                        value={targetAmountInr}
                        onChange={(e) => setTargetAmountInr(Number(e.target.value))}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Fundraising Deadline</label>
                      <input
                        type="date"
                        value={deadlineDate}
                        onChange={(e) => setDeadlineDate(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Estimated Completion
                      </label>
                      <input
                        type="date"
                        value={estimatedCompletionDate}
                        onChange={(e) => setEstimatedCompletionDate(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Reason for Fundraising
                    </label>
                    <input
                      type="text"
                      value={reasonForFundraising}
                      onChange={(e) => setReasonForFundraising(e.target.value)}
                      placeholder="e.g. Sensor modules, PCB fabrication, and competition registration"
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#292D29]">
                        Budget Breakdown
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBudgetItems((b) => [...b, { item: '', amountInr: 10000, notes: '' }])
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#183D32] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Item
                      </button>
                    </div>
                    {budgetItems.map((b, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          placeholder="Expense item"
                          value={b.item}
                          onChange={(e) => {
                            const next = [...budgetItems];
                            next[idx].item = e.target.value;
                            setBudgetItems(next);
                          }}
                          className="col-span-6 px-3 py-2 text-xs border border-[#DED5C5] rounded-lg"
                        />
                        <input
                          type="number"
                          placeholder="Amount"
                          value={b.amountInr}
                          onChange={(e) => {
                            const next = [...budgetItems];
                            next[idx].amountInr = Number(e.target.value);
                            setBudgetItems(next);
                          }}
                          className="col-span-4 px-3 py-2 text-xs border border-[#DED5C5] rounded-lg tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBudgetItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove budget item"
                          className="col-span-2 p-2 text-[#292D29]/60 hover:text-[#D77B4A] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 mx-auto" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-5">
                  <h3 className="font-semibold text-base text-[#183D32]">
                    Step 4: Supporting Documents &amp; Cover Photograph
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    {(
                      [
                        { key: 'student_id', label: 'Student ID Card (PDF/JPG/PNG)' },
                        { key: 'bonafide_certificate', label: 'Bonafide Certificate' },
                        { key: 'proposal', label: 'Project Proposal / Fee Notice' },
                      ] as const
                    ).map((docField) => {
                      const uploaded = uploadedDocs.find((d) => d.docType === docField.key);
                      return (
                        <label
                          key={docField.key}
                          className="p-4 border border-dashed border-[#DED5C5] bg-[#F5F1E8]/50 rounded-lg cursor-pointer hover:border-[#183D32] flex flex-col justify-between gap-2"
                        >
                          <span className="font-medium text-[#292D29]">{docField.label}</span>
                          <span className="inline-flex items-center gap-1.5 text-[#183D32]">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploaded ? uploaded.fileName : 'Select file (max 5 MB)'}</span>
                          </span>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            className="hidden"
                            onChange={(e) =>
                              handleFileUploadValidation(
                                docField.key,
                                e.target.files?.[0] || null,
                              )
                            }
                          />
                        </label>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium">Cover Photograph</label>
                    <select
                      value={coverImageUrl}
                      onChange={(e) => setCoverImageUrl(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white"
                    >
                      {COVER_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-5">
                  <h3 className="font-semibold text-base text-[#183D32]">
                    Step 5: Preview &amp; Submit for Verification
                  </h3>
                  <div className="p-5 bg-[#F5F1E8] border border-[#DED5C5] rounded-xl space-y-3 text-sm">
                    <div className="font-editorial text-xl font-bold text-[#292D29]">
                      {title || 'Untitled Campaign'}
                    </div>
                    <div className="text-xs text-[#292D29]/70">
                      {institutionName || 'Institution'} · {course} · Goal:{' '}
                      <strong className="tabular-nums">{formatInr(targetAmountInr)}</strong>
                    </div>
                    <p className="text-xs text-[#292D29]/80">{shortDescription}</p>
                    <div className="text-xs text-[#183D32]">
                      Documents attached: {uploadedDocs.length} · Milestones: {milestones.length}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={submittingCampaign}
                      onClick={() => handleCreateCampaign(false)}
                      className="px-5 py-2.5 bg-white border border-[#DED5C5] text-[#292D29] text-sm font-medium rounded-lg cursor-pointer"
                    >
                      Save as Draft
                    </button>
                    <button
                      type="button"
                      disabled={submittingCampaign}
                      onClick={() => handleCreateCampaign(true)}
                      className="px-6 py-2.5 bg-[#183D32] hover:bg-[#112C24] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {submittingCampaign ? 'Submitting...' : 'Submit for Admin Verification'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-4 border-t border-[#DED5C5]">
                <button
                  type="button"
                  disabled={step <= 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="px-4 py-2 text-xs font-medium border border-[#DED5C5] rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  Previous Step
                </button>
                {step < 5 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.min(5, s + 1))}
                    className="px-5 py-2 text-xs font-semibold bg-[#183D32] text-white rounded-lg cursor-pointer"
                  >
                    Next Step
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'donations' && data && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Donations Received
              </h2>
              {data.recentDonations.length === 0 ? (
                <p className="text-sm text-[#292D29]/70 py-6">No donations recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                        <th className="py-2.5 pr-4">Supporter</th>
                        <th className="py-2.5 pr-4">Campaign</th>
                        <th className="py-2.5 pr-4">Message</th>
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DED5C5]/60">
                      {data.recentDonations.map((d) => (
                        <tr key={d.id}>
                          <td className="py-3 pr-4 font-medium">{d.donorName}</td>
                          <td className="py-3 pr-4 text-xs text-[#292D29]/75">{d.campaignTitle}</td>
                          <td className="py-3 pr-4 text-xs italic text-[#292D29]/75">
                            {d.message || '—'}
                          </td>
                          <td className="py-3 pr-4 text-xs tabular-nums">
                            {formatShortDate(d.createdAt)}
                          </td>
                          <td className="py-3 text-right font-mono font-semibold text-[#183D32] tabular-nums">
                            {formatInr(d.amountInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'updates' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handlePostUpdate}
                className="lg:col-span-5 bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4"
              >
                <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                  Post Progress Update
                </h2>
                <select
                  value={updateCampaignId || myCampaigns[0]?.id || ''}
                  onChange={(e) => setUpdateCampaignId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white"
                >
                  {myCampaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={updateType}
                  onChange={(e) => setUpdateType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white"
                >
                  <option value="project_started">Project Started</option>
                  <option value="equipment_purchased">Equipment Purchased</option>
                  <option value="prototype_completed">Prototype Completed</option>
                  <option value="competition_attended">Competition Attended</option>
                  <option value="research_published">Research Published</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Update headline"
                  value={updateTitle}
                  onChange={(e) => setUpdateTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
                <textarea
                  required
                  rows={4}
                  placeholder="Share verifiable progress details with your supporters..."
                  value={updateContent}
                  onChange={(e) => setUpdateContent(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
                <button
                  type="submit"
                  disabled={myCampaigns.length === 0}
                  className="w-full py-2.5 bg-[#183D32] text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  Publish Update &amp; Notify Donors
                </button>
                {updateStatusMsg && (
                  <p className="text-xs text-[#183D32] font-medium">{updateStatusMsg}</p>
                )}
              </form>

              <div className="lg:col-span-7 bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
                <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                  Published Updates
                </h2>
                {data?.updates.length === 0 ? (
                  <p className="text-sm text-[#292D29]/65">No updates published yet.</p>
                ) : (
                  <div className="space-y-3">
                    {data?.updates.map((u) => (
                      <div key={u.id} className="p-4 bg-[#F5F1E8]/60 border border-[#DED5C5] rounded-lg">
                        <div className="text-xs text-[#183D32] font-medium">
                          {formatStatusLabel(u.updateType)} · {formatShortDate(u.createdAt)}
                        </div>
                        <div className="font-semibold text-sm mt-1">{u.title}</div>
                        <p className="text-xs text-[#292D29]/80 mt-1">{u.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4 max-w-2xl"
            >
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Academic Profile
              </h2>
              <div className="text-xs text-[#183D32] font-medium">
                Verification Status:{' '}
                {formatStatusLabel(data?.studentProfile?.verificationStatus || 'pending')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Institution"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  className="px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Course"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  className="px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Student ID"
                  value={studentIdNumber}
                  onChange={(e) => setStudentIdNumber(e.target.value)}
                  className="px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Academic biography"
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#183D32] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Save Academic Profile
              </button>
              {profileSavedMsg && <p className="text-xs text-[#183D32]">{profileSavedMsg}</p>}
            </form>
          )}

          {activeTab === 'settings' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4 max-w-2xl">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold text-[#292D29] flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#183D32]" />
                  Notifications
                </h2>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest('/notifications/read-all', {
                      method: 'POST',
                      requireAuth: true,
                    });
                    queryClient.invalidateQueries({ queryKey: ['notifications'] });
                  }}
                  className="text-xs text-[#183D32] hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              </div>
              {notifData?.notifications.length === 0 ? (
                <p className="text-sm text-[#292D29]/65">No notifications yet.</p>
              ) : (
                <ul className="divide-y divide-[#DED5C5]/60 text-sm">
                  {notifData?.notifications.map((n) => (
                    <li key={n.id} className="py-3">
                      <div className="font-semibold text-[#292D29]">{n.title}</div>
                      <div className="text-xs text-[#292D29]/75 mt-0.5">{n.message}</div>
                      <div className="text-[11px] text-[#292D29]/55 mt-1">
                        {formatShortDate(n.createdAt)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
};
