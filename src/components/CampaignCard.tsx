import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';
import type { CampaignSummary } from '../types/index.ts';
import {
  calculateDaysRemaining,
  calculateProgress,
  formatInr,
} from '../utils/format.ts';
import { SafeImage } from './SafeImage.tsx';

interface CampaignCardProps {
  campaign: CampaignSummary;
}

export const CampaignCard: React.FC<CampaignCardProps> = ({ campaign }) => {
  const pct = calculateProgress(campaign.raisedAmountInr, campaign.targetAmountInr);
  const daysLeft = calculateDaysRemaining(campaign.deadlineDate);

  return (
    <article className="group bg-white border border-[#DED5C5] rounded-xl overflow-hidden flex flex-col transition-shadow duration-200 hover:shadow-md">
      <Link to={`/campaigns/${campaign.slug}`} className="block relative aspect-[4/3] overflow-hidden bg-[#DED5C5]/30">
        <SafeImage
          src={campaign.coverImageUrl}
          alt={campaign.title}
          fallbackTitle={campaign.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </Link>

      <div className="p-6 flex-1 flex flex-col">
        {/* Zero-Pill Metadata Line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#292D29]/70 mb-2.5">
          <span className="font-medium text-[#183D32]">{campaign.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[160px]">{campaign.institutionShortName || campaign.institutionName}</span>
          {campaign.verificationBadge && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#183D32] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                Verified
              </span>
            </>
          )}
          {campaign.isDemoData && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#D77B4A] font-medium">Sample Data</span>
            </>
          )}
        </div>

        <Link to={`/campaigns/${campaign.slug}`} className="block mb-2">
          <h3 className="font-editorial text-xl font-semibold text-[#292D29] leading-snug group-hover:text-[#183D32] transition-colors line-clamp-2">
            {campaign.title}
          </h3>
        </Link>

        <p className="text-sm text-[#292D29]/75 line-clamp-2 mb-5 leading-relaxed">
          {campaign.shortDescription}
        </p>

        <div className="mt-auto pt-4 border-t border-[#DED5C5]/70 space-y-3">
          <div className="flex items-baseline justify-between gap-2 text-xs text-[#292D29]/70">
            <span>By {campaign.studentName}</span>
            <span className="tabular-nums font-mono text-[#183D32] font-medium">{pct}% funded</span>
          </div>

          <div className="w-full h-1.5 bg-[#DED5C5]/70 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#183D32] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <div>
              <div className="text-[#292D29]/60">Raised</div>
              <div className="font-semibold text-[#292D29] tabular-nums">
                {formatInr(campaign.raisedAmountInr)}
              </div>
            </div>
            <div>
              <div className="text-[#292D29]/60">Goal</div>
              <div className="font-medium text-[#292D29] tabular-nums">
                {formatInr(campaign.targetAmountInr)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[#292D29]/60">
                {campaign.status === 'completed' ? 'Outcome' : 'Supporters'}
              </div>
              <div className="font-medium text-[#292D29] tabular-nums">
                {campaign.status === 'completed'
                  ? `${campaign.supporterCount} donors`
                  : daysLeft !== null
                    ? `${campaign.supporterCount} · ${daysLeft}d left`
                    : `${campaign.supporterCount}`}
              </div>
            </div>
          </div>

          <div className="pt-2">
            <Link
              to={`/campaigns/${campaign.slug}`}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-sm font-medium text-[#183D32] bg-[#F5F1E8] hover:bg-[#183D32] hover:text-white border border-[#DED5C5] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>View Campaign</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
};
