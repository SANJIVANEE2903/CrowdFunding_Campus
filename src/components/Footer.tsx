import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#183D32] text-[#F5F1E8] border-t border-[#112C24]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/15">
          <div className="md:col-span-5 space-y-4">
            <Link to="/" className="font-editorial text-2xl font-bold text-white inline-block">
              CampusCause
            </Link>
            <p className="text-sm text-[#F5F1E8]/80 max-w-sm leading-relaxed">
              Where student dreams find support. Connecting verified university students with
              donors, alumni, and institutions through transparent milestone-backed funding.
            </p>
            <p className="text-xs text-[#F5F1E8]/65">
              Payment Processing: Razorpay Test Mode (Live payments disabled pending merchant
              onboarding and compliance verification).
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-semibold tracking-wide text-[#DED5C5]">Platform</h4>
            <ul className="space-y-2 text-sm text-[#F5F1E8]/80">
              <li>
                <Link to="/explore" className="hover:text-white transition-colors">
                  Explore Campaigns
                </Link>
              </li>
              <li>
                <Link to="/auth?mode=register&role=student" className="hover:text-white transition-colors">
                  Start a Campaign
                </Link>
              </li>
              <li>
                <Link to="/auth?mode=register&role=donor" className="hover:text-white transition-colors">
                  Become a Donor
                </Link>
              </li>
              <li>
                <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">
                  API Documentation
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-semibold tracking-wide text-[#DED5C5]">Trust & Legal</h4>
            <ul className="space-y-2 text-sm text-[#F5F1E8]/80">
              <li>
                <Link to="/legal/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/legal/terms" className="hover:text-white transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/#transparency" className="hover:text-white transition-colors">
                  Verification Standards
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-semibold tracking-wide text-[#DED5C5]">Contact & Community</h4>
            <ul className="space-y-2 text-sm text-[#F5F1E8]/80">
              <li>support@campuscause.org</li>
              <li>trust@campuscause.org</li>
              <li>Bengaluru & Pune, India</li>
              <li className="pt-1 flex items-center gap-4 text-xs text-[#DED5C5]">
                <a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-white">
                  GitHub
                </a>
                <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="hover:text-white">
                  LinkedIn
                </a>
                <a href="https://x.com" target="_blank" rel="noreferrer" className="hover:text-white">
                  X / Twitter
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F5F1E8]/65">
          <span>© {new Date().getFullYear()} CampusCause Education Foundation. All rights reserved.</span>
          <span>
            Seeded campaigns and statistics labeled Sample Data are demonstration records for evaluation.
          </span>
        </div>
      </div>
    </footer>
  );
};
