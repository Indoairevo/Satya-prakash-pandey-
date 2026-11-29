import React, { useState, useEffect } from 'react';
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
  KeyRound,
} from 'lucide-react';

type AuthTab = 'phone' | 'google' | 'email';

const TARGET_LEVELS = [
  { value: 'Class 9', labelHi: 'कक्षा 9 (Class 9 · NCERT)', labelEn: 'Class 9 (NCERT)' },
  { value: 'Class 10 (Board)', labelHi: 'कक्षा 10 बोर्ड (Class 10 Board)', labelEn: 'Class 10 (Board Exam)' },
  { value: 'Class 11', labelHi: 'कक्षा 11 (Class 11 · Science/Maths)', labelEn: 'Class 11 (NCERT)' },
  { value: 'Class 12 (Board)', labelHi: 'कक्षा 12 बोर्ड (Class 12 Board)', labelEn: 'Class 12 (Board Exam)' },
  { value: 'JEE Foundation', labelHi: 'JEE Foundation (Class 9–12)', labelEn: 'JEE Foundation (Class 9–12)' },
  { value: 'NEET Foundation', labelHi: 'NEET Foundation (Class 9–12)', labelEn: 'NEET Foundation (Class 9–12)' },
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

  // Phone OTP state
  const [studentName, setStudentName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  // Email Magic Link state
  const [emailInput, setEmailInput] = useState('');
  const [emailLinkSent, setEmailLinkSent] = useState(false);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  // Cleanup reCAPTCHA on unmount
  useEffect(() => {
    return () => {
      resetPhoneRecaptcha();
    };
  }, []);

  // Automatically complete Firebase passwordless Email Link sign-in on redirect return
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
        ? 'यह लॉगिन तरीका अभी Firebase Console में चालू नहीं है। कृपया Google Sign-In का उपयोग करें या एडमिन से इसे चालू करवाएं।'
        : 'This sign-in method is not enabled in Firebase Console yet. Please use Google Sign-In or enable it in Firebase Authentication > Sign-in method.';
    }
    if (code === 'auth/invalid-phone-number') {
      return hindi ? 'मोबाइल नंबर सही नहीं है। 10 अंकों का नंबर लिखें।' : 'Invalid phone number. Please enter a valid 10-digit mobile number.';
    }
    if (code === 'auth/invalid-verification-code') {
      return hindi ? 'OTP गलत है। कृपया SMS में आया 6-अंकों का कोड जाँचें।' : 'Incorrect OTP code. Please check the 6-digit code sent via SMS.';
    }
    if (code === 'auth/code-expired') {
      return hindi ? 'OTP की समय-सीमा समाप्त हो गई। नया OTP मंगाएं।' : 'OTP has expired. Please request a new code.';
    }
    if (code === 'auth/too-many-requests') {
      return hindi ? 'बहुत अधिक प्रयास हुए। कृपया कुछ मिनट बाद प्रयास करें।' : 'Too many attempts. Please wait a few minutes before trying again.';
    }
    if (code === 'auth/unauthorized-domain') {
      return hindi
        ? 'यह डोमेन Firebase Authorized Domains में जुड़ा नहीं है।'
        : 'This domain is not added to Firebase Authorized Domains yet.';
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

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      const result = await sendPhoneOtp(phoneInput, 'recaptcha-container');
      setConfirmationResult(result);
      setInfoMsg(
        isHindi
          ? 'आपके मोबाइल नंबर पर 6-अंकों का OTP भेज दिया गया है।'
          : 'A 6-digit OTP has been sent to your mobile number.'
      );
    } catch (err: any) {
      setError(formatAuthError(err, isHindi));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setLoading(true);
    setError('');
    try {
      const signedInUser = await verifyPhoneOtp(
        confirmationResult,
        otpInput,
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
          ? 'साइन-इन लिंक आपके ईमेल पर भेज दिया गया है। अपना इनबॉक्स खोलें और लिंक पर क्लिक करें।'
          : 'A passwordless sign-in link has been sent to your email. Open your inbox and click the link.'
      );
    } catch (err: any) {
      setError(formatAuthError(err, isHindi));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(70% 50% at 50% 0%, #ffffff 0%, rgba(255,255,255,0) 70%), linear-gradient(180deg, #f5f5f7 0%, #ebecef 100%)',
        }}
      />

      <div className="relative z-10 container-site mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-[13px] font-medium text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHindi ? 'मुख्य पृष्ठ पर लौटें' : 'Back to EduSphere AI'}</span>
        </button>

        <div className="flex bg-black/[0.05] rounded-pill p-0.5 border border-black/[0.06]">
          <button
            type="button"
            onClick={() => setLanguage('hi')}
            className={`px-3 py-1 rounded-pill text-[11px] font-semibold transition-all ${
              isHindi ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            हिंदी
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-3 py-1 rounded-pill text-[11px] font-semibold transition-all ${
              !isHindi ? 'bg-white shadow-sm text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            EN
          </button>
        </div>
      </div>

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-[460px]">
        <div className="flex flex-col items-center text-center">
          <div className="h-12 w-12 rounded-2xl bg-ink text-white flex items-center justify-center shadow-sm mb-4">
            <svg width="22" height="18" viewBox="0 0 30 24" fill="none" aria-hidden="true">
              <path
                d="M15 2L2 8.5L15 15L28 8.5L15 2Z"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M6 12.5V18.5C6 20.5 10 22 15 22C20 22 24 20.5 24 18.5V12.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-muted">
            {isHindi ? 'कक्षा 9–12 बोर्ड · JEE / NEET फाउंडेशन' : 'Class 9–12 Board · JEE / NEET Foundation'}
          </p>
          <h1 className="mt-1.5 text-[30px] font-semibold tracking-[-0.04em] text-ink">
            {isHindi ? 'EduSphere में लॉगिन करें' : 'Sign in to EduSphere.'}
          </h1>
          <p className="mt-1.5 text-[13.5px] text-muted max-w-[380px]">
            {isHindi
              ? 'अपनी NCERT की PDF अपलोड करो, हिंदी में doubt पूछो, और exam जैसा test दो।'
              : 'Apni NCERT ki PDF upload karo, Hindi mein doubt pucho, aur exam jaisa test do.'}
          </p>
        </div>

        <div className="mt-7 bg-white py-7 px-6 sm:px-8 rounded-[26px] border border-black/[0.08] shadow-[0_30px_70px_rgba(0,0,0,0.07)] space-y-5">
          {/* Class / Board Selection */}
          <div>
            <label className="block text-[12px] font-medium text-ink mb-1.5">
              {isHindi ? 'अपनी कक्षा / लक्ष्य चुनें' : 'Select Your Class / Exam Goal'}
            </label>
            <select
              name="educationLevel"
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="block w-full px-3.5 py-2.5 text-[14px] bg-paper/60 border border-line rounded-xl focus:outline-none focus:border-ink transition-colors"
            >
              {TARGET_LEVELS.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {isHindi ? lvl.labelHi : lvl.labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Auth Method Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-paper p-1 rounded-2xl border border-black/[0.06]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('phone');
                setError('');
                setInfoMsg('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[12px] font-semibold transition-all ${
                activeTab === 'phone'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{isHindi ? 'फ़ोन OTP' : 'Phone OTP'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('google');
                setError('');
                setInfoMsg('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[12px] font-semibold transition-all ${
                activeTab === 'google'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('email');
                setError('');
                setInfoMsg('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[12px] font-semibold transition-all ${
                activeTab === 'email'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{isHindi ? 'ईमेल लिंक' : 'Email Link'}</span>
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-[12.5px] font-medium leading-snug">
              {error}
            </div>
          )}

          {infoMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-xl text-[12.5px] font-medium flex items-start gap-2 leading-snug">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* TAB 1: PHONE OTP */}
          {activeTab === 'phone' && (
            <div className="space-y-4">
              {!confirmationResult ? (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-medium text-ink mb-1">
                      {isHindi ? 'आपका नाम (वैकल्पिक)' : 'Your Name (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder={isHindi ? 'जैसे: आरव शर्मा' : 'e.g. Aarav Sharma'}
                      className="block w-full px-3.5 py-2.5 text-[14px] bg-paper/50 border border-line rounded-xl focus:outline-none focus:border-ink transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-ink mb-1">
                      {isHindi ? 'मोबाइल नंबर (भारत +91)' : 'Mobile Number (India +91)'}
                    </label>
                    <div className="flex items-center border border-line rounded-xl bg-paper/50 focus-within:border-ink overflow-hidden transition-colors">
                      <span className="px-3 py-2.5 text-[14px] font-semibold text-muted border-r border-line bg-black/[0.02]">
                        +91
                      </span>
                      <input
                        type="tel"
                        required
                        inputMode="numeric"
                        maxLength={15}
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="9876543210"
                        className="block w-full px-3 py-2.5 text-[14px] bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex justify-center items-center h-11 px-5 rounded-pill bg-ink text-white text-[14px] font-medium hover:bg-black disabled:opacity-50 transition-all shadow-sm"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <span>{isHindi ? 'SMS OTP भेजें' : 'Send SMS OTP'}</span>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-medium text-ink mb-1">
                      {isHindi ? '6-अंकों का OTP कोड दर्ज करें' : 'Enter 6-Digit OTP Code'}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="block w-full pl-10 pr-3.5 py-2.5 text-[16px] tracking-[0.25em] font-semibold bg-paper/50 border border-line rounded-xl focus:outline-none focus:border-ink transition-colors"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex justify-center items-center h-11 px-5 rounded-pill bg-ink text-white text-[14px] font-medium hover:bg-black disabled:opacity-50 transition-all shadow-sm"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <span>{isHindi ? 'OTP वेरिफाई करें और शुरू करें' : 'Verify OTP & Continue'}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setConfirmationResult(null);
                      setOtpInput('');
                      setError('');
                      setInfoMsg('');
                      resetPhoneRecaptcha();
                    }}
                    className="w-full text-center text-[12px] font-medium text-muted hover:text-ink transition-colors"
                  >
                    {isHindi ? 'नंबर बदलें या फिर से OTP भेजें' : 'Change number or resend OTP'}
                  </button>
                </form>
              )}
              <div id="recaptcha-container" />
            </div>
          )}

          {/* TAB 2: GOOGLE SIGN-IN */}
          {activeTab === 'google' && (
            <div className="space-y-3">
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full flex justify-center items-center h-12 px-5 rounded-pill bg-ink text-white text-[14px] font-medium hover:bg-black disabled:opacity-50 transition-all duration-200 ease-apple hover:-translate-y-px shadow-sm"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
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
                    <span>{isHindi ? 'Google से एक क्लिक में लॉगिन करें' : 'Continue with Google'}</span>
                  </>
                )}
              </button>
              <p className="text-[12px] text-muted text-center">
                {isHindi
                  ? 'बिना पासवर्ड याद रखे अपने Google खाते से सुरक्षित लॉगिन करें।'
                  : 'One-click secure sign-in using your Google account. No password needed.'}
              </p>
            </div>
          )}

          {/* TAB 3: PASSWORDLESS EMAIL LINK */}
          {activeTab === 'email' && (
            <form onSubmit={handleEmailLinkSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-ink mb-1">
                  {needsEmailConfirm
                    ? isHindi
                      ? 'साइन-इन पूरा करने के लिए ईमेल की पुष्टि करें'
                      : 'Confirm your email to finish sign-in'
                    : isHindi
                    ? 'ईमेल पता (बिना पासवर्ड मैजिक लिंक)'
                    : 'Email Address (Passwordless Magic Link)'}
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="student@example.com"
                  className="block w-full px-3.5 py-2.5 text-[14px] bg-paper/50 border border-line rounded-xl focus:outline-none focus:border-ink transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center items-center h-11 px-5 rounded-pill bg-ink text-white text-[14px] font-medium hover:bg-black disabled:opacity-50 transition-all shadow-sm"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : needsEmailConfirm ? (
                  <span>{isHindi ? 'लॉगिन पूरा करें' : 'Complete Sign-In'}</span>
                ) : emailLinkSent ? (
                  <span>{isHindi ? 'लिंक दोबारा भेजें' : 'Resend Sign-In Link'}</span>
                ) : (
                  <span>{isHindi ? 'बिना पासवर्ड लॉगिन लिंक भेजें' : 'Send Passwordless Login Link'}</span>
                )}
              </button>
            </form>
          )}

          {/* Quick alternative Google button when on Phone/Email tab */}
          {activeTab !== 'google' && (
            <div className="pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full flex justify-center items-center h-10 px-4 rounded-pill border border-black/10 bg-paper/70 hover:bg-paper text-[12.5px] font-medium text-ink transition-colors"
              >
                <span>{isHindi ? 'या तुरंत Google से लॉगिन करें' : 'Or sign in instantly with Google'}</span>
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-line flex items-start gap-2.5 text-[12px] text-muted leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              {isHindi
                ? 'Firebase Auth से सुरक्षित। कोई पासवर्ड ब्राउज़र में सेव नहीं होता — आपके PDF, डाउट्स और टेस्ट स्कोर पूरी तरह निजी रहते हैं।'
                : 'Protected by Firebase Authentication. Zero passwords stored locally — your PDFs, doubts, and scores stay private.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
