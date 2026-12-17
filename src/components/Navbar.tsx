import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export const Navbar: React.FC = () => {
  const { profile, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const dashboardPath =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'student'
        ? '/student'
        : '/donor';

  const handleHashLink = (hash: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }
    const id = hash.replace('#', '');
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F5F1E8]/95 backdrop-blur-sm border-b border-[#DED5C5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="font-editorial text-2xl font-bold tracking-tight text-[#183D32] whitespace-nowrap shrink-0"
        >
          CampusCause
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#292D29]/85"
        >
          <Link
            to="/explore"
            className="hover:text-[#183D32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Explore Campaigns
          </Link>
          <button
            type="button"
            onClick={() => handleHashLink('#how-it-works')}
            className="hover:text-[#183D32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleHashLink('#success-stories')}
            className="hover:text-[#183D32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Success Stories
          </button>
          <button
            type="button"
            onClick={() => handleHashLink('#transparency')}
            className="hover:text-[#183D32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            About Us
          </button>
        </nav>

        {/* Zone 3: Primary Action & Auth */}
        <div className="hidden md:flex items-center gap-4 shrink-0">
          {profile ? (
            <>
              <Link
                to={dashboardPath}
                className="text-sm font-medium text-[#183D32] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                {profile.role === 'admin'
                  ? 'Admin Console'
                  : profile.role === 'student'
                    ? 'Student Dashboard'
                    : 'Donor Dashboard'}
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="px-4 py-2 text-sm font-medium text-[#292D29] border border-[#DED5C5] bg-white hover:bg-[#DED5C5]/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="text-sm font-medium text-[#292D29] hover:text-[#183D32] whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=register&role=student"
                className="px-4 py-2 text-sm font-medium text-white bg-[#183D32] hover:bg-[#112C24] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Start a Campaign
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle Menu"
          className="md:hidden p-2 text-[#292D29] rounded-lg hover:bg-[#DED5C5]/40 cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#DED5C5] bg-[#F5F1E8] px-4 py-4 space-y-3">
          <Link
            to="/explore"
            onClick={() => setMobileOpen(false)}
            className="block py-2 text-sm font-medium text-[#292D29]"
          >
            Explore Campaigns
          </Link>
          <button
            type="button"
            onClick={() => handleHashLink('#how-it-works')}
            className="block w-full text-left py-2 text-sm font-medium text-[#292D29]"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleHashLink('#success-stories')}
            className="block w-full text-left py-2 text-sm font-medium text-[#292D29]"
          >
            Success Stories
          </button>
          <button
            type="button"
            onClick={() => handleHashLink('#transparency')}
            className="block w-full text-left py-2 text-sm font-medium text-[#292D29]"
          >
            About Us
          </button>
          <div className="pt-3 border-t border-[#DED5C5] flex flex-col gap-2">
            {profile ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2.5 px-4 text-sm font-medium text-white bg-[#183D32] rounded-lg"
                >
                  Open Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="w-full py-2.5 px-4 text-sm font-medium text-[#292D29] border border-[#DED5C5] bg-white rounded-lg"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2.5 px-4 text-sm font-medium text-[#292D29] border border-[#DED5C5] bg-white rounded-lg"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=register&role=student"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2.5 px-4 text-sm font-medium text-white bg-[#183D32] rounded-lg"
                >
                  Start a Campaign
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
