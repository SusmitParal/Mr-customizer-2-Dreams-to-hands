import React, { useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { motion } from 'framer-motion';
import { User as UserIcon, Mail, Phone, Gift, Sparkles, Loader2, Lock } from 'lucide-react';
import {
  CompletedProfileData,
  DUPLICATE_PHONE_ERROR,
  completeUserProfileWithPhoneLock,
} from '../lib/firestore';

interface CompleteProfileGateProps {
  user: FirebaseUser;
  welcomeRds?: number;
  onCompleted: (profile: CompletedProfileData) => void;
}

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const REFERRAL_CODE_REGEX = /^[A-Z0-9]+$/;

export const CompleteProfileGate: React.FC<CompleteProfileGateProps> = ({
  user,
  welcomeRds = 50,
  onCompleted,
}) => {
  const [fullName, setFullName] = useState(user.displayName || '');
  const [mobileDigits, setMobileDigits] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleMobileChange = (raw: string) => {
    const stripped = raw.replace(/\D/g, '').slice(0, 10);
    setMobileDigits(stripped);
    if (phoneError) setPhoneError(null);
    if (submitError) setSubmitError(null);
  };

  const handleReferralChange = (raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 32);
    setReferralCode(cleaned);
    if (referralError) setReferralError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = fullName.trim();
    const cleanedPhone = mobileDigits.replace(/\D/g, '');
    const trimmedReferral = referralCode.trim().toUpperCase();

    let hasValidationError = false;

    if (trimmedName.length < 2) {
      setNameError('Full name must be at least 2 characters.');
      hasValidationError = true;
    } else {
      setNameError(null);
    }

    if (!INDIAN_MOBILE_REGEX.test(cleanedPhone)) {
      setPhoneError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      hasValidationError = true;
    } else {
      setPhoneError(null);
    }

    if (trimmedReferral && !REFERRAL_CODE_REGEX.test(trimmedReferral)) {
      setReferralError('Referral code must contain only letters and numbers.');
      hasValidationError = true;
    } else {
      setReferralError(null);
    }

    if (hasValidationError) return;

    const normalizedPhone = `+91${cleanedPhone}`;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const completed = await completeUserProfileWithPhoneLock(
        user,
        {
          fullName: trimmedName,
          normalizedPhone,
          referralCode: trimmedReferral,
        },
        welcomeRds
      );
      onCompleted(completed);
    } catch (err) {
      if (err instanceof Error && err.message === DUPLICATE_PHONE_ERROR) {
        setPhoneError(DUPLICATE_PHONE_ERROR);
      } else {
        setSubmitError(
          err instanceof Error && err.message
            ? 'Unable to save your profile right now. Please try again.'
            : 'An unexpected error occurred. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-profile-title"
      className="fixed inset-0 z-[90] bg-bg-primary/92 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="w-full max-w-md rounded-[28px] bg-bg-secondary border border-border-main overflow-hidden shadow-[0_24px_60px_-16px_rgba(122,59,33,0.3)] my-auto"
      >
        <div className="h-1.5 w-full copper-sheen" />

        <div className="p-6 sm:p-7 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-primary/10 border border-accent-primary/25">
              <Sparkles className="w-3 h-3 text-accent-primary" />
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-accent-border">
                One-Time Setup · {welcomeRds} Welcome RDs
              </span>
            </div>
            <h1
              id="complete-profile-title"
              className="text-2xl font-black tracking-tight text-text-main"
            >
              Complete Your Profile
            </h1>
            <p className="text-xs text-text-muted leading-relaxed">
              Link your mobile number to secure your studio account and unlock shopping &amp; checkout.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Full Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-full-name"
                className="block text-[11px] font-black uppercase tracking-wider text-text-muted"
              >
                Full Name <span className="text-accent-primary">*</span>
              </label>
              <div className="flex items-center gap-2.5 rounded-2xl bg-bg-primary border border-border-main px-3.5 focus-within:border-accent-primary transition-colors">
                <UserIcon className="w-4 h-4 text-accent-primary shrink-0" />
                <input
                  id="profile-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder="Enter your full name"
                  className="w-full py-3 bg-transparent text-sm font-semibold text-text-main outline-none placeholder:text-text-muted/60"
                />
              </div>
              {nameError && (
                <p className="text-xs font-bold text-red-600 pl-1">{nameError}</p>
              )}
            </div>

            {/* Email (Read-only) */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-email"
                className="block text-[11px] font-black uppercase tracking-wider text-text-muted"
              >
                Google Email
              </label>
              <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-bg-primary/60 border border-border-main/70 px-3.5 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-text-muted shrink-0" />
                  <input
                    id="profile-email"
                    type="email"
                    readOnly
                    value={user.email || ''}
                    aria-readonly="true"
                    className="w-full bg-transparent text-sm font-semibold text-text-muted outline-none cursor-not-allowed truncate"
                  />
                </div>
                <Lock className="w-3.5 h-3.5 text-text-muted/70 shrink-0" />
              </div>
            </div>

            {/* Mobile Number (+91) */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-mobile"
                className="block text-[11px] font-black uppercase tracking-wider text-text-muted"
              >
                Mobile Number <span className="text-accent-primary">*</span>
              </label>
              <div
                className={`flex items-center gap-2 rounded-2xl bg-bg-primary border px-3.5 transition-colors ${
                  phoneError
                    ? 'border-red-500 focus-within:border-red-600'
                    : 'border-border-main focus-within:border-accent-primary'
                }`}
              >
                <Phone className="w-4 h-4 text-accent-primary shrink-0" />
                <span className="text-sm font-black text-text-main pr-1.5 border-r border-border-main select-none">
                  +91
                </span>
                <input
                  id="profile-mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  required
                  maxLength={10}
                  value={mobileDigits}
                  onChange={(e) => handleMobileChange(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full py-3 bg-transparent text-sm font-semibold text-text-main outline-none tracking-wide placeholder:text-text-muted/60"
                />
              </div>
              {phoneError && (
                <p role="alert" className="text-xs font-bold text-red-600 pl-1">
                  {phoneError}
                </p>
              )}
            </div>

            {/* Referral Code (Optional) */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-referral"
                className="block text-[11px] font-black uppercase tracking-wider text-text-muted"
              >
                Referral Code <span className="font-semibold lowercase text-text-muted/70">(optional)</span>
              </label>
              <div className="flex items-center gap-2.5 rounded-2xl bg-bg-primary border border-border-main px-3.5 focus-within:border-accent-primary transition-colors">
                <Gift className="w-4 h-4 text-accent-primary shrink-0" />
                <input
                  id="profile-referral"
                  type="text"
                  value={referralCode}
                  onChange={(e) => handleReferralChange(e.target.value)}
                  placeholder="e.g. MRC2026"
                  className="w-full py-3 bg-transparent text-sm font-bold uppercase tracking-widest text-text-main outline-none placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-text-muted/60"
                />
              </div>
              {referralError && (
                <p className="text-xs font-bold text-red-600 pl-1">{referralError}</p>
              )}
            </div>

            {submitError && (
              <p role="alert" className="text-xs font-bold text-red-600 text-center">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full btn-primary py-3.5 text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Securing Profile...
                </>
              ) : (
                'Save & Continue'
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
};
