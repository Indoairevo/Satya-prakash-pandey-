import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ConfirmationResult } from 'firebase/auth';
import { useAppContext } from '../App';
import {
  signInWithGoogle,
  sendPhoneOtp,
  verifyPhoneOtp,
  resetPhoneRecaptcha,
  sendEmailMagicLink,
  isPendingEmailSignInLink,
  getPendingEmailLinkAddress,
  completeEmailMagicLink,
} from '../services/authService';
import {
  Loader2,
  ArrowLeft,
  ShieldCheck,
  Phone,
  Mail,
  CheckCircle2,
  RefreshCw,
  BookOpen,
  FileText,
  Sparkles,
} from 'lucide-react';

type AuthTab = 'phone' | 'google' | 'email';

const TARGET_LEVELS = [
  { value: 'Class 9', labelHi: 'कक्षा 9 (Class 9 · NCERT)', labelEn: 'Class 9 (NCERT)' },
  { value: 'Class 10 (Board)', labelHi: 'कक्षा 10 बोर्ड (UP / CBSE)', labelEn: 'Class 10 (Board Exam)' },
  { value: 'Class 11', labelHi: 'कक्षा 11 (Science / Commerce / Arts)', labelEn: 'Class 11 (NCERT)' },
  { value: 'Class 12 (Board)', labelHi: 'कक्षा 12 बोर्ड (UP / CBSE)', labelEn: 'Class 12 (Board Exam)' },
  { value: 'NEET UG', labelHi: 'NEET UG (Medical · NTA)', labelEn: 'NEET UG (Medical · NTA)' },
  { value: 'JEE Main', labelHi: 'JEE Main (Engineering · NTA)', labelEn: 'JEE Main (Engineering · NTA)' },
];

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const { user, setUser, language, setLanguage } = useAppContext();
  const isHindi = language === 'hi';

  const [activeTab, setActiveTab] = useState<AuthTab>('phone');
  const [educationLevel, setEducationLevel] = useState('Class 10 (Board)');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Phone OTP state (segmented 6-box input + resend cooldown + visible reCAPTCHA fallback)
  const [studentName, setStudentName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [visibleRecaptcha, setVisibleRecaptcha] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Email Magic Link state
  const [emailInput, setEmailInput] = useState('');
  const [emailLinkSent, setEmailLinkSent] = useState(false);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    return () => {
      resetPhoneRecaptcha();
    };
  }, []);

  // Resend OTP 30-second countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  // Auto-complete Firebase Passwordless Email Link sign-in on redirect return
  useEffect(() => {
    if (!isPendingEmailSignInLink()) return;

    setActiveTab('email');
    const savedEmail = getPendingEmailLinkAddress();
    if (!savedEmail) {
      setNeedsEmailConfirm(true);
      setInfoMsg(
        isHindi
          ? 'लॉगिन पूरा करने के लिए कृपया वही ईमेल पता फिर से दर्ज करें।'
          : 'Please re-enter your email address to complete sign-in.'
      );
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    completeEmailMagicLink(savedEmail, educationLevel)
      .then((signedInUser) => {
        if (cancelled) return;
        setUser(signedInUser);
        navigate('/dashboard', { replace: true });
      })
      .catch((err: any) => {
        if (cancelled) return;
        setError(formatAuthError(err, isHindi));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const formatAuthError = (err: any, hindi: boolean): string => {
    const code = err?.code || '';
    if (code === 'auth/popup-closed-by-user') {
      return hindi ? 'साइन-इन रद्द कर दिया गया। फिर से प्रयास करें।' : 'Sign-in was cancelled. Please try again.';
    }
    if (code === 'auth/operation-not-allowed') {
      return hindi
        ? 'Firebase Console > Authentication > Sign-in method में Phone OTP या Email Link चालू नहीं है। कृपया इसे Firebase Console में ऑन करें या अभी Google से लॉगिन करें।'
        : 'Phone OTP or Email Link is not enabled yet in Firebase Console > Authentication > Sign-in method. Enable it there or sign in instantly with Google.';
    }
    if (code === 'auth/invalid-phone-number') {
      return hindi ? 'मोबाइल नंबर सही नहीं है। 10 अंकों का भारतीय नंबर लिखें।' : 'Invalid phone number. Please enter a valid 10-digit Indian mobile number.';
    }
    if (code === 'auth/invalid-verification-code') {
      return hindi ? 'OTP गलत है। कृपया SMS में आया 6-अंकों का कोड जाँचें।' : 'Incorrect OTP code. Please verify the 6 digits sent via SMS.';
    }
    if (code === 'auth/code-expired') {
      return hindi ? 'OTP की समय-सीमा समाप्त हो गई। नया OTP मंगाएं।' : 'OTP has expired. Please request a fresh OTP.';
    }
    if (code === 'auth/too-many-requests') {
      return hindi ? 'बहुत अधिक प्रयास हुए। कृपया कुछ मिनट बाद प्रयास करें।' : 'Too many attempts. Please wait a few minutes and try again.';
    }
    if (code === 'auth/captcha-check-failed' || code === 'auth/invalid-app-credential') {
      return hindi
        ? 'reCAPTCHA जाँच विफल हुई। नीचे "Visible reCAPTCHA आज़माएं" चुनकर फिर प्रयास करें।'
        : 'reCAPTCHA check failed. Try switching to Visible reCAPTCHA below and retry.';
    }
    return err?.message || (hindi ? 'साइन-इन विफल रहा। कृपया पुनः प्रयास करें।' : 'Sign-in failed. Please try again.');
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      const signedInUser = await signInWithGoogle(educationLevel);
      setUser(signedInUser);
      navigate('/dashboard');
    } catch (err: any) {
      setError(formatAuthError(err, isHindi));
    } finally {
      setLoading(false);
    }
  };

  const triggerSendOtp = async (useVisible = visibleRecaptcha) => {
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      const result = await sendPhoneOtp(phoneInput, 'recaptcha-container', useVisible);
      setConfirmationResult(result);
      setOtpDigits(['', '', '', '', '', '']);
      setResendCooldown(30);
      setInfoMsg(
        isHindi
          ? `+91 ${phoneInput.replace(/\D/g, '').slice(-10)} पर 6-अंकों का SMS OTP भेज दिया गया है।`
          : `A 6-digit SMS OTP has been sent to +91 ${phoneInput.replace(/\D/g, '').slice(-10)}.`
      );
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      const code = err?.code || '';
      if (!useVisible && (code === 'auth/captcha-check-failed' || code === 'auth/invalid-app-credential')) {
        setVisibleRecaptcha(true);
      }
      setError(formatAuthError(err, isHindi));
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await triggerSendOtp(visibleRecaptcha);
  };

  const handleOtpBoxChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      // Handle full 6-digit paste cleanly
      const pasted = clean.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          next[i] = pasted[i] || '';
        }
        return next;
      });
      const focusIdx = Math.min(5, pasted.length - 1);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const otpCode = otpDigits.join('');

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult || otpCode.length < 6) return;
    setLoading(true);
    setError('');
    try {
      const signedInUser = await verifyPhoneOtp(
        confirmationResult,
        otpCode,
        educationLevel,
        studentName
      );
      setUser(signedInUser);
      navigate('/dashboard');
    } catch (err: any) {
      setError(formatAuthError(err, isHindi));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      if (needsEmailConfirm) {
        const signedInUser = await completeEmailMagicLink(emailInput, educationLevel);
        setUser(signedInUser);
        navigate('/dashboard');
        return;
      }

      await sendEmailMagicLink(emailInput, educationLevel);
      setEmailLinkSent(true);
      setInfoMsg(
        isHindi
          ? 'बिना पासवर्ड लॉगिन लिंक आपके ईमेल पर भेज दिया गया है। अपना इनबॉक्स (या स्पैम फ़ोल्डर) खोलें और लिंक पर क्लिक करें।'
          : 'A passwordless sign-in link has been sent to your email. Open your inbox (or spam folder) and tap the link to sign in.'
      );
    } catch (err: any) {
      setError(formatAuthError(err, isHindi));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Top Minimal Nav */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{isHindi ? 'मुख्य पृष्ठ पर लौटें' : 'Back to EduSphere AI'}</span>
        </button>

        <div className="flex bg-black/[0.05] rounded-full p-0.5 border border-black/[0.06]">
          <button
            type="button"
            onClick={() => setLanguage('hi')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
              isHindi ? 'bg-ink text-white' : 'text-slate-600 hover:text-ink'
            }`}
          >
            हिंदी
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
              !isHindi ? 'bg-white text-ink shadow-xs' : 'text-slate-600 hover:text-ink'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/* Split Editorial Auth Layout */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Editorial Showcase (Desktop) */}
        <section className="hidden lg:flex lg:col-span-6 bg-ink text-white rounded-3xl p-10 flex-col justify-between min-h-[580px] relative overflow-hidden">
          <div className="space-y-6 relative z-10">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-white text-ink flex items-center justify-center">
                <svg width="20" height="16" viewBox="0 0 30 24" fill="none" aria-hidden="true">
                  <path
                    d="M15 2L2 8.5L15 15L28 8.5L15 2Z"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M6 12.5V18.5C6 20.5 10 22 15 22C20 22 24 20.5 24 18.5V12.5"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="text-base font-semibold tracking-tight">EduSphere AI</span>
            </div>

            <div className="space-y-3 pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
                {isHindi
                  ? 'कक्षा 9–12 बोर्ड · NEET UG · JEE MAIN'
                  : 'CLASS 9–12 BOARDS · NEET UG · JEE MAIN'}
              </p>
              <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.12]">
                {isHindi
                  ? 'एक खाता। आपका पूरा स्टडी वॉल्ट हमेशा सुरक्षित।'
                  : 'One account. Your entire study vault synced forever.'}
              </h1>
              <p className="text-sm text-zinc-300 leading-relaxed max-w-md">
                {isHindi
                  ? 'आपके मॉडल पेपर, विज़ुअल नोट्स, डाउट चैट इतिहास और फ्लैशकार्ड्स आपके खाते में स्थायी रूप से सेव रहते हैं — किसी दूसरे छात्र को कभी नहीं दिखते।'
                  : 'Your full-length model papers, visual notes, multi-session doubt history, and flashcards stay permanently synced and strictly isolated to your private account.'}
              </p>
            </div>

            <div className="space-y-3 pt-4">
              {[
                {
                  icon: FileText,
                  en: 'Full 3-hour UP Board, CBSE, NEET & JEE papers with lenient step-marking',
                  hi: 'असली UP Board, CBSE, NEET व JEE फुल मॉडल पेपर और उदार स्टेप-मार्किंग',
                },
                {
                  icon: BookOpen,
                  en: 'Rich visual notes with flowcharts, memory tricks, 5 themes & PDF export',
                  hi: 'विज़ुअल चार्ट, मेमोरी ट्रिक्स, 5 थीम और PDF डाउनलोड के साथ NCERT नोट्स',
                },
                {
                  icon: Sparkles,
                  en: 'Server-backed background generation — keeps running even if you switch apps',
                  hi: 'बैकग्राउंड जनरेशन — ऐप बदलने या बंद करने पर भी पेपर व नोट्स तैयार होते रहते हैं',
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.06] border border-white/[0.08]"
                  >
                    <Icon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xs text-zinc-200 leading-relaxed">
                      {isHindi ? item.hi : item.en}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-zinc-400 relative z-10">
            {isHindi
              ? 'SMS OTP · Google Sign-In · Passwordless Email Link — बिना पासवर्ड याद रखे।'
              : 'SMS OTP · Google Sign-In · Passwordless Email Link — zero passwords to remember.'}
          </p>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-6 w-full max-w-[460px] mx-auto">
          <div className="lg:hidden text-center mb-6 space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-ink">
              {isHindi ? 'EduSphere AI में लॉगिन करें' : 'Sign in to EduSphere AI'}
            </h1>
            <p className="text-xs text-slate-600">
              {isHindi
                ? 'SMS OTP, Google या बिना पासवर्ड ईमेल लिंक से तुरंत शुरू करें।'
                : 'Continue with SMS OTP, Google, or a passwordless email link.'}
            </p>
          </div>

          <div className="bg-white py-7 px-6 sm:px-8 rounded-3xl border border-black/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.06)] space-y-5">
            <div className="hidden lg:block space-y-1">
              <h2 className="text-2xl font-semibold tracking-[-0.03em] text-ink">
                {isHindi ? 'अपना खाता खोलें' : 'Welcome back, Scholar'}
              </h2>
              <p className="text-xs text-slate-600">
                {isHindi
                  ? 'कक्षा चुनें और अपनी पसंद का लॉगिन तरीका चुनें।'
                  : 'Select your class goal and sign in securely.'}
              </p>
            </div>

            {/* Class / Goal Selector */}
            <div>
              <label htmlFor="auth-class-goal" className="block text-xs font-semibold text-ink mb-1.5">
                {isHindi ? 'आपकी कक्षा / परीक्षा लक्ष्य' : 'Your Class / Exam Goal'}
              </label>
              <select
                id="auth-class-goal"
                name="educationLevel"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="block w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-paper border border-black/12 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              >
                {TARGET_LEVELS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>
                    {isHindi ? lvl.labelHi : lvl.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {/* Auth Method Tabs */}
            <div className="grid grid-cols-3 gap-1 bg-paper p-1 rounded-2xl border border-black/[0.06]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('phone');
                  setError('');
                  setInfoMsg('');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'phone' ? 'bg-ink text-white' : 'text-slate-600 hover:text-ink'
                }`}
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHindi ? 'SMS OTP' : 'SMS OTP'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('email');
                  setError('');
                  setInfoMsg('');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'email' ? 'bg-ink text-white' : 'text-slate-600 hover:text-ink'
                }`}
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHindi ? 'ईमेल लिंक' : 'Email Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('google');
                  setError('');
                  setInfoMsg('');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'google' ? 'bg-ink text-white' : 'text-slate-600 hover:text-ink'
                }`}
              >
                <span>Google</span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-800 px-3.5 py-2.5 rounded-xl text-xs font-medium leading-relaxed"
              >
                {error}
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-start gap-2 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                <span>{infoMsg}</span>
              </div>
            )}

            {/* TAB 1: SMS OTP */}
            {activeTab === 'phone' && (
              <div className="space-y-4">
                {!confirmationResult ? (
                  <form onSubmit={handleSendOtp} className="space-y-3.5">
                    <div>
                      <label htmlFor="auth-student-name" className="block text-xs font-semibold text-ink mb-1">
                        {isHindi ? 'आपका नाम (वैकल्पिक)' : 'Your Name (Optional)'}
                      </label>
                      <input
                        id="auth-student-name"
                        type="text"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder={isHindi ? 'जैसे: आरव शर्मा' : 'e.g., Aarav Sharma'}
                        className="block w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-paper border border-black/12 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-phone-input" className="block text-xs font-semibold text-ink mb-1">
                        {isHindi ? 'मोबाइल नंबर (भारत +91)' : 'Mobile Number (India +91)'}
                      </label>
                      <div className="flex items-center border border-black/12 rounded-xl bg-paper focus-within:bg-white focus-within:ring-2 focus-within:ring-ink overflow-hidden">
                        <span className="px-3.5 py-2.5 text-sm font-semibold text-slate-700 border-r border-black/10 bg-black/[0.03]">
                          +91
                        </span>
                        <input
                          id="auth-phone-input"
                          type="tel"
                          required
                          inputMode="numeric"
                          maxLength={15}
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="9876543210"
                          className="block w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-transparent focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full flex justify-center items-center h-11 px-5 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50 transition-colors"
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <span>{isHindi ? '6-अंकों का SMS OTP भेजें' : 'Send 6-Digit SMS OTP'}</span>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <button
                        type="button"
                        onClick={() => {
                          resetPhoneRecaptcha();
                          setVisibleRecaptcha((prev) => !prev);
                        }}
                        className="underline hover:text-ink"
                      >
                        {visibleRecaptcha
                          ? isHindi
                            ? 'ऑटो reCAPTCHA उपयोग करें'
                            : 'Use invisible reCAPTCHA'
                          : isHindi
                          ? 'OTP न आए? Visible reCAPTCHA आज़माएं'
                          : 'Having trouble? Try visible reCAPTCHA'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-semibold text-ink">
                        {isHindi ? '6-अंकों का SMS OTP दर्ज करें' : 'Enter 6-Digit SMS OTP'}
                      </span>
                      <div className="grid grid-cols-6 gap-2">
                        {otpDigits.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              otpRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            aria-label={`OTP digit ${idx + 1}`}
                            value={digit}
                            onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            className="h-12 text-center text-lg font-semibold bg-paper border border-black/15 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || otpCode.length < 6}
                      className="w-full flex justify-center items-center h-11 px-5 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50 transition-colors"
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <span>{isHindi ? 'OTP वेरिफाई करें और शुरू करें' : 'Verify OTP & Continue'}</span>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        disabled={loading || resendCooldown > 0}
                        onClick={() => void triggerSendOtp(visibleRecaptcha)}
                        className="inline-flex items-center gap-1 font-semibold text-ink disabled:text-slate-400"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {resendCooldown > 0
                            ? isHindi
                              ? `${resendCooldown}s में पुनः भेजें`
                              : `Resend in ${resendCooldown}s`
                            : isHindi
                            ? 'OTP दोबारा भेजें'
                            : 'Resend OTP'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setConfirmationResult(null);
                          setOtpDigits(['', '', '', '', '', '']);
                          setError('');
                          setInfoMsg('');
                          resetPhoneRecaptcha();
                        }}
                        className="text-slate-600 hover:text-ink underline"
                      >
                        {isHindi ? 'नंबर बदलें' : 'Change number'}
                      </button>
                    </div>
                  </form>
                )}
                <div id="recaptcha-container" className="flex justify-center" />
              </div>
            )}

            {/* TAB 2: PASSWORDLESS EMAIL LINK */}
            {activeTab === 'email' && (
              <form onSubmit={handleEmailLinkSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="auth-email-input" className="block text-xs font-semibold text-ink mb-1">
                    {needsEmailConfirm
                      ? isHindi
                        ? 'साइन-इन पूरा करने के लिए ईमेल की पुष्टि करें'
                        : 'Confirm your email to complete sign-in'
                      : isHindi
                      ? 'ईमेल पता (बिना पासवर्ड मैजिक लिंक)'
                      : 'Email Address (Passwordless Magic Link)'}
                  </label>
                  <input
                    id="auth-email-input"
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="student@example.com"
                    className="block w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-paper border border-black/12 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex justify-center items-center h-11 px-5 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50 transition-colors"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : needsEmailConfirm ? (
                    <span>{isHindi ? 'लॉगिन पूरा करें' : 'Complete Sign-In'}</span>
                  ) : emailLinkSent ? (
                    <span>{isHindi ? 'लिंक दोबारा भेजें' : 'Resend Magic Link'}</span>
                  ) : (
                    <span>{isHindi ? 'बिना पासवर्ड लॉगिन लिंक भेजें' : 'Send Passwordless Login Link'}</span>
                  )}
                </button>
              </form>
            )}

            {/* TAB 3: GOOGLE SIGN-IN */}
            {activeTab === 'google' && (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full flex justify-center items-center h-12 px-5 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50 transition-colors"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <svg
                        className="h-4 w-4 mr-2.5 bg-white rounded-full p-0.5"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                        />
                      </svg>
                      <span>{isHindi ? 'Google से तुरंत लॉगिन करें' : 'Continue with Google'}</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {activeTab !== 'google' && (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full flex justify-center items-center h-10 px-4 rounded-xl border border-black/12 bg-paper hover:bg-black/[0.05] text-xs font-semibold text-ink transition-colors"
                >
                  <span>{isHindi ? 'या तुरंत Google से लॉगिन करें' : 'Or sign in instantly with Google'}</span>
                </button>
              </div>
            )}

            <div className="pt-4 border-t border-black/[0.08] flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {isHindi
                  ? 'Firebase Authentication द्वारा सुरक्षित। आपका सारा डेटा केवल आपके खाते में स्थायी रूप से सेव रहता है।'
                  : 'Secured by Firebase Authentication. Every paper, note, and chat stays private to your account.'}
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
