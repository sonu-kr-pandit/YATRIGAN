'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Train, ArrowRight, Sparkles, Clock, History, MapPin, Zap,
  Search, Loader2, AlertCircle, X, ShieldCheck
} from 'lucide-react';
import { useTrainSearch } from '@/hooks/useTrainSearch';
import { useSearchStore } from '@/store/search';
import { SearchResult } from '@/types/train';
import { cn } from '@/utils/cn';

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

const FEATURED_TRAINS: SearchResult[] = [
  {
    id: '12003',
    number: '12003',
    name: 'Lucknow Swarn Shatabdi Express',
    origin: { code: 'LJN', name: 'Lucknow Junction' },
    destination: { code: 'NDLS', name: 'New Delhi' },
  },
  {
    id: '22436',
    number: '22436',
    name: 'Varanasi Vande Bharat Express',
    origin: { code: 'NDLS', name: 'New Delhi' },
    destination: { code: 'BSB', name: 'Varanasi Junction' },
  },
  {
    id: '12951',
    number: '12951',
    name: 'Mumbai Tejas Rajdhani Express',
    origin: { code: 'MMCT', name: 'Mumbai Central' },
    destination: { code: 'NDLS', name: 'New Delhi' },
  },
  {
    id: '12301',
    number: '12301',
    name: 'Howrah Rajdhani Express',
    origin: { code: 'HWH', name: 'Howrah' },
    destination: { code: 'NDLS', name: 'New Delhi' },
  },
  {
    id: '12002',
    number: '12002',
    name: 'Bhopal Shatabdi Express',
    origin: { code: 'HBJ', name: 'Rani Kamlapati' },
    destination: { code: 'NDLS', name: 'New Delhi' },
  },
  {
    id: '12621',
    number: '12621',
    name: 'Tamil Nadu Express',
    origin: { code: 'MAS', name: 'Chennai Central' },
    destination: { code: 'NDLS', name: 'New Delhi' },
  },
];

export default function HomePage() {
  const router = useRouter();
  const { recentSearches, addRecentSearch, clearRecentSearches } = useSearchStore();
  const [inputValue, setInputValue] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const debouncedQuery = useDebounce(inputValue, 250);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: searchResults, isLoading, isError } = useTrainSearch(debouncedQuery);

  // ⌘K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        !inputRef.current?.contains(e.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (train: SearchResult) => {
    addRecentSearch(train);
    setIsSearchOpen(false);
    setInputValue('');
    router.push(`/train/${train.number}`);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = inputValue.trim();
    if (!clean) return;

    const first = searchResults?.[0];
    if (first && (first.number === clean || first.name.toLowerCase().includes(clean.toLowerCase()))) {
      handleSelect(first);
    } else {
      router.push(`/train/${clean}`);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === 'Escape') {
      setIsSearchOpen(false);
      inputRef.current?.blur();
    }
  };

  const displayList = inputValue ? searchResults : FEATURED_TRAINS;

  return (
    <div className="space-y-12 py-4">
      {/* ─── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-sky-500/10 via-background to-background p-6 md:p-14 text-center border border-sky-500/20 shadow-glass">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 text-xs font-semibold text-rail-blue backdrop-blur-md mb-6">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>यात्रीगण (Yatrigan) · Live Indian Railways Intelligence</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-6xl">
            यात्रीगण: Track Any Train in <span className="text-rail-blue">Real-time.</span>
          </h1>

          <p className="mt-4 text-sm sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
            Live GPS tracking, delay analytics, interactive vector route maps, and weather intelligence for all 10,000+ trains across India.
          </p>

          {/* ─── Search Form & Input ─── */}
          <div className="mt-8 relative max-w-xl mx-auto text-left">
            <form onSubmit={handleSubmit}>
              <div
                className={cn(
                  'glass-panel flex items-center gap-2 rounded-2xl p-2 pl-4 shadow-glass transition-all duration-300',
                  isSearchOpen ? 'border-rail-blue/50 shadow-glow ring-2 ring-rail-blue/20' : ''
                )}
              >
                {isLoading && inputValue ? (
                  <Loader2 className="h-5 w-5 flex-shrink-0 text-rail-blue animate-spin" />
                ) : (
                  <Search className="h-5 w-5 flex-shrink-0 text-slate-400" />
                )}

                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  onFocus={() => setIsSearchOpen(true)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Enter train number (e.g. 12003, 12951) or name (Shatabdi)..."
                  className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder-slate-400 outline-none dark:text-white dark:placeholder-slate-500"
                />

                {inputValue && (
                  <button
                    type="button"
                    onClick={() => { setInputValue(''); inputRef.current?.focus(); }}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl bg-rail-blue px-4 py-2.5 text-xs font-bold text-white shadow-glow hover:bg-sky-600 active:scale-95 transition-all flex-shrink-0"
                >
                  <span>Track</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>

            {/* ─── Search Dropdown ─── */}
            <AnimatePresence>
              {isSearchOpen && (
                <motion.div
                  ref={dropdownRef}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 right-0 top-full mt-2 z-50 max-h-[380px] overflow-y-auto rounded-2xl glass-panel p-3 shadow-glass-hover border border-slate-200 dark:border-slate-800"
                >
                  {/* Error state */}
                  {isError && (
                    <div className="flex items-center gap-2 py-4 text-center justify-center text-xs text-rose-500">
                      <AlertCircle className="h-4 w-4" />
                      <span>Live search query failed. Showing offline catalog.</span>
                    </div>
                  )}

                  {/* Direct number search shortcut */}
                  {inputValue && /^\d{4,5}$/.test(inputValue.trim()) && (
                    <button
                      onClick={() => router.push(`/train/${inputValue.trim()}`)}
                      className="w-full flex items-center justify-between rounded-xl p-3 mb-2 bg-rail-blue/10 text-rail-blue text-xs font-bold hover:bg-rail-blue hover:text-white transition-all text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <Train className="h-4 w-4 flex-shrink-0" />
                        <span>Track train #{inputValue.trim()} in real-time</span>
                      </div>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}

                  {/* Results List */}
                  {displayList && displayList.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-1 pb-1">
                        {inputValue ? 'Matching Trains in India' : 'Popular Live Trains'}
                      </p>
                      {displayList.slice(0, 10).map((train) => (
                        <button
                          key={train.id}
                          onClick={() => handleSelect(train)}
                          className="w-full glass-panel group flex items-center justify-between rounded-xl p-3 transition-all duration-150 hover:bg-rail-blue/5 hover:border-rail-blue/30 text-left"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-rail-blue/10 text-rail-blue group-hover:bg-rail-blue group-hover:text-white transition-colors">
                              <Train className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200 flex-shrink-0">
                                  #{train.number}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-white text-sm truncate">
                                  {train.name}
                                </span>
                              </div>
                              {(train.origin.name || train.destination.name) && (
                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                                  <span>{train.origin.name}</span>
                                  <ArrowRight className="h-2.5 w-2.5 flex-shrink-0" />
                                  <span>{train.destination.name}</span>
                                </div>
                              )}
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 text-slate-400 flex-shrink-0 group-hover:text-rail-blue group-hover:translate-x-0.5 transition-all" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Empty state */}
                  {!isLoading && !isError && displayList && displayList.length === 0 && (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No trains found for &quot;{inputValue}&quot;. Try a train number like <strong>12003</strong> or name like <strong>Shatabdi</strong>.
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Quick Suggestions Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-slate-400 font-medium">Quick Track:</span>
            {[
              { num: '12003', label: '12003 Swarn Shatabdi' },
              { num: '22436', label: '22436 Vande Bharat' },
              { num: '12951', label: '12951 Tejas Rajdhani' },
              { num: '12301', label: '12301 Howrah Rajdhani' },
            ].map(({ num, label }) => (
              <button
                key={num}
                onClick={() => router.push(`/train/${num}`)}
                className="rounded-lg bg-slate-200/70 dark:bg-slate-800/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-rail-blue hover:text-white transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        </motion.div>
      </section>

      {/* ─── Recent Searches ───────────────────────────────────────────────── */}
      {recentSearches.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-lg text-slate-900 dark:text-white">
              <History className="h-5 w-5 text-rail-blue" />
              <span>Recent Searches</span>
            </div>
            <button
              onClick={clearRecentSearches}
              className="text-xs font-semibold text-slate-400 hover:text-rose-500 transition-colors"
            >
              Clear All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentSearches.map((train) => (
              <Link
                key={train.id}
                href={`/train/${train.number}`}
                className="glass-panel group flex items-center justify-between rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glass-hover"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rail-blue/10 text-rail-blue group-hover:bg-rail-blue group-hover:text-white transition-colors flex-shrink-0">
                    <Train className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-bold text-rail-blue block">#{train.number}</span>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate">{train.name}</h4>
                    {(train.origin.name || train.destination.name) && (
                      <p className="text-[11px] text-slate-500 truncate">
                        {train.origin.name} → {train.destination.name}
                      </p>
                    )}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 flex-shrink-0 group-hover:translate-x-0.5 group-hover:text-rail-blue transition-all" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ─── Popular Trains Across India ───────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg text-slate-900 dark:text-white">
            <Train className="h-5 w-5 text-rail-blue" />
            <span>Featured Express & High-Speed Trains</span>
          </div>
          <span className="text-xs text-slate-400 font-medium">Real-time GPS Tracking</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURED_TRAINS.map((train) => (
            <Link
              key={train.id}
              href={`/train/${train.number}`}
              className="glass-panel group flex flex-col justify-between rounded-3xl p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-glass-hover border border-slate-200/60 dark:border-slate-800/60"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-rail-blue/10 px-2.5 py-1 font-mono text-xs font-bold text-rail-blue">
                    #{train.number}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </span>
                </div>
                <h3 className="mt-3 font-bold text-base text-slate-900 dark:text-white group-hover:text-rail-blue transition-colors">
                  {train.name}
                </h3>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{train.origin.name}</span>
                  <ArrowRight className="h-3 w-3 text-slate-400 flex-shrink-0" />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{train.destination.name}</span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs font-semibold text-rail-blue">
                <span>View Route & Live Map</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ─── Feature Grid (Connected APIs) ─────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            icon: <MapPin className="h-6 w-6" />,
            color: 'bg-sky-500/10 text-rail-blue',
            title: 'MapTiler Vector Maps',
            desc: 'High-resolution MapTiler vector styles with live train GPS telemetry, smooth polyline glow, and camera tracking.',
          },
          {
            icon: <Zap className="h-6 w-6" />,
            color: 'bg-emerald-500/10 text-emerald-600',
            title: 'RailRadar Live Intelligence',
            desc: 'Direct integration with official RailRadar APIs for real-time station halts, delays, platforms, and ETAs.',
          },
          {
            icon: <Clock className="h-6 w-6" />,
            color: 'bg-amber-500/10 text-amber-600',
            title: 'Weather & Elevation Profiles',
            desc: 'Realtime OpenWeather station metrics paired with OpenTopography SRTM DEM profiles along the track.',
          },
        ].map((f, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 * i }}
            className="glass-panel rounded-3xl p-6 space-y-3"
          >
            <div className={cn('h-12 w-12 rounded-2xl flex items-center justify-center', f.color)}>
              {f.icon}
            </div>
            <h3 className="font-bold text-lg text-slate-900 dark:text-white">{f.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{f.desc}</p>
          </motion.div>
        ))}
      </section>
    </div>
  );
}
