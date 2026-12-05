import React, { useState, useRef } from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { auth, googleProvider, setupRecaptcha } from '../firebase';
import { signInWithPopup, signInWithPhoneNumber, ConfirmationResult } from 'firebase/auth';
import { saveUserDocument } from '../lib/firestore';

interface OnboardingProps {
  onComplete: () => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [language, setLanguage] = useState('English');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recaptchaRef = useRef<ReturnType<typeof setupRecaptcha> | null>(null);

  const languages = ['English', 'Hindi', 'Bengali', 'Marathi', 'Tamil', 'Telugu'];

  const finishOnboarding = async () => {
    try {
      localStorage.setItem('mr_customizer_language', language);
      localStorage.setItem('mr_customizer_onboarded', 'true');
      const isGoogleUser = auth.currentUser?.providerData?.some(
        (p) => p.providerId === 'google.com'
      );
      if (auth.currentUser && !isGoogleUser) {
        await saveUserDocument(auth.currentUser.uid, {
          language,
          onboarded: true,
        });
      }
    } catch {
      // Ignore storage failures
    }
    onComplete();
  };

  const handleSendOtp = async () => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = setupRecaptcha('onboarding-recaptcha-container');
      }
      const formatted = cleaned.length === 10 ? `+91${cleaned}` : `+${cleaned}`;
      const result = await signInWithPhoneNumber(auth, formatted, recaptchaRef.current);
      setConfirmationResult(result);
    } catch (err: any) {
      setError(err?.message || 'Unable to send OTP right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!confirmationResult || !otp.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await confirmationResult.confirm(otp.trim());
      await finishOnboarding();
    } catch {
      setError('Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      await finishOnboarding();
    } catch (err: any) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-bg-primary text-text-main flex flex-col items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm bg-bg-secondary border border-border-main rounded-2xl shadow-[0_16px_40px_-16px_rgba(122,59,33,0.2)] p-6 space-y-8"
      >
        {/* Top Banner */}
        <div className="h-32 bg-gradient-to-br from-accent-highlight/20 via-accent-primary/14 to-accent-border/10 border border-accent-primary/20 rounded-xl flex flex-col items-center justify-center text-center px-4">
          <span className="text-accent-border font-bold text-lg">Welcome to Mr. Customizer</span>
          <span className="text-text-muted text-xs mt-1">Drives from dreams to hands</span>
        </div>

        {/* Step 1: Language */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">Select your language</h2>
            <div className="grid grid-cols-2 gap-2">
              {languages.map((lang) => (
                <button
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={`py-3 min-h-[48px] rounded-xl border text-sm font-medium transition-colors ${
                    language === lang
                      ? 'border-accent-primary bg-accent-primary/10 text-accent-border font-bold'
                      : 'border-border-main text-text-muted hover:border-accent-primary/40'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
            <button
              onClick={() => setStep(2)}
              className="w-full py-4 min-h-[48px] copper-btn rounded-xl font-bold flex items-center justify-center gap-2"
            >
              Continue <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Phone Auth */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">Login to continue</h2>

            {!confirmationResult ? (
              <>
                <div className="flex items-center gap-2 border border-border-main rounded-xl px-4 h-12 bg-bg-primary/50">
                  <span className="text-text-muted font-medium">+91</span>
                  <input
                    type="tel"
                    placeholder="Enter Mobile Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="flex-1 outline-none bg-transparent text-text-main"
                  />
                </div>
                <div id="onboarding-recaptcha-container" />
                <button
                  disabled={loading}
                  onClick={handleSendOtp}
                  className="w-full py-4 min-h-[48px] copper-btn rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Continue with OTP
                </button>
              </>
            ) : (
              <>
                <input
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full border border-border-main rounded-xl px-4 h-12 outline-none text-center tracking-widest font-bold bg-bg-primary/50"
                />
                <button
                  disabled={loading}
                  onClick={handleVerifyOtp}
                  className="w-full py-4 min-h-[48px] copper-btn rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Verify OTP
                </button>
              </>
            )}

            {error && <p className="text-xs text-red-600 font-medium text-center">{error}</p>}

            <div className="flex items-center gap-2 text-text-muted text-xs">
              <div className="flex-1 h-px bg-border-main" />
              OR
              <div className="flex-1 h-px bg-border-main" />
            </div>

            <button
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full py-4 min-h-[48px] bg-bg-primary border border-accent-primary/60 text-accent-border rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-accent-primary/10 transition-colors disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              Sign in with Google
            </button>

            <button
              onClick={finishOnboarding}
              className="w-full text-center text-text-muted text-sm font-medium pt-2 underline"
            >
              Skip &amp; Browse First
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
