import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Download,
  FileWarning,
  FolderCheck,
  GraduationCap,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { DashboardLayout, type SidebarNavItem } from '../layouts/DashboardLayout.tsx';
import { apiRequest, getActiveBearerToken } from '../services/api.ts';
import type { CampaignSummary, CategoryItem } from '../types/index.ts';
import { formatInr, formatShortDate, formatStatusLabel } from '../utils/format.ts';

interface AdminOverviewResponse {
  stats: {
    totalVolumeInr: number;
    totalCampaigns: number;
    pendingVerificationCount: number;
    openReportsCount: number;
    studentsCount: number;
    donorsCount: number;
  };
  campaigns: Array<
    CampaignSummary & {
      studentEmail: string;
      studentIdNumber: string;
      studentVerificationStatus: string;
      documents: Array<{ id: number; docType: string; fileName: string; verifiedByAdmin: boolean }>;
    }
  >;
  students: Array<{
    id: number;
    studentId: number;
    fullName: string;
    email: string;
    institutionName: string;
    course: string;
    studentIdNumber: string;
    verificationStatus: string;
    isSuspended: boolean;
  }>;
  donors: Array<{
    id: number;
    fullName: string;
    email: string;
    donorType: string;
    almaMater: string | null;
    isSuspended: boolean;
  }>;
  donations: Array<{
    id: number;
    campaignTitle: string;
    donorDisplayName: string;
    amountInr: number;
    status: string;
    isDemoData: boolean;
    createdAt: string;
  }>;
  transactions: Array<{
    id: number;
    donationId: number;
    razorpayOrderId: string;
    razorpayPaymentId: string | null;
    razorpaySignatureVerified: boolean;
    amountPaise: number;
    status: string;
    createdAt: string;
  }>;
  reports: Array<{
    id: number;
    campaignId: number;
    campaignTitle: string;
    reason: string;
    details: string;
    status: string;
    adminNotes: string | null;
    createdAt: string;
  }>;
  categories: CategoryItem[];
  auditLogs: Array<{
    id: number;
    adminName: string;
    action: string;
    targetType: string;
    targetId: number;
    details: Record<string, unknown>;
    createdAt: string;
  }>;
}

export const AdminDashboard: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [reasonByCampaign, setReasonByCampaign] = useState<Record<number, string>>({});
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiRequest<AdminOverviewResponse>('/admin/overview', { requireAuth: true }),
  });

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'students', label: 'Students', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'donors', label: 'Donors', icon: <Users className="w-4 h-4" /> },
    {
      id: 'verification',
      label: 'Campaign Verification',
      icon: <FolderCheck className="w-4 h-4" />,
      badge: data?.stats.pendingVerificationCount || 0,
    },
    { id: 'active', label: 'Active Campaigns', icon: <Activity className="w-4 h-4" /> },
    { id: 'donations', label: 'Donations', icon: <HeartHandshake className="w-4 h-4" /> },
    { id: 'transactions', label: 'Transactions', icon: <CreditCard className="w-4 h-4" /> },
    {
      id: 'reports',
      label: 'Reports',
      icon: <FileWarning className="w-4 h-4" />,
      badge: data?.stats.openReportsCount || 0,
    },
    { id: 'categories', label: 'Categories', icon: <Layers className="w-4 h-4" /> },
    { id: 'settings', label: 'Audit & Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleVerify = async (
    id: number,
    decision: 'approve' | 'reject' | 'suspend' | 'activate',
  ) => {
    setActionMsg('');
    const reason = reasonByCampaign[id] || '';
    try {
      await apiRequest(`/admin/campaigns/${id}/verify`, {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ decision, reason }),
      });
      setActionMsg(`Campaign #${id} updated (${decision}).`);
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Verification action failed.');
    }
  };

  const handleReportUpdate = async (id: number, status: 'resolved' | 'dismissed') => {
    await apiRequest(`/admin/reports/${id}`, {
      method: 'PATCH',
      requireAuth: true,
      body: JSON.stringify({ status, adminNotes: `Marked ${status} by administrator` }),
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const handleToggleSuspend = async (profileId: number, suspend: boolean) => {
    await apiRequest(`/admin/users/${profileId}/suspend`, {
      method: 'PATCH',
      requireAuth: true,
      body: JSON.stringify({ isSuspended: suspend }),
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/categories', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({ name: catName, description: catDesc }),
    });
    setCatName('');
    setCatDesc('');
    await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const handleExportCsv = async () => {
    const token = await getActiveBearerToken();
    const res = await fetch('/api/admin/reports/export', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'campuscause-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout
      title="Administrator Governance Console"
      subtitle="Admin Console"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      topAction={
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#DED5C5] text-[#183D32] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Ledger CSV</span>
        </button>
      }
    >
      {isLoading || !data ? (
        <div className="h-64 bg-white border border-[#DED5C5] rounded-xl animate-pulse" />
      ) : (
        <div className="space-y-6">
          {actionMsg && (
            <div className="p-3 bg-[#183D32]/10 border border-[#183D32]/30 rounded-lg text-xs text-[#183D32] font-medium">
              {actionMsg}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5">
                  <div className="text-xs text-[#292D29]/65">Total Volume Tracked</div>
                  <div className="font-editorial text-2xl font-bold text-[#183D32] tabular-nums mt-1">
                    {formatInr(data.stats.totalVolumeInr)}
                  </div>
                </div>
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5">
                  <div className="text-xs text-[#292D29]/65">Pending Verifications</div>
                  <div className="font-editorial text-2xl font-bold text-[#D77B4A] tabular-nums mt-1">
                    {data.stats.pendingVerificationCount}
                  </div>
                </div>
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5">
                  <div className="text-xs text-[#292D29]/65">Registered Students / Donors</div>
                  <div className="font-editorial text-2xl font-bold text-[#292D29] tabular-nums mt-1">
                    {data.stats.studentsCount} / {data.stats.donorsCount}
                  </div>
                </div>
                <div className="bg-white border border-[#DED5C5] rounded-xl p-5">
                  <div className="text-xs text-[#292D29]/65">Open Reports</div>
                  <div className="font-editorial text-2xl font-bold text-[#292D29] tabular-nums mt-1">
                    {data.stats.openReportsCount}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
                <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                  Recent Audit Log
                </h2>
                {data.auditLogs.length === 0 ? (
                  <p className="text-sm text-[#292D29]/65">
                    Administrative approvals, rejections, and moderation events are recorded here.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#DED5C5]/70 text-xs">
                    {data.auditLogs.slice(0, 8).map((log) => (
                      <li key={log.id} className="py-2.5 flex justify-between gap-4">
                        <span>
                          <strong>{log.adminName}</strong> · {formatStatusLabel(log.action)} (
                          {log.targetType} #{log.targetId})
                        </span>
                        <span className="text-[#292D29]/60 tabular-nums">
                          {formatShortDate(log.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {(activeTab === 'verification' || activeTab === 'active') && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-5">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                {activeTab === 'verification'
                  ? 'Campaign Verification Queue'
                  : 'All Campaigns & Fund Disbursements'}
              </h2>
              <div className="space-y-4">
                {data.campaigns
                  .filter((c) =>
                    activeTab === 'verification'
                      ? c.status === 'pending_verification' || c.status === 'draft'
                      : true,
                  )
                  .map((c) => (
                    <div
                      key={c.id}
                      className="p-5 bg-[#F5F1E8]/60 border border-[#DED5C5] rounded-xl space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="text-xs font-medium text-[#183D32]">
                            {c.categoryName} · {formatStatusLabel(c.status)} · Student ID:{' '}
                            {c.studentIdNumber}
                          </div>
                          <div className="font-editorial text-lg font-bold text-[#292D29]">
                            {c.title}
                          </div>
                          <div className="text-xs text-[#292D29]/75">
                            {c.studentName} ({c.studentEmail}) · {c.institutionName}
                          </div>
                        </div>
                        <div className="text-right text-xs tabular-nums">
                          <div className="font-semibold text-[#183D32]">
                            Raised: {formatInr(c.raisedAmountInr)} / {formatInr(c.targetAmountInr)}
                          </div>
                          <div className="text-[#292D29]/65">
                            Processed: {formatInr(c.processedAmountInr)} · Disbursed:{' '}
                            {formatInr(c.disbursedAmountInr)}
                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-[#292D29]/75">
                        Documents attached: {c.documents.length} (
                        {c.documents.map((d) => d.fileName).join(', ') || 'None'})
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <input
                          type="text"
                          placeholder="Reason (required for reject or suspend)"
                          value={reasonByCampaign[c.id] || ''}
                          onChange={(e) =>
                            setReasonByCampaign((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-white border border-[#DED5C5] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => handleVerify(c.id, 'approve')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#183D32] text-white text-xs font-medium rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(c.id, 'reject')}
                          className="px-3 py-1.5 bg-white border border-[#DED5C5] text-[#D77B4A] text-xs font-medium rounded-lg cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(c.id, 'suspend')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#292D29] text-white text-xs font-medium rounded-lg cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Suspend</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {activeTab === 'students' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Students ({data.students.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                      <th className="py-2.5 pr-4">Name</th>
                      <th className="py-2.5 pr-4">Institution &amp; ID</th>
                      <th className="py-2.5 pr-4">Verification</th>
                      <th className="py-2.5 text-right">Account</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED5C5]/60">
                    {data.students.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-4">
                          <div className="font-medium">{s.fullName}</div>
                          <div className="text-xs text-[#292D29]/65">{s.email}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div>{s.institutionName}</div>
                          <div className="text-[#292D29]/65">{s.studentIdNumber}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs font-medium text-[#183D32]">
                          {formatStatusLabel(s.verificationStatus)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleSuspend(s.id, !s.isSuspended)}
                            className="text-xs font-medium text-[#D77B4A] hover:underline cursor-pointer"
                          >
                            {s.isSuspended ? 'Reactivate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'donors' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Donors &amp; Alumni ({data.donors.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                      <th className="py-2.5 pr-4">Name</th>
                      <th className="py-2.5 pr-4">Type</th>
                      <th className="py-2.5 pr-4">Alma Mater</th>
                      <th className="py-2.5 text-right">Account</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED5C5]/60">
                    {data.donors.map((d) => (
                      <tr key={d.id}>
                        <td className="py-3 pr-4">
                          <div className="font-medium">{d.fullName}</div>
                          <div className="text-xs text-[#292D29]/65">{d.email}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs">{formatStatusLabel(d.donorType)}</td>
                        <td className="py-3 pr-4 text-xs">{d.almaMater || '—'}</td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleSuspend(d.id, !d.isSuspended)}
                            className="text-xs font-medium text-[#D77B4A] hover:underline cursor-pointer"
                          >
                            {d.isSuspended ? 'Reactivate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'donations' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Donation Records
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                      <th className="py-2.5 pr-4">Donor</th>
                      <th className="py-2.5 pr-4">Campaign</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED5C5]/60">
                    {data.donations.map((d) => (
                      <tr key={d.id}>
                        <td className="py-3 pr-4 font-medium">{d.donorDisplayName}</td>
                        <td className="py-3 pr-4 text-xs">{d.campaignTitle}</td>
                        <td className="py-3 pr-4 text-xs">{formatStatusLabel(d.status)}</td>
                        <td className="py-3 text-right font-mono tabular-nums font-semibold text-[#183D32]">
                          {formatInr(d.amountInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'transactions' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Payment Gateway Transactions (Razorpay Test)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                      <th className="py-2.5 pr-4">Order ID</th>
                      <th className="py-2.5 pr-4">Payment ID</th>
                      <th className="py-2.5 pr-4">Signature</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED5C5]/60 font-mono text-xs">
                    {data.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-3 pr-4">{tx.razorpayOrderId}</td>
                        <td className="py-3 pr-4">{tx.razorpayPaymentId || '—'}</td>
                        <td className="py-3 pr-4">
                          {tx.razorpaySignatureVerified ? 'Verified' : 'Unverified'}
                        </td>
                        <td className="py-3 pr-4">{tx.status}</td>
                        <td className="py-3 text-right tabular-nums">
                          {formatInr(tx.amountPaise / 100)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Reported Campaigns
              </h2>
              {data.reports.length === 0 ? (
                <p className="text-sm text-[#292D29]/65">No open reports.</p>
              ) : (
                <div className="space-y-3">
                  {data.reports.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 bg-[#F5F1E8]/60 border border-[#DED5C5] rounded-lg flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-[#292D29]">
                          {r.campaignTitle} · {formatStatusLabel(r.status)}
                        </div>
                        <div className="text-[#D77B4A] font-medium">{r.reason}</div>
                        <div className="text-[#292D29]/75">{r.details}</div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleReportUpdate(r.id, 'resolved')}
                          className="px-3 py-1.5 bg-[#183D32] text-white rounded cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReportUpdate(r.id, 'dismissed')}
                          className="px-3 py-1.5 bg-white border border-[#DED5C5] rounded cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleAddCategory}
                className="lg:col-span-5 bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4"
              >
                <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                  Add Category
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Category Name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Category Description"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#183D32] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Create Category
                </button>
              </form>
              <div className="lg:col-span-7 bg-white border border-[#DED5C5] rounded-xl p-6 space-y-3">
                <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                  Active Categories
                </h2>
                {data.categories.map((c) => (
                  <div key={c.id} className="py-2.5 border-b border-[#DED5C5]/60 last:border-0">
                    <div className="font-semibold text-sm text-[#183D32]">{c.name}</div>
                    <div className="text-xs text-[#292D29]/75">{c.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4 max-w-2xl">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Platform Compliance &amp; Gateway Settings
              </h2>
              <div className="space-y-2 text-sm text-[#292D29]/80">
                <p>
                  <strong>Payment Gateway Mode:</strong> Razorpay Test Environment (Live settlements
                  disabled until merchant KYC onboarding completes).
                </p>
                <p>
                  <strong>Fund Custody Policy:</strong> CampusCause routes payments through
                  payment-provider nodal settlement accounts and does not operate an unregulated
                  wallet.
                </p>
                <p>
                  <strong>API Documentation:</strong>{' '}
                  <a href="/api/docs" target="_blank" rel="noreferrer" className="text-[#183D32] underline">
                    Open Swagger / OpenAPI Docs
                  </a>
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
};
