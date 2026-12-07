import React, { useState, useRef, useEffect } from 'react';
import { auth, googleProvider, setupRecaptcha } from '../firebase';
import { signInWithPopup, signInWithPhoneNumber, ConfirmationResult } from 'firebase/auth';
import { Loader2, Chrome, Phone } from 'lucide-react';
import { motion } from 'framer-motion';

interface AuthProps {
  onAuthSuccess?: () => void;
}

export const Auth: React.FC<AuthProps> = ({ onAuthSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [showPhoneForm, setShowPhoneForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recaptchaRef = useRef<ReturnType<typeof setupRecaptcha> | null>(null);

  const resetRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore clear error
      }
      recaptchaRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      resetRecaptcha();
    };
  }, []);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthSuccess?.();
    } catch (err: any) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const formatPhone = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (raw.trim().startsWith('+')) return `+${cleaned}`;
    if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
    return cleaned ? `+${cleaned}` : '';
  };

  const handleSendOtp = async () => {
    const formatted = formatPhone(phone);
    if (!formatted || formatted.length < 11) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      resetRecaptcha();
      recaptchaRef.current = setupRecaptcha('recaptcha-container');
      const result = await signInWithPhoneNumber(auth, formatted, recaptchaRef.current);
      setConfirmationResult(result);
    } catch (err: any) {
      resetRecaptcha();
      setError(err?.message || 'Failed to send OTP.');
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
      resetRecaptcha();
      onAuthSuccess?.();
    } catch {
      setError('Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] p-4 bg-bg-primary">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-bg-secondary p-8 rounded-[32px] space-y-6 shadow-[0_20px_48px_-16px_rgba(122,59,33,0.18)] border border-border-main"
      >
        <div className="text-center space-y-1.5">
          <h2 className="text-2xl font-black text-text-main">Welcome to Mr. Customizer</h2>
          <p className="text-xs font-bold uppercase tracking-widest text-text-muted">
            Sign in to manage orders &amp; studio
          </p>
        </div>

        {!showPhoneForm ? (
          <div className="space-y-4">
            <button
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full bg-bg-primary border border-accent-border/30 py-4 rounded-full flex items-center justify-center gap-2 font-bold text-text-main hover:border-accent-primary transition-all disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin text-accent-primary" />
              ) : (
                <Chrome className="w-5 h-5 text-accent-primary" />
              )}
              Continue with Google
            </button>
            <button
              disabled={loading}
              onClick={() => {
                setError(null);
                setShowPhoneForm(true);
              }}
              className="w-full btn-primary py-4 rounded-full flex items-center justify-center gap-2 font-bold disabled:opacity-50"
            >
              <Phone className="w-5 h-5" /> Continue with Phone
            </button>
            {error && <p className="text-red-600 text-center text-xs font-bold">{error}</p>}
          </div>
        ) : (
          <div className="space-y-4">
            {!confirmationResult ? (
              <>
                <div className="flex items-center gap-2 border border-border-main rounded-full px-4 bg-bg-primary">
                  <span className="text-text-muted font-bold text-sm">+91</span>
                  <input
                    type="tel"
                    placeholder="Enter 10-digit Mobile Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full py-4 bg-transparent text-text-main outline-none text-sm"
                  />
                </div>
                <div id="recaptcha-container" />
                <button
                  disabled={loading || !phone.trim()}
                  onClick={handleSendOtp}
                  className="w-full btn-primary py-4 rounded-full font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Request OTP
                </button>
              </>
            ) : (
              <>
                <input
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full p-4 rounded-full bg-bg-primary border border-border-main text-text-main text-center tracking-widest font-bold outline-none"
                />
                <button
                  disabled={loading || !otp.trim()}
                  onClick={handleVerifyOtp}
                  className="w-full btn-primary py-4 rounded-full font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Verify &amp; Login
                </button>
              </>
            )}
            {error && <p className="text-red-600 text-center text-xs font-bold">{error}</p>}
            <button
              onClick={() => {
                resetRecaptcha();
                setShowPhoneForm(false);
                setConfirmationResult(null);
                setError(null);
              }}
              className="text-xs text-center w-full text-accent-primary font-bold"
            >
              Back to options
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
