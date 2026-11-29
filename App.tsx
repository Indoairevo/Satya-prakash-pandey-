import React, { useState, createContext, useContext, useEffect, Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { User, Language } from './types';
import {
  subscribeToAuthState,
  awardServerXP,
  authFetch,
  isPendingEmailSignInLink,
} from './services/authService';
import { APP_TRANSLATIONS } from './translations';
import { identifyTelemetryUser } from './services/telemetryService';

// Code-split every route into its own chunk so Landing loads fast on 4G Android devices
const Landing = lazy(() => import('./pages/Landing').then((m) => ({ default: m.Landing })));
const Register = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })));
const Layout = lazy(() => import('./components/Layout').then((m) => ({ default: m.Layout })));
const DashboardHome = lazy(() => import('./pages/DashboardHome').then((m) => ({ default: m.DashboardHome })));
const News = lazy(() => import('./pages/News').then((m) => ({ default: m.News })));
const Learn = lazy(() => import('./pages/Learn').then((m) => ({ default: m.Learn })));
const DeepDive = lazy(() => import('./pages/DeepDive').then((m) => ({ default: m.DeepDive })));
const Quiz = lazy(() => import('./pages/Quiz').then((m) => ({ default: m.Quiz })));
const Chatbot = lazy(() => import('./pages/Chatbot').then((m) => ({ default: m.Chatbot })));
const DoubtChat = lazy(() => import('./pages/DoubtChat').then((m) => ({ default: m.DoubtChat })));
const Competition = lazy(() => import('./pages/Competition').then((m) => ({ default: m.Competition })));
const Notebook = lazy(() => import('./pages/Notebook').then((m) => ({ default: m.Notebook })));
const DocuMind = lazy(() => import('./pages/DocuMind').then((m) => ({ default: m.DocuMind })));
const CareerCompass = lazy(() => import('./pages/CareerCompass').then((m) => ({ default: m.CareerCompass })));
const MindMap = lazy(() => import('./pages/MindMap').then((m) => ({ default: m.MindMap })));
const StudyPlanner = lazy(() => import('./pages/StudyPlanner').then((m) => ({ default: m.StudyPlanner })));
const GeoQuest = lazy(() => import('./pages/GeoQuest').then((m) => ({ default: m.GeoQuest })));
const CodeLab = lazy(() => import('./pages/CodeLab').then((m) => ({ default: m.CodeLab })));
const NotebookLM = lazy(() => import('./pages/NotebookLM').then((m) => ({ default: m.NotebookLM })));
const LinguaSphere = lazy(() => import('./pages/LinguaSphere').then((m) => ({ default: m.LinguaSphere })));
const GlobalSearch = lazy(() => import('./pages/GlobalSearch').then((m) => ({ default: m.GlobalSearch })));
const AudioStudio = lazy(() => import('./pages/AudioStudio').then((m) => ({ default: m.AudioStudio })));
const LiveTutor = lazy(() => import('./pages/LiveTutor').then((m) => ({ default: m.LiveTutor })));
const CinematicStudio = lazy(() => import('./pages/CinematicStudio').then((m) => ({ default: m.CinematicStudio })));
const ScholarLens = lazy(() => import('./pages/ScholarLens').then((m) => ({ default: m.ScholarLens })));
const ScholarSlides = lazy(() => import('./pages/ScholarSlides').then((m) => ({ default: m.ScholarSlides })));
const CloudNode = lazy(() => import('./pages/CloudNode').then((m) => ({ default: m.CloudNode })));
const DataSheet = lazy(() => import('./pages/DataSheet').then((m) => ({ default: m.DataSheet })));
const CinemaHub = lazy(() => import('./pages/CinemaHub').then((m) => ({ default: m.CinemaHub })));
const StudyBuddy = lazy(() => import('./pages/StudyBuddy').then((m) => ({ default: m.StudyBuddy })));
const NotesGenerator = lazy(() => import('./pages/NotesGenerator').then((m) => ({ default: m.NotesGenerator })));
const QuestionGenerator = lazy(() => import('./pages/QuestionGenerator').then((m) => ({ default: m.QuestionGenerator })));
const ModelPaperGenerator = lazy(() => import('./pages/ModelPaper').then((m) => ({ default: m.ModelPaperGenerator })));
const Flashcards = lazy(() => import('./pages/Flashcards').then((m) => ({ default: m.Flashcards })));
const FocusMode = lazy(() => import('./pages/FocusMode').then((m) => ({ default: m.FocusMode })));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const ComingSoon = lazy(() => import('./pages/ComingSoon').then((m) => ({ default: m.ComingSoon })));
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })));

export const TRANSLATIONS = APP_TRANSLATIONS;
export type TranslationMap = Record<keyof typeof TRANSLATIONS.en, string>;

interface AppContextType {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  language: Language;
  setLanguage: React.Dispatch<React.SetStateAction<Language>>;
  t: TranslationMap;
  addXP: (amount: number) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within a AppProvider');
  return context;
};

const RouteLoader: React.FC = () => (
  <div
    className="min-h-[60dvh] bg-paper flex flex-col items-center justify-center gap-3 p-6"
    role="status"
    aria-label="Loading page"
  >
    <div className="w-8 h-8 rounded-full border-2 border-ink border-t-transparent animate-spin" />
    <span className="text-sm font-medium text-slate-600">लोड हो रहा है... / Loading...</span>
  </div>
);

/**
 * Shared server-verified admin hook used by both AdminRoute and ComingSoonRoute.
 * Always consults /api/auth/me as the single authoritative source (supporting custom claims,
 * /admins directory, and backend admin allowlist consistently).
 */
const useVerifiedAdmin = () => {
  const { user, setUser } = useAppContext();
  const [status, setStatus] = useState<'checking' | 'allowed' | 'denied'>('checking');

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setStatus('denied');
      return;
    }

    setStatus('checking');
    authFetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const allowed = data?.isAdmin === true;
        setStatus(allowed ? 'allowed' : 'denied');
        if (allowed && !user.isAdmin) {
          setUser((prev) => (prev && prev.id === user.id ? { ...prev, isAdmin: true } : prev));
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('denied');
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return status;
};

const AdminRoute: React.FC<{ children: React.ReactNode; showLabBanner?: boolean }> = ({
  children,
  showLabBanner = false,
}) => {
  const status = useVerifiedAdmin();
  const navigate = useNavigate();

  if (status === 'checking') {
    return <RouteLoader />;
  }

  if (status !== 'allowed') {
    return <Navigate to="/dashboard" replace />;
  }

  if (!showLabBanner) {
    return <>{children}</>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-night-2 text-white border border-white/10 text-xs">
        <span>Admin-Only Lab · Hidden from student interface</span>
        <button
          type="button"
          onClick={() => navigate('/dashboard/admin')}
          className="font-semibold text-white underline underline-offset-4 hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
        >
          Back to Admin Console
        </button>
      </div>
      {children}
    </div>
  );
};

const ComingSoonRoute: React.FC<{ featureKey: string; children: React.ReactNode }> = ({
  featureKey,
  children,
}) => {
  const status = useVerifiedAdmin();
  const navigate = useNavigate();

  if (status === 'checking') {
    return <RouteLoader />;
  }

  if (status === 'allowed') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-night-2 text-white border border-white/10 text-xs">
          <span>Admin Preview · Students currently see "Coming Soon" for this route</span>
          <button
            type="button"
            onClick={() => navigate('/dashboard/admin')}
            className="font-semibold text-white underline underline-offset-4 hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
          >
            Back to Admin Console
          </button>
        </div>
        {children}
      </div>
    );
  }

  return <ComingSoon featureKey={featureKey} />;
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [language, setLanguage] = useState<Language>('hi');

  useEffect(() => {
    document.documentElement.lang = language === 'hi' ? 'hi' : 'en';
  }, [language]);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState((authedUser) => {
      setUser(authedUser);
      identifyTelemetryUser(authedUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const addXP = (amount: number) => {
    if (!amount || !Number.isFinite(amount) || amount <= 0) return;
    const activeUid = user?.id;
    if (!activeUid) return;

    void awardServerXP(amount).then((serverProgress) => {
      if (!serverProgress) return;
      setUser((prev) => {
        if (!prev || prev.id !== activeUid) return prev;
        return {
          ...prev,
          points: serverProgress.points,
          streak: serverProgress.streak,
          badges: serverProgress.badges,
        };
      });
    });
  };

  const value: AppContextType = {
    user,
    setUser,
    language,
    setLanguage,
    t: TRANSLATIONS[language],
    addXP,
  };
  const hasPendingEmailLink = !user && isPendingEmailSignInLink();

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AppContext.Provider value={value}>
          <HashRouter>
            <Suspense fallback={<RouteLoader />}>
              <Routes>
                <Route
                  path="/"
                  element={hasPendingEmailLink ? <Navigate to="/register" replace /> : <Landing />}
                />
                <Route path="/register" element={<Register />} />
                <Route
                  path="/dashboard"
                  element={
                    !authReady ? (
                      <div className="min-h-dvh bg-paper flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full border-2 border-ink border-t-transparent animate-spin" />
                      </div>
                    ) : user ? (
                      <Layout />
                    ) : (
                      <Navigate to="/register" replace />
                    )
                  }
                >
                  {/* BUCKET 1: LIVE STUDENT WORKSPACE (3 Hero + 6 Support) */}
                  <Route index element={<DashboardHome />} />
                  <Route path="documind" element={<DocuMind />} />
                  <Route path="doubt-chat" element={<DoubtChat />} />
                  <Route path="study-buddy" element={<StudyBuddy />} />
                  <Route path="model-paper" element={<ModelPaperGenerator />} />
                  <Route path="quiz" element={<Quiz />} />
                  <Route path="flashcards" element={<Flashcards />} />
                  <Route path="planner" element={<StudyPlanner />} />
                  <Route path="notes-gen" element={<NotesGenerator />} />
                  <Route path="notebook" element={<Notebook />} />
                  <Route path="questions-gen" element={<QuestionGenerator />} />
                  <Route path="focus" element={<FocusMode />} />

                  {/* BUCKET 2: COMING SOON */}
                  <Route
                    path="livetutor"
                    element={
                      <ComingSoonRoute featureKey="livetutor">
                        <LiveTutor />
                      </ComingSoonRoute>
                    }
                  />
                  <Route
                    path="scholarlens"
                    element={
                      <ComingSoonRoute featureKey="scholarlens">
                        <ScholarLens />
                      </ComingSoonRoute>
                    }
                  />
                  <Route
                    path="competition"
                    element={
                      <ComingSoonRoute featureKey="competition">
                        <Competition />
                      </ComingSoonRoute>
                    }
                  />
                  <Route
                    path="mindmap"
                    element={
                      <ComingSoonRoute featureKey="mindmap">
                        <MindMap />
                      </ComingSoonRoute>
                    }
                  />
                  <Route
                    path="career"
                    element={
                      <ComingSoonRoute featureKey="career">
                        <CareerCompass />
                      </ComingSoonRoute>
                    }
                  />

                  {/* BUCKET 3: HARD ADMIN-ONLY LOCK */}
                  <Route
                    path="cinematicstudio"
                    element={
                      <AdminRoute showLabBanner>
                        <CinematicStudio />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="audiostudio"
                    element={
                      <AdminRoute showLabBanner>
                        <AudioStudio />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="codelab"
                    element={
                      <AdminRoute showLabBanner>
                        <CodeLab />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="geoquest"
                    element={
                      <AdminRoute showLabBanner>
                        <GeoQuest />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="cinema"
                    element={
                      <AdminRoute showLabBanner>
                        <CinemaHub />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="news"
                    element={
                      <AdminRoute showLabBanner>
                        <News />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="learn"
                    element={
                      <AdminRoute showLabBanner>
                        <Learn />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="deep-dive"
                    element={
                      <AdminRoute showLabBanner>
                        <DeepDive />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="chat"
                    element={
                      <AdminRoute showLabBanner>
                        <Chatbot />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="notebooklm"
                    element={
                      <AdminRoute showLabBanner>
                        <NotebookLM />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="linguasphere"
                    element={
                      <AdminRoute showLabBanner>
                        <LinguaSphere />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="globalsearch"
                    element={
                      <AdminRoute showLabBanner>
                        <GlobalSearch />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="scholarslides"
                    element={
                      <AdminRoute showLabBanner>
                        <ScholarSlides />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="cloudnode"
                    element={
                      <AdminRoute showLabBanner>
                        <CloudNode />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="datasheet"
                    element={
                      <AdminRoute showLabBanner>
                        <DataSheet />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="admin"
                    element={
                      <AdminRoute>
                        <AdminDashboard />
                      </AdminRoute>
                    }
                  />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </HashRouter>
        </AppContext.Provider>
      </ErrorBoundary>
    </MotionConfig>
  );
};

export default App;
