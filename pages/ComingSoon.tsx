import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Clock, FileText, MessageSquare, ClipboardCheck } from 'lucide-react';
import { useAppContext } from '../App';
import { getFeatureByKey } from '../config/featureBuckets';

interface ComingSoonProps {
  featureKey: string;
}

export const ComingSoon: React.FC<ComingSoonProps> = ({ featureKey }) => {
  const { language } = useAppContext();
  const navigate = useNavigate();
  const isHindi = language === 'hi';
  const feature = getFeatureByKey(featureKey);

  const title = feature
    ? isHindi
      ? feature.titleHi
      : feature.titleEn
    : isHindi
    ? 'नया फ़ीचर जल्द आ रहा है'
    : 'Feature Coming Soon';

  const description = feature
    ? isHindi
      ? feature.descHi
      : feature.descEn
    : isHindi
    ? 'हम इस मॉड्यूल को कक्षा 9–12 के छात्रों के लिए और बेहतर बना रहे हैं।'
    : 'We are polishing this module for Class 9–12 students before public launch.';

  const tierCaption = feature
    ? isHindi
      ? feature.tierLabelHi
      : feature.tierLabelEn
    : isHindi
    ? 'जल्द आ रहा है'
    : 'Coming Soon';

  return (
    <div className="max-w-3xl mx-auto py-8 sm:py-12 space-y-8 animate-fade-in">
      <div className="bg-white rounded-[28px] border border-black/[0.08] p-7 sm:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-3 text-[12px] font-medium text-muted">
          <Clock className="w-4 h-4 text-ink shrink-0" />
          <span>{isHindi ? 'जल्द आ रहा है' : 'Coming Soon'}</span>
          <span aria-hidden="true">·</span>
          <span>{tierCaption}</span>
        </div>

        <h1 className="mt-4 text-2xl sm:text-[34px] font-semibold tracking-[-0.035em] text-ink leading-[1.15]">
          {title}
        </h1>

        <p className="mt-3 text-[15px] leading-[1.65] text-muted max-w-2xl">
          {description}
        </p>

        <div className="mt-6 pt-6 border-t border-line text-[13.5px] text-ink/80 leading-relaxed">
          {isHindi
            ? 'अभी हम इसे टेस्ट और कैलिब्रेट कर रहे हैं ताकि आपको बिल्कुल सटीक NCERT और परीक्षा-स्तरीय अनुभव मिले। तब तक नीचे दिए गए मुख्य टूल्स से अपनी पढ़ाई जारी रखें।'
            : 'We are actively validating accuracy, exam datasets, and unit costs before opening this feature to all students. Meanwhile, continue studying with your active core workspace below.'}
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-pill bg-ink text-white text-[13.5px] font-semibold hover:bg-black transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isHindi ? 'डैशबोर्ड पर लौटें' : 'Back to Dashboard'}</span>
          </button>
        </div>
      </div>

      {/* Quick Return to 3 Active Hero Features */}
      <div className="space-y-3">
        <p className="text-[12px] font-medium text-muted">
          {isHindi ? 'अभी लाइव 3 मुख्य टूल्स' : 'Active right now in your workspace'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {[
            {
              to: '/dashboard/documind',
              icon: FileText,
              labelHi: 'DocuMind PDF',
              labelEn: 'DocuMind PDF',
              subHi: 'NCERT PDF से सवाल पूछें',
              subEn: 'Upload NCERT PDF',
            },
            {
              to: '/dashboard/doubt-chat',
              icon: MessageSquare,
              labelHi: 'AI Doubt Solver',
              labelEn: 'AI Doubt Solver',
              subHi: 'हिंदी में स्टेप-बाय-स्टेप हल',
              subEn: 'Step-by-step Hindi/EN help',
            },
            {
              to: '/dashboard/model-paper',
              icon: ClipboardCheck,
              labelHi: 'Model Paper & Quiz',
              labelEn: 'Model Paper & Quiz',
              subHi: 'बोर्ड परीक्षा जैसा अभ्यास',
              subEn: 'Board-style mock practice',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => navigate(item.to)}
                className="group text-left p-5 rounded-[20px] bg-white border border-black/[0.08] hover:border-black/20 transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-paper border border-black/[0.06] flex items-center justify-center text-ink">
                    <Icon className="w-4 h-4" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-muted-2 group-hover:text-ink transition-colors" />
                </div>
                <div>
                  <div className="text-[14px] font-semibold text-ink">
                    {isHindi ? item.labelHi : item.labelEn}
                  </div>
                  <div className="text-[12px] text-muted mt-0.5">
                    {isHindi ? item.subHi : item.subEn}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
