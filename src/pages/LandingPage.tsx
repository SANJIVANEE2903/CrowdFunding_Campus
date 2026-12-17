import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, ShieldCheck, FileText, Milestone } from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { PublicLayout } from '../layouts/PublicLayout.tsx';
import { apiRequest } from '../services/api.ts';
import type { CampaignSummary, CategoryItem, PlatformStats } from '../types/index.ts';
import { formatInr } from '../utils/format.ts';

export const LandingPage: React.FC = () => {
  const { data: statsData } = useQuery({
    queryKey: ['platform-stats'],
    queryFn: () => apiRequest<PlatformStats>('/platform-stats'),
  });

  const { data: featuredData, isLoading: loadingFeatured } = useQuery({
    queryKey: ['featured-campaigns'],
    queryFn: () => apiRequest<{ campaigns: CampaignSummary[] }>('/campaigns?featured=true&limit=6'),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: CategoryItem[] }>('/categories'),
  });

  const { data: storiesData } = useQuery({
    queryKey: ['success-stories'],
    queryFn: () => apiRequest<{ campaigns: CampaignSummary[] }>('/campaigns?successStory=true&limit=3'),
  });

  const featured = featuredData?.campaigns || [];
  const categories = categoriesData?.categories || [];
  const stories = storiesData?.campaigns || [];

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-[#183D32] tracking-wide">
              CampusCause · Student Crowdfunding Ecosystem
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#292D29] leading-[1.1] tracking-tight">
              Big Dreams Deserve a Chance.
            </h1>
            <p className="text-base sm:text-lg text-[#292D29]/80 leading-relaxed max-w-xl">
              Every student has the potential to create something extraordinary. Help turn their
              ideas, ambitions and educational dreams into reality.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#183D32] hover:bg-[#112C24] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explore Campaigns</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                to="/auth?mode=register&role=student"
                className="inline-flex items-center px-6 py-3.5 bg-white hover:bg-[#DED5C5]/30 text-[#183D32] border border-[#DED5C5] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Start Your Campaign
              </Link>
            </div>
            <p className="text-xs text-[#292D29]/65 pt-2">
              Every campaign undergoes academic identity & institution review before going live.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] lg:min-h-[460px] rounded-xl overflow-hidden border border-[#DED5C5] bg-white">
              <SafeImage
                src="/src/assets/images/hero_campus_innovation_1797513382733.jpg"
                alt="University engineering students collaborating on a solar rover prototype in a sunlit fabrication workshop"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Impact Statistics Strip */}
        <div className="mt-12 bg-white border border-[#DED5C5] rounded-xl p-6 sm:p-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div className="space-y-1">
              <div className="text-xs text-[#292D29]/65">Total Funds Raised</div>
              <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#183D32] tabular-nums">
                {statsData ? formatInr(statsData.totalFundsRaisedInr) : '₹8,38,000'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-[#292D29]/65">Students Supported</div>
              <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#183D32] tabular-nums">
                {statsData ? statsData.studentsSupported : 6}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-[#292D29]/65">Successful Campaigns</div>
              <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#183D32] tabular-nums">
                {statsData ? statsData.successfulCampaigns : 1}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-[#292D29]/65">Active Supporters</div>
              <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#183D32] tabular-nums">
                {statsData ? statsData.activeSupporters : 287}
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#DED5C5]/70 flex flex-wrap items-center justify-between gap-2 text-xs text-[#292D29]/65">
            <span>
              Demonstration Data Notice: Seeded sample statistics & campaigns are clearly marked
              as Sample Data until live community activity replaces them.
            </span>
            <span className="font-mono text-[#183D32]">Test Payment Sandbox Active</span>
          </div>
        </div>
      </section>

      {/* Featured Campaigns */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-[#DED5C5]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-[#D77B4A]">Featured Student Causes</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#292D29]">
              Small Contributions. Extraordinary Possibilities.
            </h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#183D32] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            <span>Browse All Campaigns</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loadingFeatured ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-[440px] bg-white border border-[#DED5C5] rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.slice(0, 6).map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} />
            ))}
          </div>
        )}
      </section>

      {/* Explore by Category */}
      <section className="bg-white border-y border-[#DED5C5] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 space-y-2">
            <p className="text-xs font-semibold text-[#183D32]">Academic Focus Areas</p>
            <h2 className="font-editorial text-3xl font-bold text-[#292D29]">
              Explore by Category
            </h2>
            <p className="text-sm text-[#292D29]/75">
              From tuition assistance and emergency support to clean energy research and robotics
              competitions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {categories.map((cat, idx) => (
              <Link
                key={cat.id}
                to={`/explore?category=${cat.slug}`}
                className="group p-6 bg-[#F5F1E8]/60 hover:bg-[#F5F1E8] border border-[#DED5C5] rounded-xl transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#292D29]/60 mb-3">
                    <span className="font-mono">0{idx + 1}.</span>
                    <span className="tabular-nums">
                      {cat.campaignCount ?? 0} active
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl font-semibold text-[#183D32] mb-2">
                    {cat.name}
                  </h3>
                  <p className="text-sm text-[#292D29]/75 leading-relaxed">{cat.description}</p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#183D32] group-hover:translate-x-0.5 transition-transform">
                  <span>View {cat.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-12 space-y-2">
          <p className="text-xs font-semibold text-[#D77B4A]">Verification & Funding Workflow</p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#292D29]">
            How CampusCause Works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-7 bg-white border border-[#DED5C5] rounded-xl space-y-4">
            <div className="text-sm font-mono font-semibold text-[#183D32]">01.</div>
            <h3 className="font-editorial text-xl font-semibold text-[#292D29]">
              Students create and submit their campaigns.
            </h3>
            <p className="text-sm text-[#292D29]/75 leading-relaxed">
              Students outline their academic goal, itemize a transparent budget breakdown, define
              milestones, and upload institutional ID and bonafide verification records.
            </p>
          </div>
          <div className="p-7 bg-white border border-[#DED5C5] rounded-xl space-y-4">
            <div className="text-sm font-mono font-semibold text-[#183D32]">02.</div>
            <h3 className="font-editorial text-xl font-semibold text-[#292D29]">
              CampusCause verifies campaign information.
            </h3>
            <p className="text-sm text-[#292D29]/75 leading-relaxed">
              Human reviewers inspect academic credentials, institution enrollment, and itemized
              budgets before granting the Verified Student badge and publishing the campaign.
            </p>
          </div>
          <div className="p-7 bg-white border border-[#DED5C5] rounded-xl space-y-4">
            <div className="text-sm font-mono font-semibold text-[#183D32]">03.</div>
            <h3 className="font-editorial text-xl font-semibold text-[#292D29]">
              Supporters contribute and follow their progress.
            </h3>
            <p className="text-sm text-[#292D29]/75 leading-relaxed">
              Donors and alumni contribute securely, receive verified receipts, and get real-time
              updates as students purchase equipment, build prototypes, and reach milestones.
            </p>
          </div>
        </div>
      </section>

      {/* Student Success Stories */}
      <section id="success-stories" className="bg-white border-y border-[#DED5C5] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 space-y-2">
            <p className="text-xs font-semibold text-[#183D32]">Completed Outcomes</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#292D29]">
              Student Success Stories
            </h2>
          </div>

          {stories.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#F5F1E8] border border-[#DED5C5] rounded-xl overflow-hidden">
              <div className="lg:col-span-6 min-h-[300px]">
                <SafeImage
                  src={stories[0].coverImageUrl}
                  alt={stories[0].title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center space-y-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#292D29]/70">
                  <span className="font-semibold text-[#183D32]">Completed Outcome</span>
                  <span aria-hidden="true">·</span>
                  <span>{stories[0].institutionName}</span>
                  {stories[0].isDemoData && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D77B4A] font-medium">Sample Data</span>
                    </>
                  )}
                </div>
                <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-[#292D29]">
                  {stories[0].title}
                </h3>
                <p className="text-sm sm:text-base text-[#292D29]/80 leading-relaxed">
                  {stories[0].outcomeSummary || stories[0].shortDescription}
                </p>
                <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#DED5C5]">
                  <div>
                    <div className="text-xs text-[#292D29]/60">Funded</div>
                    <div className="font-semibold text-[#183D32] tabular-nums">
                      {formatInr(stories[0].raisedAmountInr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#292D29]/60">Supporters</div>
                    <div className="font-semibold text-[#292D29] tabular-nums">
                      {stories[0].supporterCount} donors
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#292D29]/60">Student Lead</div>
                    <div className="font-semibold text-[#292D29] truncate">
                      {stories[0].studentName}
                    </div>
                  </div>
                </div>
                <div>
                  <Link
                    to={`/campaigns/${stories[0].slug}`}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#183D32] hover:underline underline-offset-4"
                  >
                    <span>Read Full Outcome & Evidence</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Transparency Section */}
      <section id="transparency" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-[#D77B4A]">Trust & Accountability</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#292D29]">
              Every Contribution Should Make a Difference.
            </h2>
            <p className="text-base text-[#292D29]/80 leading-relaxed">
              CampusCause separates pledged donations, payment-provider verified processing, and
              milestone disbursements so supporters never have to guess where funds go.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="p-6 bg-white border border-[#DED5C5] rounded-xl space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#183D32]" />
              <h3 className="font-semibold text-[#292D29]">Academic Verification</h3>
              <p className="text-sm text-[#292D29]/75 leading-relaxed">
                Student IDs and institutional bonafide certificates are reviewed manually by our
                administrators before any campaign accepts contributions.
              </p>
            </div>
            <div className="p-6 bg-white border border-[#DED5C5] rounded-xl space-y-2">
              <FileText className="w-5 h-5 text-[#183D32]" />
              <h3 className="font-semibold text-[#292D29]">Itemized Budget Ledger</h3>
              <p className="text-sm text-[#292D29]/75 leading-relaxed">
                Every campaign publishes an itemized breakdown of equipment, tuition, or travel costs
                alongside funding milestones.
              </p>
            </div>
            <div className="p-6 bg-white border border-[#DED5C5] rounded-xl space-y-2">
              <Milestone className="w-5 h-5 text-[#183D32]" />
              <h3 className="font-semibold text-[#292D29]">Progress Evidence</h3>
              <p className="text-sm text-[#292D29]/75 leading-relaxed">
                Students post timestamped updates for equipment purchases, prototypes, and research
                outcomes directly to supporters.
              </p>
            </div>
            <div className="p-6 bg-white border border-[#DED5C5] rounded-xl space-y-2">
              <CheckCircle2 className="w-5 h-5 text-[#183D32]" />
              <h3 className="font-semibold text-[#292D29]">Verified Payment Receipts</h3>
              <p className="text-sm text-[#292D29]/75 leading-relaxed">
                Donations are confirmed exclusively via server-side payment signature verification,
                with downloadable cryptographic receipts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="bg-[#183D32] text-white rounded-xl p-8 sm:p-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold">
              Your Support Could Be Someone&apos;s Turning Point.
            </h2>
            <p className="text-sm sm:text-base text-[#F5F1E8]/85">
              Join alumni, educators, and donors backing verified student breakthroughs across India
              and beyond.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Link
              to="/explore"
              className="px-6 py-3.5 bg-[#D77B4A] hover:bg-[#BD6436] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Support a Student
            </Link>
            <Link
              to="/auth?mode=register&role=student"
              className="px-6 py-3.5 bg-white text-[#183D32] hover:bg-[#F5F1E8] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Start Fundraising
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
