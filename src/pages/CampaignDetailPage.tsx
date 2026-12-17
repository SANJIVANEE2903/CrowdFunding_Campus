import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Share2,
  ShieldCheck,
  FileCheck,
  Copy,
  Check,
} from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard.tsx';
import { RazorpayCheckoutModal } from '../components/RazorpayCheckoutModal.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { PublicLayout } from '../layouts/PublicLayout.tsx';
import { apiRequest } from '../services/api.ts';
import type {
  CampaignDocument,
  CampaignMilestone,
  CampaignSummary,
  CampaignUpdate,
  SupporterEntry,
} from '../types/index.ts';
import {
  calculateDaysRemaining,
  calculateProgress,
  formatInr,
  formatShortDate,
  formatStatusLabel,
} from '../utils/format.ts';

interface CampaignDetailResponse {
  campaign: CampaignSummary & {
    studentBio: string;
    institutionVerified: boolean;
  };
  milestones: CampaignMilestone[];
  updates: CampaignUpdate[];
  documents: CampaignDocument[];
  supporters: SupporterEntry[];
  relatedCampaigns: CampaignSummary[];
  isSaved: boolean;
}

export const CampaignDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const [donateOpen, setDonateOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading financial or academic claims');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState('');
  const [savingFav, setSavingFav] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['campaign-detail', slug],
    queryFn: () => apiRequest<CampaignDetailResponse>(`/campaigns/${slug}`),
    enabled: Boolean(slug),
  });

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleToggleSave = async () => {
    if (!profile || !data) return;
    setSavingFav(true);
    try {
      await apiRequest(`/donor/saved/${data.campaign.id}`, {
        method: data.isSaved ? 'DELETE' : 'POST',
        requireAuth: true,
      });
      await queryClient.invalidateQueries({ queryKey: ['campaign-detail', slug] });
    } finally {
      setSavingFav(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    try {
      const res = await apiRequest<{ message: string }>(`/campaigns/${data.campaign.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      setReportMsg(res.message);
      setReportDetails('');
    } catch (err) {
      setReportMsg(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  const handleCopyShare = () => {
    if (navigator.clipboard && shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="h-96 bg-white border border-[#DED5C5] rounded-xl animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (isError || !data) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
          <h1 className="font-editorial text-3xl font-bold text-[#292D29]">
            Campaign Not Available
          </h1>
          <p className="text-sm text-[#292D29]/75">
            {error instanceof Error ? error.message : 'This campaign could not be loaded.'}
          </p>
          <Link
            to="/explore"
            className="inline-block px-5 py-2.5 bg-[#183D32] text-white text-sm font-medium rounded-lg"
          >
            Back to Explore
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const { campaign, milestones, updates, documents, supporters, relatedCampaigns, isSaved } = data;
  const pct = calculateProgress(campaign.raisedAmountInr, campaign.targetAmountInr);
  const daysLeft = calculateDaysRemaining(campaign.deadlineDate);
  const remainingGoal = Math.max(0, campaign.targetAmountInr - campaign.raisedAmountInr);

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {/* Top Metadata & Title */}
        <div className="space-y-4 max-w-4xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#292D29]/75">
            <Link to="/explore" className="text-[#183D32] font-medium hover:underline">
              Explore Campaigns
            </Link>
            <span aria-hidden="true">/</span>
            <span>{campaign.categoryName}</span>
            {campaign.verificationBadge && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#183D32]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Student &amp; Institution
                </span>
              </>
            )}
            {campaign.isDemoData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#D77B4A]">Sample Data</span>
              </>
            )}
          </div>

          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold text-[#292D29] leading-tight">
            {campaign.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 text-sm text-[#292D29]/80">
            <span>
              Led by <strong className="text-[#292D29]">{campaign.studentName}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{campaign.institutionName}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#183D32]" />
              {campaign.location}
            </span>
          </div>
        </div>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Narrative & Transparency Evidence */}
          <div className="lg:col-span-8 space-y-10">
            <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#DED5C5] bg-white">
              <SafeImage
                src={campaign.coverImageUrl}
                alt={campaign.title}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Student Story */}
            <section className="bg-white border border-[#DED5C5] rounded-xl p-6 sm:p-8 space-y-5">
              <h2 className="font-editorial text-2xl font-bold text-[#292D29]">
                Student Story &amp; Academic Objective
              </h2>
              <p className="text-base font-medium text-[#183D32] leading-relaxed">
                {campaign.shortDescription}
              </p>
              <div className="space-y-4 text-sm sm:text-base text-[#292D29]/85 leading-relaxed whitespace-pre-line">
                {campaign.detailedStory}
              </div>
              <div className="pt-4 border-t border-[#DED5C5] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-[#292D29]/60">Course &amp; Year</div>
                  <div className="font-medium text-[#292D29] mt-0.5">
                    {campaign.course} ({campaign.academicYear})
                  </div>
                </div>
                <div>
                  <div className="text-[#292D29]/60">Department</div>
                  <div className="font-medium text-[#292D29] mt-0.5">{campaign.department}</div>
                </div>
                <div>
                  <div className="text-[#292D29]/60">Estimated Completion</div>
                  <div className="font-medium text-[#292D29] mt-0.5 tabular-nums">
                    {formatShortDate(campaign.estimatedCompletionDate)}
                  </div>
                </div>
              </div>
            </section>

            {/* Financial Transparency Ledger */}
            <section className="bg-white border border-[#DED5C5] rounded-xl p-6 sm:p-8 space-y-5">
              <div className="space-y-1">
                <h2 className="font-editorial text-2xl font-bold text-[#292D29]">
                  Fund Flow &amp; Budget Breakdown
                </h2>
                <p className="text-xs text-[#292D29]/70">
                  Clear separation between pledged/raised totals, payment-provider verified
                  collections, and milestone disbursements.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg text-xs">
                <div>
                  <div className="text-[#292D29]/65">Money Raised</div>
                  <div className="text-base font-bold text-[#183D32] tabular-nums mt-0.5">
                    {formatInr(campaign.raisedAmountInr)}
                  </div>
                </div>
                <div>
                  <div className="text-[#292D29]/65">Verified Processed</div>
                  <div className="text-base font-bold text-[#292D29] tabular-nums mt-0.5">
                    {formatInr(campaign.processedAmountInr)}
                  </div>
                </div>
                <div>
                  <div className="text-[#292D29]/65">Disbursed</div>
                  <div className="text-base font-bold text-[#292D29] tabular-nums mt-0.5">
                    {formatInr(campaign.disbursedAmountInr)}
                  </div>
                </div>
                <div>
                  <div className="text-[#292D29]/65">Remaining Needed</div>
                  <div className="text-base font-bold text-[#D77B4A] tabular-nums mt-0.5">
                    {formatInr(remainingGoal)}
                  </div>
                </div>
              </div>

              {campaign.budgetBreakdown && campaign.budgetBreakdown.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#DED5C5] text-left text-xs text-[#292D29]/65">
                        <th className="py-2.5 pr-4 font-medium">Itemized Allocation</th>
                        <th className="py-2.5 pr-4 font-medium">Notes</th>
                        <th className="py-2.5 text-right font-medium">Estimated Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DED5C5]/60">
                      {campaign.budgetBreakdown.map((b, i) => (
                        <tr key={i}>
                          <td className="py-3 pr-4 font-medium text-[#292D29]">{b.item}</td>
                          <td className="py-3 pr-4 text-xs text-[#292D29]/70">{b.notes || '—'}</td>
                          <td className="py-3 text-right font-mono tabular-nums text-[#183D32] font-medium">
                            {formatInr(b.amountInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Milestones & Student Updates */}
            <section className="bg-white border border-[#DED5C5] rounded-xl p-6 sm:p-8 space-y-6">
              <h2 className="font-editorial text-2xl font-bold text-[#292D29]">
                Funding Milestones &amp; Progress Timeline
              </h2>

              {milestones.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-[#292D29]/70">Project Milestones</h3>
                  <div className="divide-y divide-[#DED5C5]/70 border border-[#DED5C5] rounded-lg">
                    {milestones.map((m) => (
                      <div key={m.id} className="p-4 flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            {m.status === 'completed' ? (
                              <CheckCircle2 className="w-4 h-4 text-[#183D32] shrink-0" />
                            ) : (
                              <Clock className="w-4 h-4 text-[#D77B4A] shrink-0" />
                            )}
                            <span className="font-semibold text-sm text-[#292D29]">{m.title}</span>
                          </div>
                          <p className="text-xs text-[#292D29]/75 pl-6">{m.description}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-mono tabular-nums font-semibold text-[#183D32]">
                            {formatInr(m.targetAmountInr)}
                          </div>
                          <div className="text-xs text-[#292D29]/60">
                            {formatStatusLabel(m.status)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-semibold text-[#292D29]/70">
                  Student Progress Updates ({updates.length})
                </h3>
                {updates.length === 0 ? (
                  <p className="text-sm text-[#292D29]/65">
                    No milestone updates have been published yet. Supporters receive automatic
                    notifications when the student posts progress.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {updates.map((u) => (
                      <div
                        key={u.id}
                        className="p-5 bg-[#F5F1E8]/60 border border-[#DED5C5] rounded-lg space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#292D29]/65">
                          <span className="font-semibold text-[#183D32]">
                            {formatStatusLabel(u.updateType)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatShortDate(u.createdAt)}</span>
                        </div>
                        <h4 className="font-semibold text-base text-[#292D29]">{u.title}</h4>
                        <p className="text-sm text-[#292D29]/80 leading-relaxed">{u.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Verification Records & Supporters */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
                <h3 className="font-editorial text-xl font-bold text-[#292D29]">
                  Verification Records
                </h3>
                <p className="text-xs text-[#292D29]/70">
                  Private identification files are stored securely for administrator audit only.
                </p>
                {documents.length === 0 ? (
                  <p className="text-xs text-[#292D29]/60">No public document summaries listed.</p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center justify-between gap-2 py-2 border-b border-[#DED5C5]/60 last:border-0"
                      >
                        <span className="flex items-center gap-2 text-[#292D29] truncate">
                          <FileCheck className="w-4 h-4 text-[#183D32] shrink-0" />
                          <span className="truncate">{formatStatusLabel(doc.docType)}</span>
                        </span>
                        <span className="font-medium text-[#183D32] shrink-0">
                          {doc.verifiedByAdmin ? 'Admin Verified' : 'Submitted'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
                <h3 className="font-editorial text-xl font-bold text-[#292D29]">
                  Recent Supporters ({campaign.supporterCount})
                </h3>
                {supporters.length === 0 ? (
                  <p className="text-xs text-[#292D29]/65">
                    Be the first supporter to back this student&apos;s journey.
                  </p>
                ) : (
                  <ul className="space-y-3 text-xs">
                    {supporters.slice(0, 6).map((s) => (
                      <li
                        key={s.id}
                        className="pb-2.5 border-b border-[#DED5C5]/60 last:border-0 space-y-1"
                      >
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold text-[#292D29]">{s.donorName}</span>
                          <span className="font-mono font-semibold text-[#183D32] tabular-nums">
                            {formatInr(s.amountInr)}
                          </span>
                        </div>
                        {s.message && (
                          <p className="text-[#292D29]/75 italic">&ldquo;{s.message}&rdquo;</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>

          {/* Sticky Right Donation Panel */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-5">
              <div>
                <div className="font-editorial text-3xl font-bold text-[#183D32] tabular-nums">
                  {formatInr(campaign.raisedAmountInr)}
                </div>
                <div className="text-xs text-[#292D29]/70 mt-1 tabular-nums">
                  raised of {formatInr(campaign.targetAmountInr)} goal ({pct}%)
                </div>
              </div>

              <div className="w-full h-2 bg-[#DED5C5]/70 rounded-full overflow-hidden">
                <div className="h-full bg-[#183D32]" style={{ width: `${pct}%` }} />
              </div>

              <div className="grid grid-cols-2 gap-4 py-3 border-y border-[#DED5C5]/70 text-xs">
                <div>
                  <div className="text-[#292D29]/60">Supporters</div>
                  <div className="font-semibold text-base text-[#292D29] tabular-nums">
                    {campaign.supporterCount}
                  </div>
                </div>
                <div>
                  <div className="text-[#292D29]/60">Status</div>
                  <div className="font-semibold text-base text-[#292D29] tabular-nums">
                    {campaign.status === 'completed'
                      ? 'Goal Reached'
                      : daysLeft !== null
                        ? `${daysLeft} days left`
                        : 'Active'}
                  </div>
                </div>
              </div>

              {campaign.status === 'active' ? (
                <button
                  type="button"
                  onClick={() => setDonateOpen(true)}
                  className="w-full py-3.5 px-5 bg-[#D77B4A] hover:bg-[#BD6436] text-white font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                >
                  Support This Campaign
                </button>
              ) : (
                <div className="p-3 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg text-xs text-center font-medium text-[#183D32]">
                  Status: {formatStatusLabel(campaign.status)}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {profile ? (
                  <button
                    type="button"
                    disabled={savingFav}
                    onClick={handleToggleSave}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-[#183D32] text-white border-[#183D32]'
                        : 'bg-[#F5F1E8] text-[#292D29] border-[#DED5C5] hover:border-[#183D32]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{isSaved ? 'Saved' : 'Save Cause'}</span>
                  </button>
                ) : (
                  <Link
                    to="/auth"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium rounded-lg border border-[#DED5C5] bg-[#F5F1E8] text-[#292D29]"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Sign in to Save</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => setShareOpen(!shareOpen)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium rounded-lg border border-[#DED5C5] bg-white hover:bg-[#F5F1E8] text-[#292D29] cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share &amp; QR</span>
                </button>
              </div>

              {shareOpen && (
                <div className="p-4 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg space-y-3 text-center">
                  <div className="bg-white p-3 inline-block rounded-lg border border-[#DED5C5]">
                    <QRCodeSVG value={shareUrl} size={120} fgColor="#183D32" />
                  </div>
                  <p className="text-xs text-[#292D29]/75">
                    Scan QR code or copy link to share this student&apos;s campaign.
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-white border border-[#DED5C5] rounded text-xs font-medium text-[#183D32] cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Link Copied' : 'Copy Campaign URL'}</span>
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[#DED5C5]/70 flex items-center justify-between text-xs text-[#292D29]/65">
                <span>Razorpay Test Mode</span>
                <button
                  type="button"
                  onClick={() => setReportOpen(!reportOpen)}
                  className="inline-flex items-center gap-1 hover:text-[#D77B4A] cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report Campaign</span>
                </button>
              </div>

              {reportOpen && (
                <form
                  onSubmit={handleReportSubmit}
                  className="p-4 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg space-y-3 text-xs"
                >
                  <div className="font-semibold text-[#292D29]">Report a Concern</div>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full p-2 border border-[#DED5C5] rounded bg-white"
                  >
                    <option>Misleading financial or academic claims</option>
                    <option>Suspected duplicate or fraudulent campaign</option>
                    <option>Inappropriate content</option>
                  </select>
                  <textarea
                    required
                    minLength={10}
                    rows={2}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Provide specific details for our Trust & Safety team..."
                    className="w-full p-2 border border-[#DED5C5] rounded bg-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 bg-[#292D29] text-white rounded font-medium cursor-pointer"
                  >
                    Submit Report
                  </button>
                  {reportMsg && <p className="text-[#183D32] font-medium">{reportMsg}</p>}
                </form>
              )}
            </div>
          </aside>
        </div>

        {/* Related Campaigns */}
        {relatedCampaigns.length > 0 && (
          <section className="pt-10 border-t border-[#DED5C5] space-y-6">
            <h2 className="font-editorial text-2xl font-bold text-[#292D29]">
              Related Student Campaigns
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedCampaigns.map((rc) => (
                <CampaignCard key={rc.id} campaign={rc} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Fixed Contribution Strip (Compact <= 10% viewport) */}
      {campaign.status === 'active' && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DED5C5] px-4 py-3 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-[#183D32] tabular-nums">
              {formatInr(campaign.raisedAmountInr)}
            </div>
            <div className="text-[11px] text-[#292D29]/70 tabular-nums">
              of {formatInr(campaign.targetAmountInr)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDonateOpen(true)}
            className="px-5 py-2.5 bg-[#D77B4A] text-white text-sm font-semibold rounded-lg whitespace-nowrap"
          >
            Support Now
          </button>
        </div>
      )}

      <RazorpayCheckoutModal
        campaignId={campaign.id}
        campaignTitle={campaign.title}
        studentName={campaign.studentName}
        isOpen={donateOpen}
        onClose={() => setDonateOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['campaign-detail', slug] });
          queryClient.invalidateQueries({ queryKey: ['platform-stats'] });
        }}
      />
    </PublicLayout>
  );
};
