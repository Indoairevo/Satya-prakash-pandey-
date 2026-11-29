import React from 'react';
import {
  Palette,
  BookOpen,
  List,
  GitBranch,
  Brain,
  ArrowRight,
  ArrowDown,
} from 'lucide-react';
import { Language, StudyThemeId, StudyViewMode, VisualChartSpec } from '../types';
import { MathMarkdown } from './MathMarkdown';

export interface StudyThemeConfig {
  id: StudyThemeId;
  labelEn: string;
  labelHi: string;
  swatch: string;
  canvasClass: string;
  surfaceClass: string;
  subtleBoxClass: string;
  titleClass: string;
  bodyClass: string;
  mutedClass: string;
  borderClass: string;
  accentCardClass: string;
  memoryCardClass: string;
  mistakeCardClass: string;
  userBubbleClass: string;
  aiBubbleClass: string;
}

export const STUDY_THEMES: Record<StudyThemeId, StudyThemeConfig> = {
  paper: {
    id: 'paper',
    labelEn: 'Clean Paper',
    labelHi: 'क्लीन पेपर',
    swatch: '#ffffff',
    canvasClass: 'bg-paper text-ink',
    surfaceClass: 'bg-white text-ink border-black/[0.08]',
    subtleBoxClass: 'bg-paper text-ink border-black/[0.06]',
    titleClass: 'text-ink',
    bodyClass: 'text-slate-800',
    mutedClass: 'text-slate-600',
    borderClass: 'border-black/[0.08]',
    accentCardClass: 'bg-paper border-black/[0.08] text-ink',
    memoryCardClass: 'bg-amber-50/70 border-amber-200/80 text-amber-950',
    mistakeCardClass: 'bg-rose-50/70 border-rose-200/80 text-rose-950',
    userBubbleClass: 'bg-ink text-white',
    aiBubbleClass: 'bg-paper text-ink border border-black/[0.08]',
  },
  dark: {
    id: 'dark',
    labelEn: 'Dark Studio',
    labelHi: 'डार्क स्टूडियो',
    swatch: '#111215',
    canvasClass: 'bg-[#0b0c0f] text-zinc-100',
    surfaceClass: 'bg-[#14161b] text-zinc-100 border-white/[0.1]',
    subtleBoxClass: 'bg-[#1c1f26] text-zinc-100 border-white/[0.08]',
    titleClass: 'text-white',
    bodyClass: 'text-zinc-200',
    mutedClass: 'text-zinc-400',
    borderClass: 'border-white/[0.1]',
    accentCardClass: 'bg-[#1b1f2a] border-sky-400/25 text-zinc-100',
    memoryCardClass: 'bg-amber-950/40 border-amber-500/30 text-amber-100',
    mistakeCardClass: 'bg-rose-950/40 border-rose-500/30 text-rose-100',
    userBubbleClass: 'bg-white text-ink',
    aiBubbleClass: 'bg-[#1a1d24] text-zinc-100 border border-white/10',
  },
  pastel: {
    id: 'pastel',
    labelEn: 'Soft Pastel',
    labelHi: 'सॉफ्ट पेस्टल',
    swatch: '#f6f3e8',
    canvasClass: 'bg-[#f6f3e8] text-[#1f2421]',
    surfaceClass: 'bg-[#fbfaf5] text-[#1f2421] border-[#e2dcc8]',
    subtleBoxClass: 'bg-[#f2ede0] text-[#1f2421] border-[#e2dcc8]',
    titleClass: 'text-[#18221d]',
    bodyClass: 'text-[#2c3631]',
    mutedClass: 'text-[#5b655f]',
    borderClass: 'border-[#e2dcc8]',
    accentCardClass: 'bg-[#ebf3ee] border-[#c8dfd0] text-[#182c21]',
    memoryCardClass: 'bg-[#fdf5e2] border-[#edd8a8] text-[#45310c]',
    mistakeCardClass: 'bg-[#fbeeed] border-[#ebc6c2] text-[#4e1d19]',
    userBubbleClass: 'bg-[#21332b] text-[#fbfaf5]',
    aiBubbleClass: 'bg-[#fbfaf5] text-[#1f2421] border border-[#ddd6c1]',
  },
  vibrant: {
    id: 'vibrant',
    labelEn: 'Vibrant Study',
    labelHi: 'कलरफुल स्टडी',
    swatch: '#4f46e5',
    canvasClass: 'bg-[#f4f6ff] text-slate-900',
    surfaceClass: 'bg-white text-slate-900 border-indigo-200/80',
    subtleBoxClass: 'bg-indigo-50/70 text-slate-900 border-indigo-200/70',
    titleClass: 'text-indigo-950',
    bodyClass: 'text-slate-800',
    mutedClass: 'text-indigo-700/80',
    borderClass: 'border-indigo-200/70',
    accentCardClass: 'bg-sky-50 border-sky-200 text-sky-950',
    memoryCardClass: 'bg-emerald-50 border-emerald-200 text-emerald-950',
    mistakeCardClass: 'bg-rose-50 border-rose-200 text-rose-950',
    userBubbleClass: 'bg-indigo-600 text-white',
    aiBubbleClass: 'bg-white text-slate-900 border border-indigo-200 shadow-xs',
  },
  print: {
    id: 'print',
    labelEn: 'Print Minimal',
    labelHi: 'प्रिंट मिनिमल',
    swatch: '#f4f4f5',
    canvasClass: 'bg-white text-black',
    surfaceClass: 'bg-white text-black border-black/25',
    subtleBoxClass: 'bg-white text-black border-black/20',
    titleClass: 'text-black',
    bodyClass: 'text-black',
    mutedClass: 'text-neutral-700',
    borderClass: 'border-black/20',
    accentCardClass: 'bg-neutral-50 border-black/25 text-black',
    memoryCardClass: 'bg-neutral-50 border-black/25 text-black',
    mistakeCardClass: 'bg-neutral-50 border-black/25 text-black',
    userBubbleClass: 'bg-black text-white',
    aiBubbleClass: 'bg-white text-black border border-black/25',
  },
};

export const STUDY_THEME_LIST: StudyThemeConfig[] = [
  STUDY_THEMES.paper,
  STUDY_THEMES.dark,
  STUDY_THEMES.pastel,
  STUDY_THEMES.vibrant,
  STUDY_THEMES.print,
];

interface StudyThemeBarProps {
  themeId: StudyThemeId;
  onThemeChange: (id: StudyThemeId) => void;
  viewMode?: StudyViewMode;
  onViewModeChange?: (mode: StudyViewMode) => void;
  language: Language;
  showViewModes?: boolean;
}

export const StudyThemeBar: React.FC<StudyThemeBarProps> = ({
  themeId,
  onThemeChange,
  viewMode = 'reading',
  onViewModeChange,
  language,
  showViewModes = true,
}) => {
  const isHindi = language === 'hi';

  const viewModes: { id: StudyViewMode; labelEn: string; labelHi: string; icon: React.ComponentType<any> }[] = [
    { id: 'reading', labelEn: 'Full View', labelHi: 'पूरा दृश्य', icon: BookOpen },
    { id: 'bullets', labelEn: 'Bullets', labelHi: 'बुलेट्स', icon: List },
    { id: 'charts', labelEn: 'Charts & Tables', labelHi: 'चार्ट्स व सारणी', icon: GitBranch },
    { id: 'memory', labelEn: 'Memory Tricks', labelHi: 'मेमोरी ट्रिक्स', icon: Brain },
  ];

  return (
    <div
      data-no-pdf="true"
      className="print:hidden flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-black/[0.08]"
    >
      {/* 5 Study Theme Presets */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={isHindi ? 'पढ़ने की थीम चुनें' : 'Select study theme'}>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
          <Palette className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isHindi ? 'थीम:' : 'Theme:'}</span>
        </span>
        {STUDY_THEME_LIST.map((theme) => {
          const active = theme.id === themeId;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onThemeChange(theme.id)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-ink text-white'
                  : 'bg-paper text-slate-700 hover:bg-black/[0.06] border border-black/[0.06]'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-full border border-black/25 shrink-0"
                style={{ backgroundColor: theme.swatch }}
              />
              <span>{isHindi ? theme.labelHi : theme.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive View Mode Switcher */}
      {showViewModes && onViewModeChange && (
        <div
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-paper border border-black/[0.06]"
          role="group"
          aria-label={isHindi ? 'व्यू मोड चुनें' : 'Select display mode'}
        >
          {viewModes.map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onViewModeChange(mode.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                  active ? 'bg-white text-ink shadow-xs' : 'text-slate-600 hover:text-ink'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHindi ? mode.labelHi : mode.labelEn}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const VisualChartRenderer: React.FC<{
  chart: VisualChartSpec;
  theme: StudyThemeConfig;
}> = ({ chart, theme }) => {
  const isDark = theme.id === 'dark';

  if (chart.type === 'comparison' && Array.isArray(chart.columns) && Array.isArray(chart.rows)) {
    return (
      <div className={`rounded-2xl border p-5 space-y-3 ${theme.subtleBoxClass}`}>
        <div>
          <h4 className={`text-base font-semibold ${theme.titleClass}`}>{chart.title}</h4>
          {chart.subtitle && <p className={`text-xs mt-0.5 ${theme.mutedClass}`}>{chart.subtitle}</p>}
        </div>
        <div className="overflow-x-auto">
          <table className={`w-full text-left border-collapse text-sm ${theme.bodyClass}`}>
            <thead>
              <tr className={`border-b ${theme.borderClass}`}>
                {chart.columns.map((col, idx) => (
                  <th
                    key={idx}
                    className={`py-2.5 px-3 font-semibold text-xs uppercase tracking-wider ${theme.titleClass}`}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.rows.map((row, rIdx) => (
                <tr key={rIdx} className={`border-b last:border-b-0 ${theme.borderClass}`}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="py-2.5 px-3 align-top leading-relaxed">
                      <MathMarkdown content={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const steps = Array.isArray(chart.steps) ? chart.steps : [];

  return (
    <div className={`rounded-2xl border p-5 space-y-4 ${theme.subtleBoxClass}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className={`text-base font-semibold ${theme.titleClass}`}>{chart.title}</h4>
          {chart.subtitle && <p className={`text-xs mt-0.5 ${theme.mutedClass}`}>{chart.subtitle}</p>}
        </div>
        <span className={`text-xs font-mono ${theme.mutedClass}`}>
          {chart.type === 'cycle' ? 'Cycle Diagram' : chart.type === 'hierarchy' ? 'Concept Tree' : 'Flowchart'}
        </span>
      </div>

      {/* Responsive Visual Node Chain (renders cleanly in both screen & PDF export) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {steps.map((step, idx) => (
          <div key={idx} className="flex items-stretch gap-2">
            <div
              className={`flex-1 rounded-xl border p-3.5 space-y-1.5 ${
                isDark
                  ? 'bg-[#14161b] border-white/12 text-zinc-100'
                  : 'bg-white border-black/10 text-ink'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-mono font-semibold ${theme.mutedClass}`}>
                  {String(idx + 1).padStart(2, '0')}
                </span>
                {idx < steps.length - 1 && (
                  <ArrowRight className={`w-3.5 h-3.5 hidden sm:block ${theme.mutedClass}`} aria-hidden="true" />
                )}
              </div>
              <p className={`text-sm font-semibold leading-snug ${theme.titleClass}`}>{step.label}</p>
              <div className={`text-xs leading-relaxed ${theme.mutedClass}`}>
                <MathMarkdown content={step.detail} />
              </div>
            </div>
            {idx < steps.length - 1 && (
              <div className="flex sm:hidden items-center justify-center py-0.5">
                <ArrowDown className={`w-4 h-4 ${theme.mutedClass}`} aria-hidden="true" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
