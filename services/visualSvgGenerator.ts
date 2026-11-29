/**
 * High-Quality Visual Vector Generator for Educational Diagrams
 * Generates sharp, themed, inline SVG diagrams and scientific charts
 * as an instant zero-latency visual representation when external image APIs are rate-limited.
 */

export function generateEducationalDiagramSvg(prompt: string, title?: string): string {
  const p = prompt.toLowerCase();
  const displayTitle = title || prompt.slice(0, 48);

  // 1. Biology / DNA / Cell
  if (p.includes('dna') || p.includes('gene') || p.includes('cell') || p.includes('heart') || p.includes('bio') || p.includes('photosynthesis')) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="100%" height="100%" style="background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);">
      <defs>
        <linearGradient id="dnaGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="100%" stop-color="#818cf8" />
        </linearGradient>
        <linearGradient id="dnaGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ec4899" />
          <stop offset="100%" stop-color="#f43f5e" />
        </linearGradient>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <!-- Grid Accent -->
      <path d="M50 80 H750 M50 160 H750 M50 240 H750 M50 320 H750 M50 400 H750" stroke="#334155" stroke-dasharray="4 6" opacity="0.3" />

      <!-- Biological Diagram Curves (DNA Helix) -->
      <path d="M100 250 Q200 120, 300 250 T500 250 T700 250" fill="none" stroke="url(#dnaGrad1)" stroke-width="5" filter="url(#glow)" />
      <path d="M100 250 Q200 380, 300 250 T500 250 T700 250" fill="none" stroke="url(#dnaGrad2)" stroke-width="5" filter="url(#glow)" />

      <!-- Base Pairs -->
      <line x1="160" y1="180" x2="160" y2="320" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="240" y1="180" x2="240" y2="320" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="360" y1="180" x2="360" y2="320" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="440" y1="180" x2="440" y2="320" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="560" y1="180" x2="560" y2="320" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="640" y1="180" x2="640" y2="320" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />

      <!-- Nodes -->
      <circle cx="160" cy="180" r="8" fill="#38bdf8" />
      <circle cx="160" cy="320" r="8" fill="#f43f5e" />
      <circle cx="240" cy="180" r="8" fill="#38bdf8" />
      <circle cx="240" cy="320" r="8" fill="#f43f5e" />
      <circle cx="360" cy="180" r="8" fill="#38bdf8" />
      <circle cx="360" cy="320" r="8" fill="#f43f5e" />
      <circle cx="440" cy="180" r="8" fill="#38bdf8" />
      <circle cx="440" cy="320" r="8" fill="#f43f5e" />

      <!-- Header Label -->
      <rect x="50" y="30" width="700" height="50" rx="12" fill="#1e293b" opacity="0.8" />
      <text x="70" y="62" fill="#38bdf8" font-family="system-ui, sans-serif" font-size="14" font-weight="bold" letter-spacing="1">SCIENTIFIC CONCEPT SCHEMATIC</text>
      <text x="360" y="62" fill="#ffffff" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${escapeHtml(displayTitle)}</text>

      <!-- Scientific annotation tags -->
      <rect x="80" y="420" width="200" height="34" rx="8" fill="#0369a1" opacity="0.7" />
      <text x="96" y="442" fill="#ffffff" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Adenine - Thymine Pair</text>

      <rect x="300" y="420" width="200" height="34" rx="8" fill="#be185d" opacity="0.7" />
      <text x="316" y="442" fill="#ffffff" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Guanine - Cytosine Pair</text>

      <rect x="520" y="420" width="200" height="34" rx="8" fill="#4338ca" opacity="0.7" />
      <text x="536" y="442" fill="#ffffff" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Phosphodiester Backbone</text>
    </svg>`;
  }

  // 2. Physics / Solar System / Quantum / Astronomy
  if (p.includes('space') || p.includes('orbit') || p.includes('solar') || p.includes('planet') || p.includes('quantum') || p.includes('atom') || p.includes('gravity') || p.includes('physics')) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="100%" height="100%" style="background: radial-gradient(circle at center, #1e1b4b 0%, #030712 100%);">
      <defs>
        <radialGradient id="starGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef08a" />
          <stop offset="40%" stop-color="#f59e0b" />
          <stop offset="100%" stop-color="#b45309" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="orbitGlow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.8" />
          <stop offset="100%" stop-color="#a855f7" stop-opacity="0.2" />
        </linearGradient>
      </defs>

      <!-- Central Core / Star / Nucleus -->
      <circle cx="400" cy="250" r="110" fill="url(#starGlow)" opacity="0.3" />
      <circle cx="400" cy="250" r="48" fill="#fbbf24" />

      <!-- Orbits -->
      <ellipse cx="400" cy="250" rx="140" ry="70" fill="none" stroke="#60a5fa" stroke-width="2" stroke-dasharray="3 4" opacity="0.8" />
      <ellipse cx="400" cy="250" rx="240" ry="120" fill="none" stroke="#a78bfa" stroke-width="2" stroke-dasharray="4 6" opacity="0.7" />
      <ellipse cx="400" cy="250" rx="330" ry="170" fill="none" stroke="#ec4899" stroke-width="2" stroke-dasharray="5 7" opacity="0.6" />

      <!-- Satellites / Orbiting bodies -->
      <circle cx="480" cy="190" r="14" fill="#38bdf8" />
      <circle cx="210" cy="300" r="18" fill="#ec4899" />
      <circle cx="680" cy="320" r="22" fill="#34d399" />

      <!-- Header Label -->
      <rect x="50" y="30" width="700" height="50" rx="12" fill="#0f172a" opacity="0.85" />
      <text x="70" y="62" fill="#fbbf24" font-family="system-ui, sans-serif" font-size="14" font-weight="bold" letter-spacing="1">PHYSICS / ASTROPHYSICAL MODEL</text>
      <text x="360" y="62" fill="#ffffff" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${escapeHtml(displayTitle)}</text>

      <!-- Legend -->
      <rect x="80" y="420" width="180" height="34" rx="8" fill="#1e293b" />
      <text x="96" y="442" fill="#fde047" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Core Attractor / Star</text>

      <rect x="280" y="420" width="220" height="34" rx="8" fill="#1e293b" />
      <text x="296" y="442" fill="#38bdf8" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Elliptical Orbital Vectors</text>

      <rect x="520" y="420" width="200" height="34" rx="8" fill="#1e293b" />
      <text x="536" y="442" fill="#34d399" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Synchronous Equilibrium</text>
    </svg>`;
  }

  // 3. Chemistry / Molecules / Periodic / Reactions
  if (p.includes('chem') || p.includes('molecule') || p.includes('reaction') || p.includes('acid') || p.includes('bond') || p.includes('carbon')) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="100%" height="100%" style="background: linear-gradient(135deg, #042f2e 0%, #0f172a 100%);">
      <!-- Benzene / Molecular Ring -->
      <polygon points="400,140 480,185 480,275 400,320 320,275 320,185" fill="none" stroke="#2dd4bf" stroke-width="6" />
      <circle cx="400" cy="230" r="50" fill="none" stroke="#14b8a6" stroke-width="3" stroke-dasharray="6 6" />

      <!-- Outer functional groups -->
      <line x1="400" y1="140" x2="400" y2="70" stroke="#5eead4" stroke-width="5" />
      <circle cx="400" cy="65" r="18" fill="#f43f5e" />
      <text x="393" y="72" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="bold">O</text>

      <line x1="480" y1="275" x2="550" y2="315" stroke="#5eead4" stroke-width="5" />
      <circle cx="555" cy="320" r="18" fill="#38bdf8" />
      <text x="548" y="327" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="bold">N</text>

      <line x1="320" y1="275" x2="250" y2="315" stroke="#5eead4" stroke-width="5" />
      <circle cx="245" cy="320" r="18" fill="#eab308" />
      <text x="238" y="327" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="bold">S</text>

      <!-- Header Label -->
      <rect x="50" y="20" width="700" height="46" rx="10" fill="#134e4a" opacity="0.9" />
      <text x="70" y="50" fill="#5eead4" font-family="system-ui, sans-serif" font-size="13" font-weight="bold" letter-spacing="1">MOLECULAR CHEMICAL CONFIGURATION</text>
      <text x="370" y="50" fill="#ffffff" font-family="system-ui, sans-serif" font-size="13" font-weight="600">${escapeHtml(displayTitle)}</text>

      <!-- Legend -->
      <rect x="80" y="420" width="200" height="34" rx="8" fill="#1e293b" />
      <text x="96" y="442" fill="#2dd4bf" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Aromatic Delocalization</text>

      <rect x="300" y="420" width="200" height="34" rx="8" fill="#1e293b" />
      <text x="316" y="442" fill="#5eead4" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Covalent Resonance</text>

      <rect x="520" y="420" width="200" height="34" rx="8" fill="#1e293b" />
      <text x="536" y="442" fill="#f43f5e" font-family="system-ui, sans-serif" font-size="12" font-weight="bold">Electrophilic Center</text>
    </svg>`;
  }

  // 4. Default High-End Academic Analytics & Technology Architecture
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="100%" height="100%" style="background: linear-gradient(135deg, #090d16 0%, #172554 100%);">
    <defs>
      <linearGradient id="techGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#4f46e5" />
        <stop offset="50%" stop-color="#06b6d4" />
        <stop offset="100%" stop-color="#10b981" />
      </linearGradient>
    </defs>

    <!-- Visual Bars & Architecture Grid -->
    <rect x="100" y="300" width="80" height="110" rx="8" fill="#4f46e5" opacity="0.85" />
    <rect x="220" y="220" width="80" height="190" rx="8" fill="#06b6d4" opacity="0.85" />
    <rect x="340" y="160" width="80" height="250" rx="8" fill="#3b82f6" opacity="0.85" />
    <rect x="460" y="250" width="80" height="160" rx="8" fill="#8b5cf6" opacity="0.85" />
    <rect x="580" y="130" width="80" height="280" rx="8" fill="#10b981" opacity="0.85" />

    <!-- Trend Curve -->
    <path d="M140 300 Q 260 180, 380 160 T 620 130" fill="none" stroke="#f8fafc" stroke-width="4" stroke-dasharray="6 4" />
    <circle cx="140" cy="300" r="7" fill="#ffffff" />
    <circle cx="260" cy="220" r="7" fill="#ffffff" />
    <circle cx="380" cy="160" r="7" fill="#ffffff" />
    <circle cx="500" cy="250" r="7" fill="#ffffff" />
    <circle cx="620" cy="130" r="7" fill="#ffffff" />

    <!-- Header Label -->
    <rect x="50" y="30" width="700" height="50" rx="12" fill="#0f172a" opacity="0.9" />
    <text x="70" y="62" fill="#38bdf8" font-family="system-ui, sans-serif" font-size="14" font-weight="bold" letter-spacing="1">CONCEPT & PERFORMANCE TAXONOMY</text>
    <text x="380" y="62" fill="#ffffff" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${escapeHtml(displayTitle)}</text>

    <!-- Bottom Legend -->
    <rect x="80" y="430" width="180" height="30" rx="6" fill="#1e293b" />
    <text x="95" y="450" fill="#38bdf8" font-family="system-ui, sans-serif" font-size="11" font-weight="bold">Foundational Phase</text>

    <rect x="280" y="430" width="220" height="30" rx="6" fill="#1e293b" />
    <text x="295" y="450" fill="#60a5fa" font-family="system-ui, sans-serif" font-size="11" font-weight="bold">Application & Mastery</text>

    <rect x="520" y="430" width="200" height="30" rx="6" fill="#1e293b" />
    <text x="535" y="450" fill="#34d399" font-family="system-ui, sans-serif" font-size="11" font-weight="bold">Empirical Verification</text>
  </svg>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
