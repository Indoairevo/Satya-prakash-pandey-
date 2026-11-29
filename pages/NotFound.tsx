import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowLeft, Home } from 'lucide-react';
import { useAppContext } from '../App';

export const NotFound: React.FC = () => {
  const { language, user } = useAppContext();
  const isHindi = language === 'hi';

  return (
    <div className="min-h-dvh bg-paper text-ink flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white border border-black/10 rounded-2xl p-8 text-center shadow-xs space-y-6">
        <div
          className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 border border-black/5 flex items-center justify-center text-ink"
          aria-hidden="true"
        >
          <Compass className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">404</p>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {isHindi ? 'यह पेज नहीं मिला' : 'Page not found'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isHindi
              ? 'आप जिस लिंक को खोलना चाहते हैं वह मौजूद नहीं है या बदल दिया गया है।'
              : 'The page you requested does not exist or may have moved.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <Link
            to={user ? '/dashboard' : '/'}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-ink text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>
              {user
                ? isHindi
                  ? 'डैशबोर्ड पर लौटें'
                  : 'Back to Dashboard'
                : isHindi
                  ? 'होम पेज पर जाएं'
                  : 'Go to Home'}
            </span>
          </Link>
          {user && (
            <Link
              to="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-slate-100 text-ink text-sm font-semibold hover:bg-slate-200 transition-colors"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>{isHindi ? 'मुख्य पृष्ठ' : 'Landing Page'}</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};
