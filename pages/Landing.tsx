import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../App';
import { PaidPlanId } from '../services/paymentService';
import { ScrollProgressBar } from '../components/landing/LandingMotion';
import { LandingHeader } from '../components/landing/LandingHeader';
import { LandingHero } from '../components/landing/LandingHero';
import { LandingWorkflowSection } from '../components/landing/LandingWorkflowSection';
import { LandingRoadmapPricing } from '../components/landing/LandingRoadmapPricing';
import { LandingFooter } from '../components/landing/LandingFooter';

export const Landing: React.FC = () => {
  const { user, language, setLanguage } = useAppContext();
  const navigate = useNavigate();

  const handleStart = () => {
    navigate(user ? '/dashboard' : '/register');
  };

  const handleSelectPaidPlan = (plan: PaidPlanId) => {
    try {
      sessionStorage.setItem('edusphere_checkout_plan', plan);
    } catch {
      // ignore storage errors
    }
    navigate(user ? '/dashboard' : '/register');
  };

  const handleScrollTo = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-dvh bg-paper text-ink font-sans antialiased overflow-x-clip">
      <ScrollProgressBar />
      <LandingHeader
        language={language}
        setLanguage={setLanguage}
        onStart={handleStart}
        onScrollTo={handleScrollTo}
      />
      <main>
        <LandingHero
          language={language}
          onStart={handleStart}
          onScrollToPricing={() => handleScrollTo('pricing')}
        />
        <LandingWorkflowSection language={language} onStart={handleStart} />
        <LandingRoadmapPricing
          language={language}
          onStartFree={handleStart}
          onSelectPaidPlan={handleSelectPaidPlan}
        />
      </main>
      <LandingFooter
        language={language}
        onStart={handleStart}
        onScrollTo={handleScrollTo}
      />
    </div>
  );
};
