import React, { useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, X, AlertCircle, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { DonationReceipt } from '../types/index.ts';
import { formatInr, formatShortDate } from '../utils/format.ts';

interface RazorpayCheckoutModalProps {
  campaignId: number;
  campaignTitle: string;
  studentName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const SUGGESTED_AMOUNTS = [100, 250, 500, 1000];

export const RazorpayCheckoutModal: React.FC<RazorpayCheckoutModalProps> = ({
  campaignId,
  campaignTitle,
  studentName,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { profile } = useAuth();
  const [amount, setAmount] = useState<number>(500);
  const [customInput, setCustomInput] = useState<string>('');
  const [donorName, setDonorName] = useState<string>(profile?.fullName || '');
  const [donorEmail, setDonorEmail] = useState<string>(profile?.email || '');
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [message, setMessage] = useState<string>('');

  const [step, setStep] = useState<'form' | 'razorpay_test' | 'receipt' | 'failed'>('form');
  const [orderInfo, setOrderInfo] = useState<{
    orderId: string;
    amountPaise: number;
    keyId: string;
    mode: string;
  } | null>(null);
  const [receipt, setReceipt] = useState<DonationReceipt | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  if (!isOpen) return null;

  const effectiveAmount = customInput ? Number(customInput) : amount;

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!Number.isInteger(effectiveAmount) || effectiveAmount < 100) {
      setErrorMsg('Minimum contribution is ₹100.');
      return;
    }
    const nameToUse = donorName.trim() || profile?.fullName || '';
    const emailToUse = donorEmail.trim() || profile?.email || '';
    if (nameToUse.length < 2 || !emailToUse.includes('@')) {
      setErrorMsg('Please enter your name and valid email for receipt issuance.');
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `don_${campaignId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const order = await apiRequest<{
        orderId: string;
        amountPaise: number;
        keyId: string;
        mode: string;
      }>('/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          campaignId,
          amountInr: effectiveAmount,
          donorName: nameToUse,
          donorEmail: emailToUse,
          isAnonymous,
          message: message.trim() || undefined,
          idempotencyKey,
        }),
      });
      setOrderInfo(order);
      setStep('razorpay_test');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not initialize payment order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthorizeTestPayment = async () => {
    if (!orderInfo) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const signed = await apiRequest<{
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }>('/payments/sandbox-authorize', {
        method: 'POST',
        body: JSON.stringify({ orderId: orderInfo.orderId }),
      });

      const verified = await apiRequest<{ verified: boolean; receipt: DonationReceipt }>(
        '/payments/verify',
        {
          method: 'POST',
          body: JSON.stringify(signed),
        },
      );
      setReceipt(verified.receipt);
      setStep('receipt');
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Signature verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateFailure = async () => {
    if (!orderInfo) return;
    setSubmitting(true);
    try {
      await apiRequest('/payments/fail', {
        method: 'POST',
        body: JSON.stringify({
          orderId: orderInfo.orderId,
          reason: 'Simulated payment decline in Razorpay Test Mode',
        }),
      });
      setStep('failed');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record cancellation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReceiptText = () => {
    if (!receipt) return;
    const text = [
      'CAMPUSCAUSE — VERIFIED DONATION RECEIPT (TEST MODE)',
      '--------------------------------------------------',
      `Receipt Number : ${receipt.receiptNumber}`,
      `Date Issued    : ${formatShortDate(receipt.issuedAt)}`,
      `Donor Name     : ${receipt.donorName}`,
      `Campaign       : ${receipt.campaignTitle}`,
      `Amount         : ${formatInr(receipt.amountInr)}`,
      `Verify Hash    : ${receipt.verificationHash}`,
      '--------------------------------------------------',
      'Processed via Razorpay Test Environment.',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.receiptNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetAndClose = () => {
    setStep('form');
    setOrderInfo(null);
    setReceipt(null);
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Contribute to Campaign"
    >
      <div className="bg-white border border-[#DED5C5] rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
        <div className="px-6 py-4 bg-[#F5F1E8] border-b border-[#DED5C5] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#183D32]">Razorpay Test Environment</p>
            <h3 className="font-editorial text-lg font-semibold text-[#292D29] truncate max-w-xs sm:max-w-sm">
              Support {studentName}
            </h3>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close payment modal"
            className="p-1.5 rounded-lg text-[#292D29]/70 hover:bg-[#DED5C5]/40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#D77B4A]/10 border border-[#D77B4A]/40 text-sm text-[#292D29] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#D77B4A] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'form' && (
            <form onSubmit={handleCreateOrder} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#292D29]/75 mb-2">
                  Select Contribution Amount
                </label>
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {SUGGESTED_AMOUNTS.map((val) => {
                    const active = !customInput && amount === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setAmount(val);
                          setCustomInput('');
                        }}
                        className={`py-2.5 px-2 text-sm font-semibold tabular-nums rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#183D32] text-white border-[#183D32]'
                            : 'bg-[#F5F1E8] text-[#292D29] border-[#DED5C5] hover:border-[#183D32]'
                        }`}
                      >
                        {formatInr(val)}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="number"
                  min={100}
                  max={500000}
                  placeholder="Or enter custom amount (₹100 min)"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32] tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={donorName || profile?.fullName || ''}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                    Receipt Email
                  </label>
                  <input
                    type="email"
                    required
                    value={donorEmail || profile?.email || ''}
                    onChange={(e) => setDonorEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                  Encouraging Note (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share words of encouragement for the student..."
                  className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#292D29] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="w-4 h-4 accent-[#183D32]"
                />
                <span>Donate anonymously (hide my name from the public supporter list)</span>
              </label>

              <div className="p-3 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg text-xs text-[#292D29]/75 flex items-start gap-2">
                <Lock className="w-4 h-4 text-[#183D32] shrink-0 mt-0.5" />
                <span>
                  Compliant payment-provider test checkout. Card details are never stored on
                  CampusCause servers; live payments remain disabled until merchant KYC completion.
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 bg-[#D77B4A] hover:bg-[#BD6436] disabled:opacity-60 text-white font-semibold text-sm rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Creating Payment Order...'
                  : `Proceed to Contribute ${formatInr(effectiveAmount || 0)}`}
              </button>
            </form>
          )}

          {step === 'razorpay_test' && orderInfo && (
            <div className="space-y-5">
              <div className="p-4 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg space-y-2">
                <div className="flex justify-between text-xs text-[#292D29]/70">
                  <span>Order Reference</span>
                  <span className="font-mono">{orderInfo.orderId}</span>
                </div>
                <div className="flex justify-between text-xs text-[#292D29]/70">
                  <span>Campaign</span>
                  <span className="font-medium text-[#292D29] truncate max-w-[230px]">
                    {campaignTitle}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-[#DED5C5]">
                  <span className="text-sm font-medium text-[#292D29]">Test Payable Amount</span>
                  <span className="text-xl font-bold text-[#183D32] tabular-nums">
                    {formatInr(orderInfo.amountPaise / 100)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#292D29]/75 leading-relaxed">
                This test sandbox simulates Razorpay Checkout authorization and enforces server-side
                HMAC-SHA256 signature verification before crediting the campaign ledger.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleAuthorizeTestPayment}
                  className="py-3 px-4 bg-[#183D32] hover:bg-[#112C24] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Verifying Signature...' : 'Complete Test Payment'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSimulateFailure}
                  className="py-3 px-4 bg-white border border-[#DED5C5] hover:bg-[#F5F1E8] text-[#292D29] text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  Simulate Failed Payment
                </button>
              </div>
            </div>
          )}

          {step === 'failed' && (
            <div className="text-center py-4 space-y-4">
              <AlertCircle className="w-12 h-12 text-[#D77B4A] mx-auto" />
              <div>
                <h4 className="font-editorial text-xl font-semibold text-[#292D29]">
                  Test Payment Declined
                </h4>
                <p className="text-sm text-[#292D29]/75 mt-1">
                  No funds were captured and the campaign balance was not modified. You may retry
                  anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep('form')}
                className="px-5 py-2.5 bg-[#183D32] text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Try Another Amount
              </button>
            </div>
          )}

          {step === 'receipt' && receipt && (
            <div className="space-y-5">
              <div className="text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-[#183D32] mx-auto" />
                <h4 className="font-editorial text-2xl font-semibold text-[#292D29]">
                  Contribution Verified
                </h4>
                <p className="text-sm text-[#292D29]/75">
                  Thank you for supporting student potential. Your receipt is ready below.
                </p>
              </div>

              <div className="p-4 bg-[#F5F1E8] border border-[#DED5C5] rounded-lg space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#292D29]/65">Receipt Number</span>
                  <span className="font-mono font-semibold text-[#183D32]">
                    {receipt.receiptNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#292D29]/65">Supporter</span>
                  <span className="font-medium text-[#292D29]">{receipt.donorName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#292D29]/65">Amount Verified</span>
                  <span className="font-semibold text-[#292D29] tabular-nums">
                    {formatInr(receipt.amountInr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#292D29]/65">Signature Hash</span>
                  <span className="font-mono text-[#292D29]/80">{receipt.verificationHash}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleDownloadReceiptText}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-[#DED5C5] hover:bg-[#F5F1E8] text-[#183D32] text-sm font-medium rounded-lg cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download Receipt
                </button>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="flex-1 py-2.5 px-4 bg-[#183D32] text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  Done
                </button>
              </div>
              <div className="flex items-center justify-center gap-1.5 text-xs text-[#292D29]/60">
                <ShieldCheck className="w-3.5 h-3.5 text-[#183D32]" />
                <span>Verified server-side via HMAC-SHA256</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
