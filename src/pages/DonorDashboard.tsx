import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Download, HeartHandshake, Megaphone, User } from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { DashboardLayout, type SidebarNavItem } from '../layouts/DashboardLayout.tsx';
import { apiRequest } from '../services/api.ts';
import type { CampaignSummary, CampaignUpdate, DonationReceipt } from '../types/index.ts';
import { formatInr, formatShortDate, formatStatusLabel } from '../utils/format.ts';

interface DonorOverviewResponse {
  stats: {
    totalContributedInr: number;
    campaignsSupportedCount: number;
    savedCount: number;
    receiptsCount: number;
  };
  donations: Array<{
    id: number;
    campaignId: number;
    campaignTitle: string;
    campaignSlug: string;
    studentName: string;
    institutionName: string;
    amountInr: number;
    isAnonymous: boolean;
    message: string | null;
    status: string;
    createdAt: string;
    receipt: DonationReceipt | null;
    paymentId: string | null;
  }>;
  savedCampaigns: CampaignSummary[];
  updates: CampaignUpdate[];
}

export const DonorDashboard: React.FC = () => {
  const { donorProfile, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('history');
  const [donorType, setDonorType] = useState(donorProfile?.donorType || 'individual');
  const [almaMater, setAlmaMater] = useState(donorProfile?.almaMater || '');
  const [savedMsg, setSavedMsg] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['donor-overview'],
    queryFn: () => apiRequest<DonorOverviewResponse>('/donor/overview', { requireAuth: true }),
  });

  const navItems: SidebarNavItem[] = [
    { id: 'history', label: 'Donations & Receipts', icon: <HeartHandshake className="w-4 h-4" /> },
    {
      id: 'saved',
      label: 'Saved Campaigns',
      icon: <Bookmark className="w-4 h-4" />,
      badge: data?.stats.savedCount || 0,
    },
    { id: 'updates', label: 'Supported Updates', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'profile', label: 'Donor Profile', icon: <User className="w-4 h-4" /> },
  ];

  const downloadReceipt = (receipt: DonationReceipt) => {
    const content = [
      'CAMPUSCAUSE — VERIFIED DONATION RECEIPT',
      '--------------------------------------------------',
      `Receipt Number : ${receipt.receiptNumber}`,
      `Date Issued    : ${formatShortDate(receipt.issuedAt)}`,
      `Donor          : ${receipt.donorName}`,
      `Campaign       : ${receipt.campaignTitle}`,
      `Amount         : ${formatInr(receipt.amountInr)}`,
      `Verify Hash    : ${receipt.verificationHash}`,
      '--------------------------------------------------',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.receiptNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/auth/profile', {
      method: 'PATCH',
      requireAuth: true,
      body: JSON.stringify({ donorType, almaMater }),
    });
    await refreshProfile();
    setSavedMsg('Donor profile updated.');
  };

  return (
    <DashboardLayout
      title="Donor & Alumni Workspace"
      subtitle="Supporter Dashboard"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      topAction={
        <Link
          to="/explore"
          className="px-4 py-2 bg-[#183D32] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
        >
          Explore Campaigns
        </Link>
      }
    >
      {isLoading ? (
        <div className="h-64 bg-white border border-[#DED5C5] rounded-xl animate-pulse" />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
              <div className="text-xs text-[#292D29]/65">Total Contributed</div>
              <div className="font-editorial text-2xl font-bold text-[#183D32] tabular-nums">
                {formatInr(data?.stats.totalContributedInr || 0)}
              </div>
            </div>
            <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
              <div className="text-xs text-[#292D29]/65">Students Supported</div>
              <div className="font-editorial text-2xl font-bold text-[#292D29] tabular-nums">
                {data?.stats.campaignsSupportedCount || 0}
              </div>
            </div>
            <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
              <div className="text-xs text-[#292D29]/65">Saved Campaigns</div>
              <div className="font-editorial text-2xl font-bold text-[#292D29] tabular-nums">
                {data?.stats.savedCount || 0}
              </div>
            </div>
            <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-1">
              <div className="text-xs text-[#292D29]/65">Verified Receipts</div>
              <div className="font-editorial text-2xl font-bold text-[#D77B4A] tabular-nums">
                {data?.stats.receiptsCount || 0}
              </div>
            </div>
          </div>

          {activeTab === 'history' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Donation History &amp; Receipts
              </h2>
              {!data || data.donations.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-[#292D29]/70">
                    You have not made a contribution yet. Discover verified student campaigns to
                    support.
                  </p>
                  <Link
                    to="/explore"
                    className="inline-block px-5 py-2.5 bg-[#183D32] text-white text-xs font-semibold rounded-lg"
                  >
                    Browse Campaigns
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                        <th className="py-2.5 pr-4">Campaign &amp; Student</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4 text-right">Amount</th>
                        <th className="py-2.5 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DED5C5]/60">
                      {data.donations.map((d) => (
                        <tr key={d.id}>
                          <td className="py-3.5 pr-4">
                            <Link
                              to={`/campaigns/${d.campaignSlug}`}
                              className="font-semibold text-[#183D32] hover:underline"
                            >
                              {d.campaignTitle}
                            </Link>
                            <div className="text-xs text-[#292D29]/65">
                              {d.studentName} · {d.institutionName}
                              {d.isAnonymous ? ' · Anonymous' : ''}
                            </div>
                          </td>
                          <td className="py-3.5 pr-4 text-xs font-medium">
                            {formatStatusLabel(d.status)}
                          </td>
                          <td className="py-3.5 pr-4 text-xs tabular-nums">
                            {formatShortDate(d.createdAt)}
                          </td>
                          <td className="py-3.5 pr-4 text-right font-mono font-semibold text-[#183D32] tabular-nums">
                            {formatInr(d.amountInr)}
                          </td>
                          <td className="py-3.5 text-right">
                            {d.receipt ? (
                              <button
                                type="button"
                                onClick={() => downloadReceipt(d.receipt!)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#183D32] hover:underline cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>{d.receipt.receiptNumber}</span>
                              </button>
                            ) : (
                              <span className="text-xs text-[#292D29]/50">—</span>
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

          {activeTab === 'saved' && (
            <div className="space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Saved Campaigns
              </h2>
              {!data || data.savedCampaigns.length === 0 ? (
                <div className="bg-white border border-[#DED5C5] rounded-xl p-10 text-center text-sm text-[#292D29]/70">
                  Save campaigns you want to follow or support later.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {data.savedCampaigns.map((c) => (
                    <CampaignCard key={c.id} campaign={c} />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'updates' && (
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Updates from Supported Students
              </h2>
              {!data || data.updates.length === 0 ? (
                <p className="text-sm text-[#292D29]/65 py-6">
                  Progress updates from campaigns you support will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.updates.map((u) => (
                    <div
                      key={u.id}
                      className="p-4 bg-[#F5F1E8]/60 border border-[#DED5C5] rounded-lg space-y-1"
                    >
                      <div className="text-xs text-[#183D32] font-medium">
                        {u.campaignTitle} · {formatStatusLabel(u.updateType)} ·{' '}
                        {formatShortDate(u.createdAt)}
                      </div>
                      <div className="font-semibold text-sm">{u.title}</div>
                      <p className="text-xs text-[#292D29]/80">{u.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4 max-w-xl"
            >
              <h2 className="font-editorial text-xl font-semibold text-[#292D29]">
                Supporter &amp; Alumni Profile
              </h2>
              <div>
                <label className="block text-xs font-medium mb-1">Supporter Type</label>
                <select
                  value={donorType}
                  onChange={(e) =>
                    setDonorType(e.target.value as 'individual' | 'alumni' | 'organization')
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white"
                >
                  <option value="individual">Individual Supporter</option>
                  <option value="alumni">University Alumni</option>
                  <option value="organization">Organization / Foundation</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Alma Mater / Organization
                </label>
                <input
                  type="text"
                  value={almaMater}
                  onChange={(e) => setAlmaMater(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#183D32] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Save Preferences
              </button>
              {savedMsg && <p className="text-xs text-[#183D32]">{savedMsg}</p>}
            </form>
          )}
        </div>
      )}
    </DashboardLayout>
  );
};
