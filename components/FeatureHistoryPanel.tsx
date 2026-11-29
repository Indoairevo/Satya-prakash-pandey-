import React, { useMemo, useState } from 'react';
import { History, Search, Trash2, BookMarked, X, Clock, ChevronRight } from 'lucide-react';
import { Language, StudyVaultItem } from '../types';

export interface PreloadedEntry {
  id: string;
  title: string;
  subtitle: string;
  meta?: string;
}

interface FeatureHistoryPanelProps<T = any> {
  language: Language;
  titleEn: string;
  titleHi: string;
  items: StudyVaultItem<T>[];
  activeId?: string | null;
  onSelect: (item: StudyVaultItem<T>) => void;
  onDelete: (id: string) => void;
  preloaded?: PreloadedEntry[];
  onSelectPreloaded?: (id: string) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

function formatTimestamp(ts: number, isHindi: boolean): string {
  try {
    const d = new Date(ts);
    return d.toLocaleString(isHindi ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function FeatureHistoryPanel<T = any>({
  language,
  titleEn,
  titleHi,
  items,
  activeId,
  onSelect,
  onDelete,
  preloaded = [],
  onSelectPreloaded,
  mobileOpen,
  onMobileClose,
}: FeatureHistoryPanelProps<T>) {
  const isHindi = language === 'hi';
  const [tab, setTab] = useState<'history' | 'preloaded'>('history');
  const [query, setQuery] = useState('');

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        (i.subtitle || '').toLowerCase().includes(q) ||
        (i.subject || '').toLowerCase().includes(q) ||
        (i.chapter || '').toLowerCase().includes(q)
    );
  }, [items, query]);

  const filteredPreloaded = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return preloaded;
    return preloaded.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        (p.meta || '').toLowerCase().includes(q)
    );
  }, [preloaded, query]);

  const panelBody = (
    <div className="flex flex-col h-full bg-white border border-black/[0.08] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-black/[0.06] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <History className="w-4 h-4 text-ink shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink truncate">
            {isHindi ? titleHi : titleEn}
          </h2>
        </div>
        <button
          type="button"
          onClick={onMobileClose}
          aria-label={isHindi ? 'इतिहास बंद करें' : 'Close history'}
          className="lg:hidden w-8 h-8 rounded-lg bg-paper flex items-center justify-center text-ink"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Tab Switcher: My History vs Preloaded Offline */}
      {preloaded.length > 0 && (
        <div className="p-2 border-b border-black/[0.06]">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-paper">
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'history' ? 'bg-white text-ink shadow-xs' : 'text-slate-600 hover:text-ink'
              }`}
            >
              {isHindi ? `मेरा इतिहास (${items.length})` : `My History (${items.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTab('preloaded')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'preloaded' ? 'bg-white text-ink shadow-xs' : 'text-slate-600 hover:text-ink'
              }`}
            >
              {isHindi ? `प्रीलोडेड (${preloaded.length})` : `Preloaded (${preloaded.length})`}
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="p-2.5 border-b border-black/[0.06]">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isHindi ? 'इतिहास खोजें...' : 'Search saved items...'}
            aria-label={isHindi ? 'इतिहास खोजें' : 'Search saved items'}
            className="w-full pl-8 pr-3 py-2 text-xs bg-paper border border-black/[0.08] rounded-xl text-ink placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5 max-h-[65vh] lg:max-h-[calc(100dvh-290px)]">
        {tab === 'history' ? (
          filteredHistory.length === 0 ? (
            <div className="p-5 text-center space-y-1.5">
              <p className="text-xs font-semibold text-ink">
                {isHindi ? 'अभी कोई सेव इतिहास नहीं है' : 'No saved history yet'}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isHindi
                  ? 'आप जो भी जनरेट करेंगे वह आपके खाते में स्थायी रूप से यहाँ सेव होगा।'
                  : 'Everything you generate is saved permanently to your personal account here.'}
              </p>
            </div>
          ) : (
            filteredHistory.map((item) => {
              const isSelected = activeId === item.id;
              return (
                <div
                  key={item.id}
                  className={`group rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper/60 hover:bg-paper text-ink border-black/[0.06]'
                  }`}
                >
                  <div className="flex items-start gap-1.5 p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(item);
                        onMobileClose();
                      }}
                      className="flex-1 text-left min-w-0 space-y-1"
                    >
                      <p
                        className={`text-xs font-semibold leading-snug line-clamp-2 ${
                          isSelected ? 'text-white' : 'text-ink'
                        }`}
                      >
                        {item.title}
                      </p>
                      {item.subtitle && (
                        <p
                          className={`text-[11px] truncate ${
                            isSelected ? 'text-white/75' : 'text-slate-600'
                          }`}
                        >
                          {item.subtitle}
                        </p>
                      )}
                      <div
                        className={`flex items-center gap-1 text-[11px] font-mono ${
                          isSelected ? 'text-white/70' : 'text-slate-500'
                        }`}
                      >
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{formatTimestamp(item.updatedAt || item.createdAt, isHindi)}</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                      }}
                      aria-label={isHindi ? 'हटाएं' : 'Delete item'}
                      className={`p-1.5 rounded-lg shrink-0 transition-colors ${
                        isSelected
                          ? 'text-white/70 hover:text-white hover:bg-white/10'
                          : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )
        ) : (
          filteredPreloaded.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                onSelectPreloaded?.(entry.id);
                onMobileClose();
              }}
              className="w-full text-left p-3 rounded-xl bg-paper/70 hover:bg-paper border border-black/[0.06] transition-colors flex items-start justify-between gap-2"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                  <BookMarked className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{entry.meta || (isHindi ? 'ऑफ़लाइन तैयार' : 'Offline Ready')}</span>
                </div>
                <p className="text-xs font-semibold text-ink leading-snug line-clamp-2">
                  {entry.title}
                </p>
                <p className="text-[11px] text-slate-600 line-clamp-1">{entry.subtitle}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" aria-hidden="true" />
            </button>
          ))
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar (264px) */}
      <aside
        data-no-pdf="true"
        aria-label={isHindi ? titleHi : titleEn}
        className="hidden lg:block w-[264px] shrink-0 print:hidden"
      >
        <div className="sticky top-4">{panelBody}</div>
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div
          data-no-pdf="true"
          className="lg:hidden fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={isHindi ? titleHi : titleEn}
          onClick={onMobileClose}
        >
          <div
            className="w-[88vw] max-w-[330px] h-full p-3 bg-paper"
            onClick={(e) => e.stopPropagation()}
          >
            {panelBody}
          </div>
        </div>
      )}
    </>
  );
}
