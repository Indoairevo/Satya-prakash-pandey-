import React, { useRef, useEffect, useState, useCallback, createContext, useContext } from 'react';
import { Outlet, useNavigate, useLocation, NavLink } from 'react-router-dom';
import { motion, useScroll, useSpring, useReducedMotion } from 'motion/react';
import { useAppContext } from '../App';
import { logoutUser } from '../services/authService';
import { fetchUsageStatus, PaidPlanId, UsageStatus } from '../services/paymentService';
import { UpgradeModal } from './UpgradeModal';
import { BackgroundJobsPill } from './BackgroundJobsPill';
import { PWAInstallButton, OfflineIndicator } from './PWAControls';
import {
  ArrowLeft,
  LogOut,
  FileText,
  MessageSquare,
  ClipboardCheck,
  Shield,
  Zap,
  Home,
  LayoutGrid,
  X,
  Layers,
  Calendar,
  BookOpen,
  HelpCircle,
  Timer,
  NotebookPen,
  CheckCircle2,
  ChevronDown,
  WifiOff,
} from 'lucide-react';

export const DashboardScrollContext = createContext<React.RefObject<HTMLElement | null> | null>(
  null
);

export const useDashboardScrollContainer = () => useContext(DashboardScrollContext);

export const Layout: React.FC = () => {
  const { user, setUser, language, setLanguage, t } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const isHindi = language === 'hi';
  const shouldReduceMotion = useReducedMotion();

  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradePlan, setUpgradePlan] = useState<PaidPlanId>('plus');
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>(undefined);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && !navigator.onLine
  );

  const { scrollYProgress } = useScroll({
    container: mainRef,
  });
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    restDelta: 0.001,
  });

  const loadUsage = useCallback(() => {
    fetchUsageStatus()
      .then((u) => {
        if (u) setUsage(u);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadUsage();
  }, [loadUsage, location.pathname]);

  useEffect(() => {
    setMoreOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (ev: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(ev.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    try {
      const pendingPlan = sessionStorage.getItem('edusphere_checkout_plan');
      if (pendingPlan === 'plus' || pendingPlan === 'pro') {
        sessionStorage.removeItem('edusphere_checkout_plan');
        setUpgradePlan(pendingPlan);
        setUpgradeReason(
          isHindi
            ? `आपने ${pendingPlan === 'pro' ? 'Pro (₹499/माह)' : 'Plus (₹199/माह)'} प्लान चुना है। Razorpay के माध्यम से पूरा करें।`
            : `Complete your ${pendingPlan === 'pro' ? 'Pro (₹499/mo)' : 'Plus (₹199/mo)'} upgrade via Razorpay.`
        );
        setUpgradeOpen(true);
      }
    } catch {
      // ignore storage errors
    }

    const handleQuotaExceeded = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail || {};
      setUpgradePlan('plus');
      setUpgradeReason(
        detail.error ||
          (isHindi
            ? 'आज की फ्री सीमा पूरी हो गई है। असीमित पढ़ाई के लिए Plus (₹199/माह) या Pro (₹499/माह) पर अपग्रेड करें।'
            : 'Daily free limit reached. Upgrade to Plus (₹199/mo) or Pro (₹499/mo) to continue without interruption.')
      );
      setUpgradeOpen(true);
      loadUsage();
    };

    window.addEventListener('edusphere:quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('edusphere:quota-exceeded', handleQuotaExceeded);
  }, [isHindi, loadUsage]);

  const handleLogout = async () => {
    setAccountOpen(false);
    try {
      await logoutUser();
    } catch {
      // Proceed to clear state even if signOut throws
    }
    setUser(null);
    navigate('/');
  };

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  const isDashboardHome = location.pathname === '/dashboard';
  const isFullHeightRoute =
    location.pathname === '/dashboard/doubt-chat' || location.pathname === '/dashboard/chat';

  const heroNavItems = [
    {
      to: '/dashboard/documind',
      label: t.navDocuMind,
      shortLabel: t.navDocuMindShort,
      icon: FileText,
    },
    {
      to: '/dashboard/doubt-chat',
      label: t.navDoubt,
      shortLabel: t.navDoubtShort,
      icon: MessageSquare,
    },
    {
      to: '/dashboard/model-paper',
      label: t.navTests,
      shortLabel: t.navTestsShort,
      icon: ClipboardCheck,
    },
  ];

  const supportDrawerItems = [
    { to: '/dashboard/quiz', label: t.quiz, icon: CheckCircle2 },
    { to: '/dashboard/flashcards', label: t.navFlashcards, icon: Layers },
    { to: '/dashboard/planner', label: t.navStudyPlanner, icon: Calendar },
    { to: '/dashboard/notes-gen', label: t.navNotesGenerator, icon: BookOpen },
    { to: '/dashboard/questions-gen', label: t.navQuestionBank, icon: HelpCircle },
    { to: '/dashboard/focus', label: t.navFocusTimer, icon: Timer },
    { to: '/dashboard/notebook', label: t.navNotebook, icon: NotebookPen },
  ];

  return (
    <DashboardScrollContext.Provider value={mainRef}>
      <div className="flex flex-col h-dvh bg-paper text-ink relative font-sans antialiased overflow-hidden">
        {/* Container-Linked Scroll Progress Bar */}
        {!shouldReduceMotion && !isFullHeightRoute && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX }}
            className="fixed top-0 left-0 right-0 h-[2.5px] bg-ink origin-left z-[60] pointer-events-none"
          />
        )}

        {/* Unified Minimal Top Header — Uncrowded on Tablet & Desktop */}
        <header className="print:hidden sticky top-0 z-50 bg-paper/90 backdrop-blur-xl border-b border-black/[0.08] shrink-0">
          <div className="container-site h-14 sm:h-16 flex justify-between items-center gap-3">
            {/* Left: Back + Brand */}
            <div className="flex items-center gap-2.5 min-w-0">
              {!isDashboardHome && (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-black/12 bg-white hover:bg-black/[0.04] transition-colors shrink-0"
                  aria-label={t.navBack}
                  title={t.navBack}
                >
                  <ArrowLeft className="w-4 h-4 text-ink" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-2.5 group text-left rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                aria-label={`EduSphere AI — ${t.dashboard}`}
              >
                <div className="w-8 h-8 rounded-xl bg-ink text-white flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                  <svg width="16" height="14" viewBox="0 0 30 24" fill="none" aria-hidden="true">
                    <path
                      d="M15 2L2 8.5L15 15L28 8.5L15 2Z"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M6 12.5V18.5C6 20.5 10 22 15 22C20 22 24 20.5 24 18.5V12.5"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <span className="font-semibold text-[15px] text-ink tracking-[-0.02em] whitespace-nowrap">
                  EduSphere AI
                </span>
              </button>
            </div>

            {/* Center: 3 Hero Features Navigation on Desktop (>= xl) */}
            <nav
              aria-label={isHindi ? 'मुख्य अध्ययन फीचर्स' : 'Core Study Features'}
              className="hidden xl:flex items-center gap-1 bg-black/[0.04] p-1 rounded-xl border border-black/[0.06]"
            >
              {heroNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-ink text-white'
                          : 'text-slate-700 hover:text-ink hover:bg-white'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            {/* Right: Compact Language Switch + PWA Install + Quota + Consolidated Account Dropdown */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden md:block">
                <PWAInstallButton language={language} compact />
              </div>
              {/* Compact Quota indicator on >= md */}
              {usage && !usage.isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setUpgradeReason(undefined);
                    setUpgradePlan(usage.plan === 'plus' ? 'pro' : 'plus');
                    setUpgradeOpen(true);
                  }}
                  aria-label={
                    usage.plan === 'free'
                      ? isHindi
                        ? `${usage.remaining}/${usage.limit} दैनिक फ्री प्रश्न शेष — अपग्रेड करें`
                        : `${usage.remaining}/${usage.limit} daily free doubts remaining — upgrade`
                      : `${usage.plan.toUpperCase()} Plan`
                  }
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 h-9 rounded-xl text-xs font-semibold border border-black/12 bg-white text-ink hover:bg-ink hover:text-white transition-colors whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  {usage.plan === 'free' ? (
                    <span>
                      {usage.remaining}/{usage.limit} {isHindi ? 'शेष' : 'left'}
                    </span>
                  ) : (
                    <span className="uppercase">{usage.plan}</span>
                  )}
                </button>
              )}

              {/* Language Segmented Control */}
              <div
                className="flex bg-black/[0.05] rounded-xl p-0.5 border border-black/[0.08]"
                role="group"
                aria-label={isHindi ? 'भाषा चुनें' : 'Select language'}
              >
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  aria-pressed={language === 'hi'}
                  aria-label="हिंदी में बदलें"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    language === 'hi' ? 'bg-ink text-white' : 'text-slate-700 hover:text-ink'
                  }`}
                >
                  हिंदी
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  aria-pressed={language === 'en'}
                  aria-label="Switch to English"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    language === 'en' ? 'bg-white text-ink shadow-xs' : 'text-slate-700 hover:text-ink'
                  }`}
                >
                  EN
                </button>
              </div>

              {/* Consolidated Account Menu (Profile + Upgrade + Admin + Logout) */}
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  aria-label={t.navProfile}
                  className="inline-flex items-center gap-2 h-9 px-2.5 rounded-xl bg-white border border-black/12 hover:bg-black/[0.03] transition-colors"
                >
                  {user?.picture ? (
                    <img
                      src={user.picture}
                      alt={user.name || 'Student avatar'}
                      className="w-6 h-6 rounded-lg object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-6 h-6 rounded-lg bg-ink text-white flex items-center justify-center text-xs font-semibold"
                    >
                      {user?.name?.charAt(0) || 'S'}
                    </span>
                  )}
                  <span className="hidden md:inline text-xs font-semibold text-ink max-w-[90px] truncate">
                    {user?.name?.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-black/10 shadow-[0_8px_24px_rgba(0,0,0,0.08)] p-2 z-50 space-y-1"
                  >
                    <div className="px-3 py-2.5 border-b border-black/[0.06]">
                      <p className="text-sm font-semibold text-ink truncate">{user?.name || 'Student'}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {user?.educationLevel || 'Class 10 (Board)'}
                      </p>
                    </div>

                    {usage && !usage.isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountOpen(false);
                          setUpgradeReason(undefined);
                          setUpgradePlan(usage.plan === 'plus' ? 'pro' : 'plus');
                          setUpgradeOpen(true);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-ink hover:bg-paper transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Zap className="w-4 h-4 text-ink" aria-hidden="true" />
                          <span>{isHindi ? 'प्लान अपग्रेड करें' : 'Upgrade Plan'}</span>
                        </span>
                        <span className="text-slate-600 uppercase">{usage.plan}</span>
                      </button>
                    )}

                    {user?.isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountOpen(false);
                          navigate('/dashboard/admin');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-ink hover:bg-paper transition-colors"
                      >
                        <Shield className="w-4 h-4 text-ink" aria-hidden="true" />
                        <span>{t.navAdminPanel}</span>
                      </button>
                    )}

                    <PWAInstallButton language={language} />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>{t.logout}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {isOffline && (
          <div
            role="status"
            className="shrink-0 flex items-center justify-center gap-2 px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs font-medium"
          >
            <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isHindi
                ? 'ऑफलाइन मोड · सेव किए गए पेपर और नोट्स उपलब्ध हैं; AI सुविधाओं के लिए इंटरनेट चाहिए।'
                : 'Offline mode · Saved papers and notes are available; AI features need internet.'}
            </span>
          </div>
        )}

        {/* Main Content Area */}
        <main
          ref={mainRef}
          className={`flex-1 min-h-0 scroll-smooth ${
            isFullHeightRoute ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'
          }`}
        >
          <div
            className={
              isFullHeightRoute
                ? 'w-full flex-1 min-h-0 flex flex-col pb-[68px] xl:pb-0'
                : 'container-site py-6 sm:py-8 pb-24 xl:pb-14'
            }
          >
            <Outlet />
          </div>
        </main>

        {/* Mobile & Tablet Bottom Navigation Bar (< xl) */}
        <nav
          aria-label={isHindi ? 'प्राथमिक नेविगेशन' : 'Primary Navigation'}
          className="print:hidden xl:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-black/[0.08] px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-5 gap-1 max-w-xl mx-auto">
            <NavLink
              to="/dashboard"
              end
              aria-label={t.home}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-1.5 min-h-[48px] rounded-xl text-xs font-semibold transition-colors ${
                  isActive ? 'bg-ink text-white' : 'text-slate-700 hover:bg-paper'
                }`
              }
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span className="leading-none">{t.home}</span>
            </NavLink>

            <NavLink
              to="/dashboard/documind"
              aria-label={t.navDocuMind}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-1.5 min-h-[48px] rounded-xl text-xs font-semibold transition-colors ${
                  isActive ? 'bg-ink text-white' : 'text-slate-700 hover:bg-paper'
                }`
              }
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span className="leading-none">{t.navDocuMindShort}</span>
            </NavLink>

            <NavLink
              to="/dashboard/doubt-chat"
              aria-label={t.navDoubt}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-1.5 min-h-[48px] rounded-xl text-xs font-semibold transition-colors ${
                  isActive ? 'bg-ink text-white' : 'text-slate-700 hover:bg-paper'
                }`
              }
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              <span className="leading-none">{t.navDoubtShort}</span>
            </NavLink>

            <NavLink
              to="/dashboard/model-paper"
              aria-label={t.navTests}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-1.5 min-h-[48px] rounded-xl text-xs font-semibold transition-colors ${
                  isActive ? 'bg-ink text-white' : 'text-slate-700 hover:bg-paper'
                }`
              }
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span className="leading-none">{t.navTestsShort}</span>
            </NavLink>

            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              aria-label={t.navMore}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 min-h-[48px] rounded-xl text-xs font-semibold transition-colors ${
                moreOpen ? 'bg-ink text-white' : 'text-slate-700 hover:bg-paper'
              }`}
            >
              <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              <span className="leading-none">{t.navMore}</span>
            </button>
          </div>
        </nav>

        {/* Mobile & Tablet Support Tools Drawer */}
        {moreOpen && (
          <div
            className="xl:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/35 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label={t.navSupportTools}
            onClick={() => setMoreOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl p-5 pb-8 border-t border-black/10 shadow-[0_-8px_28px_rgba(0,0,0,0.12)] max-h-[80dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-ink">{t.navSupportTools}</h2>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label={t.navCloseMenu}
                  className="w-9 h-9 rounded-xl bg-paper text-ink border border-black/[0.08] flex items-center justify-center hover:bg-black/[0.05]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {supportDrawerItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMoreOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 p-3.5 rounded-xl border text-sm font-semibold transition-colors min-h-[48px] ${
                          isActive
                            ? 'bg-ink text-white border-ink'
                            : 'bg-paper text-ink border-black/[0.08] hover:bg-black/[0.04]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
                {user?.isAdmin && (
                  <NavLink
                    to="/dashboard/admin"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 p-3.5 rounded-xl border bg-ink text-white border-ink text-sm font-semibold min-h-[48px]"
                  >
                    <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.navAdminPanel}</span>
                  </NavLink>
                )}
              </div>
            </div>
          </div>
        )}

        <UpgradeModal
          isOpen={upgradeOpen}
          onClose={() => setUpgradeOpen(false)}
          defaultPlan={upgradePlan}
          reasonMessage={upgradeReason}
          user={user}
          onUpgraded={() => {
            loadUsage();
          }}
        />

        <BackgroundJobsPill language={language} />
        <OfflineIndicator language={language} />
      </div>
    </DashboardScrollContext.Provider>
  );
};
