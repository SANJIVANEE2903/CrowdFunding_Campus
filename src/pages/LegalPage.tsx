import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

export const LegalPage: React.FC = () => {
  const { doc } = useParams<{ doc: string }>();
  const isPrivacy = doc === 'privacy';

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <div className="space-y-2">
          <Link to="/" className="text-xs font-semibold text-[#183D32] hover:underline">
            ← Back to CampusCause
          </Link>
          <h1 className="font-editorial text-4xl font-bold text-[#292D29]">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service & Payment Compliance'}
          </h1>
          <p className="text-xs text-[#292D29]/65">Last updated: December 2026</p>
        </div>

        <div className="bg-white border border-[#DED5C5] rounded-xl p-8 space-y-6 text-sm text-[#292D29]/85 leading-relaxed">
          {isPrivacy ? (
            <>
              <section className="space-y-2">
                <h2 className="font-editorial text-xl font-semibold text-[#183D32]">
                  1. Student Verification Data Protection
                </h2>
                <p>
                  Student identification numbers, bonafide certificates, and supporting institutional
                  records uploaded during campaign creation are restricted to authorized CampusCause
                  verification administrators and are never published publicly.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="font-editorial text-xl font-semibold text-[#183D32]">
                  2. Donor Privacy Controls
                </h2>
                <p>
                  Donors may choose anonymous contributions at checkout. When selected, donor names
                  are hidden from public campaign supporter lists while retaining verified receipt
                  records in the donor&apos;s private account.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="font-editorial text-xl font-semibold text-[#183D32]">
                  3. Payment Credential Isolation
                </h2>
                <p>
                  CampusCause never stores card numbers, CVVs, or UPI PINs. All payment orders are
                  processed through regulated payment-provider test/merchant flows with HMAC-SHA256
                  verification.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-2">
                <h2 className="font-editorial text-xl font-semibold text-[#183D32]">
                  1. Campaign Verification &amp; Authenticity
                </h2>
                <p>
                  Every student campaign requires institutional verification and itemized budget
                  documentation before becoming active. AI writing suggestions assist clarity only
                  and never replace human verification.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="font-editorial text-xl font-semibold text-[#183D32]">
                  2. Payment Settlement &amp; Test Environment
                </h2>
                <p>
                  CampusCause operates fund collection strictly through licensed payment-provider
                  settlement arrangements and does not act as an unauthorized wallet. Live payment
                  capture remains disabled until merchant onboarding and compliance checks conclude.
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </PublicLayout>
  );
};
