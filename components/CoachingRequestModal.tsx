import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { X, Building2, CheckCircle2, ArrowRight, AlertCircle } from 'lucide-react';
import { Language } from '../types';

interface CoachingRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
}

type StudentCountBand = '<50' | '50-150' | '150-500' | '500+';
type TargetTrackOption =
  | 'Class 9-10 Board'
  | 'Class 11-12 Board'
  | 'JEE / NEET Foundation'
  | 'All Tracks';

export const CoachingRequestModal: React.FC<CoachingRequestModalProps> = ({
  isOpen,
  onClose,
  language,
}) => {
  const isHindi = language === 'hi';
  const shouldReduce = useReducedMotion();

  const [contactName, setContactName] = useState('');
  const [instituteName, setInstituteName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [studentCount, setStudentCount] = useState<StudentCountBand>('50-150');
  const [targetTrack, setTargetTrack] = useState<TargetTrackOption>('All Tracks');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const resetAndClose = () => {
    setError(null);
    if (submittedRef) {
      setSubmittedRef(null);
      setContactName('');
      setInstituteName('');
      setPhone('');
      setEmail('');
      setCity('');
      setNotes('');
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const digits = phone.replace(/\D/g, '');
    if (contactName.trim().length < 2) {
      setError(isHindi ? 'कृपया अपना सही नाम दर्ज करें।' : 'Please enter your full name.');
      return;
    }
    if (instituteName.trim().length < 2) {
      setError(
        isHindi
          ? 'कृपया कोचिंग सेंटर या स्कूल का नाम दर्ज करें।'
          : 'Please enter your coaching centre or school name.'
      );
      return;
    }
    if (digits.length < 10 || digits.length > 13) {
      setError(
        isHindi
          ? 'कृपया 10 अंकों का सही मोबाइल / व्हाट्सएप नंबर दर्ज करें।'
          : 'Please enter a valid 10-digit mobile / WhatsApp number.'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(isHindi ? 'कृपया सही ईमेल पता दर्ज करें।' : 'Please enter a valid email address.');
      return;
    }
    if (city.trim().length < 2) {
      setError(isHindi ? 'कृपया शहर व राज्य दर्ज करें।' : 'Please enter your city and state.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/coaching/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName: contactName.trim(),
          instituteName: instituteName.trim(),
          phone: digits,
          email: email.trim(),
          city: city.trim(),
          studentCount,
          targetTrack,
          notes: notes.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error ||
            (isHindi
              ? 'रिक्वेस्ट भेजने में समस्या आई। कृपया पुनः प्रयास करें।'
              : 'Could not submit request. Please check your details and try again.')
        );
        return;
      }
      setSubmittedRef(data.requestId || 'EDU-B2B-CONFIRMED');
    } catch {
      setError(
        isHindi
          ? 'नेटवर्क त्रुटि। कृपया थोड़ी देर बाद पुनः प्रयास करें।'
          : 'Network error. Please try again in a moment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={shouldReduce ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduce ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coaching-request-title"
          onClick={resetAndClose}
        >
          <motion.div
            initial={shouldReduce ? undefined : { opacity: 0, y: 24, scale: 0.97 }}
            animate={shouldReduce ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduce ? undefined : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white text-ink rounded-[30px] border border-black/10 shadow-[0_30px_90px_rgba(0,0,0,0.35)] overflow-hidden my-auto"
          >
            {/* Header */}
            <div className="bg-night text-white px-6 py-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 mt-0.5">
                  <Building2 className="w-5 h-5 text-white" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="coaching-request-title" className="text-lg sm:text-xl font-semibold">
                    {isHindi
                      ? 'कोचिंग और शिक्षक एक्सेस रिक्वेस्ट'
                      : 'Coaching & Teacher Panel Request'}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {isHindi
                      ? 'पायलट बैच एक्सेस (₹2,000–₹5,000/माह) · 24 घंटे में हमारी टीम संपर्क करेगी'
                      : 'Early Pilot Access (₹2,000–₹5,000/mo) · Our team responds within 24 hours'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label={isHindi ? 'बंद करें' : 'Close dialog'}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 max-h-[78dvh] overflow-y-auto">
              {submittedRef ? (
                <div className="py-6 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                    <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-xl font-semibold text-ink">
                      {isHindi
                        ? 'आपकी कोचिंग रिक्वेस्ट प्राप्त हो गई है!'
                        : 'Your coaching request is confirmed!'}
                    </h3>
                    <p className="text-sm text-slate-600 max-w-md mx-auto">
                      {isHindi
                        ? 'हमारी टीम 24 घंटे के भीतर आपके व्हाट्सएप या ईमेल पर डेमो और बैच ऑनबोर्डिंग के लिए संपर्क करेगी।'
                        : 'Our onboarding team will reach out via WhatsApp or email within 24 hours to set up your demo and batches.'}
                    </p>
                  </div>
                  <div className="inline-block px-4 py-2.5 rounded-2xl bg-paper border border-black/[0.08] font-mono text-xs font-semibold text-ink tabular-nums">
                    {isHindi ? 'संदर्भ संख्या: ' : 'Reference ID: '}
                    {submittedRef}
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={resetAndClose}
                      className="px-6 py-3 min-h-[46px] rounded-full bg-ink text-white text-sm font-semibold hover:bg-black transition-colors"
                    >
                      {isHindi ? 'वापस जाएं' : 'Done'}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="coaching-contact-name"
                        className="block text-xs font-semibold text-ink mb-1.5"
                      >
                        {isHindi ? 'शिक्षक / डायरेक्टर का नाम *' : 'Teacher / Director Name *'}
                      </label>
                      <input
                        id="coaching-contact-name"
                        type="text"
                        required
                        maxLength={80}
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder={isHindi ? 'जैसे: राजेश शर्मा' : 'e.g. Rajesh Sharma'}
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="coaching-institute-name"
                        className="block text-xs font-semibold text-ink mb-1.5"
                      >
                        {isHindi ? 'कोचिंग / स्कूल का नाम *' : 'Coaching / Institute Name *'}
                      </label>
                      <input
                        id="coaching-institute-name"
                        type="text"
                        required
                        maxLength={120}
                        value={instituteName}
                        onChange={(e) => setInstituteName(e.target.value)}
                        placeholder={isHindi ? 'जैसे: संकल्प कोचिंग क्लासेस' : 'e.g. Sankalp Classes'}
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="coaching-phone"
                        className="block text-xs font-semibold text-ink mb-1.5"
                      >
                        {isHindi ? 'मोबाइल / व्हाट्सएप नंबर *' : 'Phone / WhatsApp Number *'}
                      </label>
                      <input
                        id="coaching-phone"
                        type="tel"
                        required
                        maxLength={16}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="coaching-email"
                        className="block text-xs font-semibold text-ink mb-1.5"
                      >
                        {isHindi ? 'ईमेल पता *' : 'Email Address *'}
                      </label>
                      <input
                        id="coaching-email"
                        type="email"
                        required
                        maxLength={120}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="director@institute.in"
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label
                        htmlFor="coaching-city"
                        className="block text-xs font-semibold text-ink mb-1.5"
                      >
                        {isHindi ? 'शहर व राज्य *' : 'City & State *'}
                      </label>
                      <input
                        id="coaching-city"
                        type="text"
                        required
                        maxLength={80}
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder={isHindi ? 'लखनऊ, यूपी' : 'Lucknow, UP'}
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="coaching-students"
                        className="block text-xs font-semibold text-ink mb-1.5"
                      >
                        {isHindi ? 'कुल छात्र संख्या' : 'Active Students'}
                      </label>
                      <select
                        id="coaching-students"
                        value={studentCount}
                        onChange={(e) => setStudentCount(e.target.value as StudentCountBand)}
                        className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink"
                      >
                        <option value="<50">{isHindi ? '50 से कम' : 'Under 50'}</option>
                        <option value="50-150">50 – 150</option>
                        <option value="150-500">150 – 500</option>
                        <option value="500+">500+</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="coaching-track"
                        className="block text-xs font-semibold text-ink mb-1.5"
                      >
                        {isHindi ? 'मुख्य कक्षाएं' : 'Primary Batches'}
                      </label>
                      <select
                        id="coaching-track"
                        value={targetTrack}
                        onChange={(e) => setTargetTrack(e.target.value as TargetTrackOption)}
                        className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink"
                      >
                        <option value="All Tracks">
                          {isHindi ? 'कक्षा 9–12 + फाउंडेशन' : 'All (9–12 + Foundation)'}
                        </option>
                        <option value="Class 9-10 Board">
                          {isHindi ? 'कक्षा 9–10 बोर्ड' : 'Class 9–10 Board'}
                        </option>
                        <option value="Class 11-12 Board">
                          {isHindi ? 'कक्षा 11–12 बोर्ड' : 'Class 11–12 Board'}
                        </option>
                        <option value="JEE / NEET Foundation">JEE / NEET Foundation</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="coaching-notes"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      {isHindi
                        ? 'आपकी विशेष ज़रूरत (वैकल्पिक)'
                        : 'Specific Requirements (Optional)'}
                    </label>
                    <textarea
                      id="coaching-notes"
                      rows={3}
                      maxLength={600}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={
                        isHindi
                          ? 'जैसे: साप्ताहिक टेस्ट पेपर, हिंदी माध्यम NCERT PDF लाइब्रेरी, या बैच रिपोर्ट...'
                          : 'e.g. Weekly board test papers, shared Hindi NCERT notes, or weak-student reports...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-paper border border-black/12 text-sm text-ink focus:outline-none focus:border-ink resize-none"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p className="text-xs text-slate-600">
                      {isHindi
                        ? 'कोई अग्रिम शुल्क नहीं · पहले निःशुल्क डेमो'
                        : 'Zero upfront cost · Free onboarding demo'}
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-full bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-60 transition-colors"
                    >
                      <span>
                        {submitting
                          ? isHindi
                            ? 'भेजा जा रहा है…'
                            : 'Submitting…'
                          : isHindi
                            ? 'रिक्वेस्ट भेजें'
                            : 'Submit Request'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
