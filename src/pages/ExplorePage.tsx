import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Sparkles, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard.tsx';
import { PublicLayout } from '../layouts/PublicLayout.tsx';
import { apiRequest } from '../services/api.ts';
import type { CampaignSummary, CategoryItem, InstitutionItem } from '../types/index.ts';
import { formatInr } from '../utils/format.ts';

interface AiRecommendation {
  id: number;
  slug: string;
  title: string;
  categoryName: string;
  institutionName: string;
  raisedAmountInr: number;
  targetAmountInr: number;
  reason: string;
}

export const ExplorePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [institution, setInstitution] = useState(searchParams.get('institution') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [progress, setProgress] = useState(searchParams.get('progress') || '');
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get('verified') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'most_supported');
  const [page, setPage] = useState(1);

  // AI Smart Discovery state
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResults, setAiResults] = useState<AiRecommendation[] | null>(null);

  useEffect(() => {
    const catParam = searchParams.get('category');
    if (catParam) setCategory(catParam);
  }, [searchParams]);

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: CategoryItem[] }>('/categories'),
  });

  const { data: institutionsData } = useQuery({
    queryKey: ['institutions'],
    queryFn: () => apiRequest<{ institutions: InstitutionItem[] }>('/institutions'),
  });

  const queryString = new URLSearchParams({
    ...(keyword.trim() ? { q: keyword.trim() } : {}),
    ...(category && category !== 'all' ? { category } : {}),
    ...(institution ? { institution } : {}),
    ...(location.trim() ? { location: location.trim() } : {}),
    ...(progress ? { progress } : {}),
    ...(verifiedOnly ? { verified: 'true' } : {}),
    sort,
    page: String(page),
    limit: '9',
  }).toString();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['explore-campaigns', queryString],
    queryFn: () =>
      apiRequest<{
        campaigns: CampaignSummary[];
        pagination: { page: number; total: number; totalPages: number };
      }>(`/campaigns?${queryString}`),
  });

  const handleAiDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiQuery.trim().length < 3) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await apiRequest<{ recommendations: AiRecommendation[] }>('/ai/recommendations', {
        method: 'POST',
        body: JSON.stringify({ interest: aiQuery.trim() }),
      });
      setAiResults(res.recommendations);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate recommendations.');
    } finally {
      setAiLoading(false);
    }
  };

  const resetFilters = () => {
    setKeyword('');
    setCategory('all');
    setInstitution('');
    setLocation('');
    setProgress('');
    setVerifiedOnly(false);
    setSort('most_supported');
    setPage(1);
    setSearchParams({});
  };

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Header */}
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold text-[#D77B4A]">Verified Student Causes</p>
          <h1 className="font-editorial text-4xl font-bold text-[#292D29]">
            Explore Student Campaigns
          </h1>
          <p className="text-base text-[#292D29]/75">
            Search verified engineering builds, research initiatives, tuition funds, and competition
            teams across universities.
          </p>
        </div>

        {/* Smart AI Discovery Bar */}
        <div className="bg-white border border-[#DED5C5] rounded-xl p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#183D32]">
                <Sparkles className="w-4 h-4 text-[#D77B4A]" />
                <span>Smart Cause Discovery</span>
              </div>
              <p className="text-xs text-[#292D29]/70">
                Describe what you want to support (e.g. &ldquo;solar farming sensors or rural
                healthcare&rdquo;) and get tailored matches.
              </p>
            </div>
            <form onSubmit={handleAiDiscover} className="flex-1 max-w-xl flex gap-2">
              <input
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="Describe a field, goal, or cause..."
                className="flex-1 px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
              />
              <button
                type="submit"
                disabled={aiLoading}
                className="px-4 py-2 bg-[#183D32] hover:bg-[#112C24] text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {aiLoading ? 'Matching...' : 'Find Matches'}
              </button>
            </form>
          </div>

          {aiError && <p className="text-xs text-[#D77B4A]">{aiError}</p>}

          {aiResults && (
            <div className="pt-4 border-t border-[#DED5C5] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#183D32]">
                  Recommended Matches ({aiResults.length})
                </span>
                <button
                  type="button"
                  onClick={() => setAiResults(null)}
                  className="text-xs text-[#292D29]/65 hover:underline cursor-pointer"
                >
                  Clear recommendations
                </button>
              </div>
              {aiResults.length === 0 ? (
                <p className="text-xs text-[#292D29]/70">
                  No direct matches found. Try broader keywords or browse the filters below.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {aiResults.map((rec) => (
                    <Link
                      key={rec.id}
                      to={`/campaigns/${rec.slug}`}
                      className="p-4 bg-[#F5F1E8]/70 hover:bg-[#F5F1E8] border border-[#DED5C5] rounded-lg space-y-2 transition-colors"
                    >
                      <div className="text-xs text-[#183D32] font-medium">
                        {rec.categoryName} · {rec.institutionName}
                      </div>
                      <div className="font-semibold text-sm text-[#292D29] line-clamp-2">
                        {rec.title}
                      </div>
                      <p className="text-xs text-[#292D29]/75">{rec.reason}</p>
                      <div className="text-xs font-mono text-[#183D32] flex items-center gap-1 pt-1">
                        <span>{formatInr(rec.raisedAmountInr)} raised</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search & Multi-Facet Filter Bar */}
        <div className="bg-white border border-[#DED5C5] rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-[#292D29]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, student, or keyword..."
                className="w-full pl-9 pr-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by category"
                className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white focus:outline-none focus:border-[#183D32]"
              >
                <option value="all">All Categories</option>
                {categoriesData?.categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={institution}
                onChange={(e) => {
                  setInstitution(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by institution"
                className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white focus:outline-none focus:border-[#183D32]"
              >
                <option value="">All Institutions</option>
                {institutionsData?.institutions.map((inst) => (
                  <option key={inst.id} value={inst.name}>
                    {inst.shortName}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <input
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setPage(1);
                }}
                placeholder="City / State..."
                aria-label="Filter by location"
                className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort campaigns"
                className="w-full px-3 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white focus:outline-none focus:border-[#183D32]"
              >
                <option value="most_supported">Most Supported</option>
                <option value="newest">Newest First</option>
                <option value="ending_soon">Ending Soon</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#DED5C5]/60 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#292D29]/60" />
                <span className="text-[#292D29]/70">Progress:</span>
                <select
                  value={progress}
                  onChange={(e) => {
                    setProgress(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by funding progress"
                  className="px-2.5 py-1 border border-[#DED5C5] rounded bg-white"
                >
                  <option value="">Any Progress</option>
                  <option value="under25">Under 25% funded</option>
                  <option value="25to75">25% – 75% funded</option>
                  <option value="over75">Over 75% funded</option>
                  <option value="completed">Completed (100%)</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer text-[#292D29]">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => {
                    setVerifiedOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="accent-[#183D32]"
                />
                <span>Verified Badge Only</span>
              </label>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-[#292D29]/65 tabular-nums">
                {data?.pagination.total ?? 0} campaigns found
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-[#183D32] font-medium hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          </div>
        </div>

        {/* Results Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-[440px] bg-white border border-[#DED5C5] rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 bg-white border border-[#DED5C5] rounded-xl text-center space-y-2">
            <p className="text-sm font-medium text-[#D77B4A]">
              {error instanceof Error ? error.message : 'Unable to load campaigns.'}
            </p>
          </div>
        ) : data && data.campaigns.length === 0 ? (
          <div className="p-12 bg-white border border-[#DED5C5] rounded-xl text-center space-y-4">
            <h3 className="font-editorial text-2xl font-semibold text-[#292D29]">
              No campaigns match these filters
            </h3>
            <p className="text-sm text-[#292D29]/75 max-w-md mx-auto">
              Try clearing your search keyword or broadening the category and progress filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 bg-[#183D32] text-white text-sm font-medium rounded-lg cursor-pointer"
            >
              Show All Campaigns
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {data?.campaigns.map((camp) => (
                <CampaignCard key={camp.id} campaign={camp} />
              ))}
            </div>

            {data && data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 text-sm border border-[#DED5C5] bg-white rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-sm text-[#292D29]/75 tabular-nums">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-4 py-2 text-sm border border-[#DED5C5] bg-white rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </PublicLayout>
  );
};
