import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const SCROLL_MOTION = {
  ease: 'power3.out',
  expoEase: 'expo.out',
  smoothScrub: 0.85,
  defaultStart: 'top 86%',
  defaultEnd: 'bottom 20%'
} as const;

export interface ScrollRevealOptions {
  trigger?: gsap.DOMTarget;
  start?: string;
  end?: string;
  y?: number;
  x?: number;
  scale?: number;
  blur?: number;
  duration?: number;
  stagger?: number;
  delay?: number;
  once?: boolean;
  scrub?: boolean | number;
  toggleActions?: string;
}

export interface ScrollParallaxOptions {
  trigger: gsap.DOMTarget;
  y?: number;
  x?: number;
  scale?: number;
  opacity?: number;
  start?: string;
  end?: string;
  scrub?: boolean | number;
}

/**
 * Smoothly reveals one or more elements when they enter the viewport via ScrollTrigger.
 * Animates only GPU-composited properties (transform, opacity, filter) and clears filter on completion.
 */
export function createScrollReveal(
  targets: gsap.TweenTarget,
  options: ScrollRevealOptions = {}
): gsap.core.Tween {
  const {
    trigger,
    start = SCROLL_MOTION.defaultStart,
    end,
    y = 28,
    x = 0,
    scale = 1,
    blur = 0,
    duration = 0.85,
    stagger = 0.08,
    delay = 0,
    once = false,
    scrub = false,
    toggleActions = 'play none none reverse'
  } = options;

  const fromVars: gsap.TweenVars = {
    opacity: 0,
    y,
    x,
    scale,
    ...(blur > 0 ? { filter: `blur(${blur}px)` } : {})
  };

  const toVars: gsap.TweenVars = {
    opacity: 1,
    y: 0,
    x: 0,
    scale: 1,
    ...(blur > 0 ? { filter: 'blur(0px)' } : {}),
    duration,
    delay,
    stagger,
    ease: SCROLL_MOTION.ease,
    clearProps: once ? 'transform,filter' : blur > 0 ? 'filter' : undefined,
    scrollTrigger: {
      trigger: trigger ?? (targets as gsap.DOMTarget),
      start,
      ...(end ? { end } : {}),
      once,
      scrub,
      toggleActions: scrub ? undefined : once ? 'play none none none' : toggleActions,
      invalidateOnRefresh: true
    }
  };

  return gsap.fromTo(targets, fromVars, toVars);
}

/**
 * Scrubbed parallax transform linked to scroll progress across a trigger container.
 */
export function createScrollParallax(
  target: gsap.TweenTarget,
  options: ScrollParallaxOptions
): gsap.core.Tween {
  const {
    trigger,
    y = -40,
    x = 0,
    scale,
    opacity,
    start = 'top top',
    end = 'bottom top',
    scrub = SCROLL_MOTION.smoothScrub
  } = options;

  return gsap.to(target, {
    y,
    x,
    ...(scale !== undefined ? { scale } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ease: 'none',
    scrollTrigger: {
      trigger,
      start,
      end,
      scrub,
      invalidateOnRefresh: true
    }
  });
}

/**
 * Initializes the GSAP + ScrollTrigger choreography for the Landing page hero section.
 * Returns a cleanup function safe for React useLayoutEffect and StrictMode.
 */
export function initHeroScrollAnimation(heroElement: HTMLElement): () => void {
  const ctx = gsap.context(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // 1. Above-the-fold kinetic text entrance timeline (immediate visibility on mount)
      const introTl = gsap.timeline({
        defaults: {
          ease: SCROLL_MOTION.ease,
          clearProps: 'transform,filter'
        }
      });

      introTl
        .from('[data-hero-eyebrow]', {
          y: 16,
          opacity: 0,
          filter: 'blur(5px)',
          duration: 0.65
        })
        .from(
          '[data-hero-word]',
          {
            yPercent: 110,
            opacity: 0,
            filter: 'blur(9px)',
            duration: 0.85,
            stagger: 0.075
          },
          '-=0.4'
        )
        .from(
          '[data-hero-lead]',
          {
            y: 22,
            opacity: 0,
            filter: 'blur(6px)',
            duration: 0.78
          },
          '-=0.52'
        )
        .from(
          '[data-hero-actions]',
          {
            y: 18,
            opacity: 0,
            duration: 0.72
          },
          '-=0.54'
        );

      // 2. Scrubbed atmospheric sky & ridge parallax as the user scrolls down
      createScrollParallax('[data-hero-cloud-far]', {
        trigger: heroElement,
        y: -55,
        start: 'top top',
        end: 'bottom top',
        scrub: 1.1
      });

      createScrollParallax('[data-hero-cloud-near]', {
        trigger: heroElement,
        y: -95,
        start: 'top top',
        end: 'bottom top',
        scrub: 1
      });

      createScrollParallax('[data-hero-ridge]', {
        trigger: heroElement,
        y: 64,
        scale: 1.04,
        start: 'top top',
        end: 'bottom top',
        scrub: 1.15
      });

      // 3. Subtle scroll-linked lift & fade on the hero copy block as content rises into focus
      createScrollParallax('[data-hero-header]', {
        trigger: heroElement,
        y: -46,
        scale: 0.975,
        opacity: 0.3,
        start: 'top top',
        end: '48% top',
        scrub: 0.8
      });

      // 4. Scroll-triggered smooth reveal of the Command Window frame
      const windowEl = heroElement.querySelector('[data-hero-window]');
      if (windowEl) {
        createScrollReveal(windowEl, {
          trigger: windowEl,
          start: 'top 92%',
          y: 44,
          scale: 0.968,
          blur: 4,
          duration: 0.95,
          once: true
        });

        // Subtle scrubbed elevation on inner frame as the Command Window travels through the viewport
        gsap.fromTo(
          '[data-hero-window-frame]',
          { y: 18, scale: 0.985 },
          {
            y: -14,
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: windowEl,
              start: 'top 88%',
              end: 'bottom 25%',
              scrub: 0.9,
              invalidateOnRefresh: true
            }
          }
        );

        // Staggered scroll reveal for persistent sidebar items
        const sidebarItems = heroElement.querySelectorAll('[data-hero-sidebar-item]');
        if (sidebarItems.length > 0) {
          createScrollReveal(sidebarItems, {
            trigger: windowEl,
            start: 'top 82%',
            x: -14,
            y: 0,
            duration: 0.6,
            stagger: 0.045,
            once: true
          });
        }

        // Scroll-triggered reveal for hero window heading & action bar
        const windowHeader = heroElement.querySelector('[data-hero-window-header]');
        if (windowHeader) {
          createScrollReveal(windowHeader, {
            trigger: windowHeader,
            start: 'top 88%',
            y: 20,
            blur: 4,
            duration: 0.7,
            once: true
          });
        }

        // Staggered scroll reveal for the 3 metric cards inside the hero showcase
        const metricCards = heroElement.querySelectorAll('[data-hero-metric]');
        if (metricCards.length > 0) {
          createScrollReveal(metricCards, {
            trigger: '[data-hero-metrics-grid]',
            start: 'top 88%',
            y: 24,
            scale: 0.96,
            duration: 0.72,
            stagger: 0.09,
            once: true
          });
        }

        // Staggered scroll reveal for the activity rows inside the hero showcase
        const activityRows = heroElement.querySelectorAll('[data-hero-row]');
        if (activityRows.length > 0) {
          createScrollReveal(activityRows, {
            trigger: '[data-hero-activity-list]',
            start: 'top 88%',
            y: 20,
            duration: 0.68,
            stagger: 0.08,
            once: true
          });
        }

        // Floating EduSphere AI Live Insight card reveal (inner) + gentle scrubbed float (outer wrapper)
        const insightWrapper = heroElement.querySelector('[data-hero-insight-parallax]');
        const insightCard = heroElement.querySelector('[data-hero-insight]');
        if (insightCard) {
          createScrollReveal(insightCard, {
            trigger: insightWrapper ?? insightCard,
            start: 'top 92%',
            y: 30,
            scale: 0.95,
            blur: 4,
            duration: 0.8,
            once: true
          });
        }
        if (insightWrapper) {
          createScrollParallax(insightWrapper, {
            trigger: windowEl,
            y: -16,
            start: 'top 60%',
            end: 'bottom top',
            scrub: 1
          });
        }
      }
    });

    // Ensure ScrollTrigger positions account for dynamic fonts/layout
    const refreshId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(refreshId);
      mm.revert();
    };
  }, heroElement);

  return () => {
    ctx.revert();
  };
}
