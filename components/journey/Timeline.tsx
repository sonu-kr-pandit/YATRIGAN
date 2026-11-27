'use client';

import React, { useEffect, useRef } from 'react';
import { CheckCircle2, Circle, Radio, Navigation, Clock } from 'lucide-react';
import { Station } from '@/types/train';
import { formatDelay } from '@/utils/format';
import { cn } from '@/utils/cn';

interface TimelineProps {
  stations: Station[];
  currentStationCode?: string;
  className?: string;
}

export function Timeline({ stations, currentStationCode, className }: TimelineProps) {
  const currentRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to current station on mount / update
  useEffect(() => {
    if (currentRef.current && scrollContainerRef.current) {
      const timer = setTimeout(() => {
        currentRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [currentStationCode, stations]);

  const scrollToCurrent = () => {
    currentRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const currentStationIndex = stations.findIndex(
    (s) => s.status === 'current' || s.code === currentStationCode
  );

  return (
    <div
      className={cn(
        'glass-panel flex flex-col rounded-3xl shadow-glass overflow-hidden',
        className
      )}
    >
      {/* ─── Sticky Header ─── */}
      <div className="flex-shrink-0 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 px-6 py-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md z-10">
        <div>
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <span>Station Route Timeline</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {stations.length} stations across route
          </p>
        </div>

        {currentStationIndex !== -1 && (
          <button
            onClick={scrollToCurrent}
            title="Jump to current live station"
            className="flex items-center gap-1.5 rounded-xl bg-rail-blue/10 hover:bg-rail-blue hover:text-white px-3 py-1.5 font-semibold text-xs text-rail-blue transition-all active:scale-95 flex-shrink-0"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Live Station</span>
          </button>
        )}
      </div>

      {/* ─── Sliding / Scrollable Stations List ─── */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-6 py-5 scroll-smooth overscroll-contain select-none focus:outline-none"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(56, 189, 248, 0.4) transparent',
        }}
      >
        <div className="relative pl-6 before:absolute before:bottom-3 before:left-3 before:top-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
          <div className="space-y-6">
            {stations.map((st, idx) => {
              const isPassed = st.status === 'passed';
              const isCurrent =
                st.status === 'current' ||
                st.code === currentStationCode ||
                (currentStationIndex === -1 && idx === 0);
              const isUpcoming = !isPassed && !isCurrent;
              const delayInfo = formatDelay(st.delayMinutes);

              return (
                <div
                  key={st.code + '-' + idx}
                  ref={isCurrent ? currentRef : undefined}
                  className={cn(
                    'relative flex items-start justify-between gap-4 p-2.5 rounded-2xl transition-all duration-200',
                    isCurrent
                      ? 'bg-sky-500/10 border border-sky-500/30 shadow-sm'
                      : 'hover:bg-slate-100/50 dark:hover:bg-slate-800/40'
                  )}
                >
                  {/* Timeline Marker Dot */}
                  <div className="absolute -left-[1.65rem] top-3.5 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-background">
                    {isPassed && (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 fill-emerald-500/20" />
                    )}
                    {isCurrent && (
                      <div className="relative flex items-center justify-center">
                        <Radio className="h-5 w-5 text-rail-blue animate-pulse" />
                        <span className="absolute h-8 w-8 rounded-full bg-rail-blue/20 animate-ping" />
                      </div>
                    )}
                    {isUpcoming && (
                      <Circle className="h-4 w-4 text-slate-300 dark:text-slate-700" />
                    )}
                  </div>

                  {/* Station Name & Info */}
                  <div className="flex-1 min-w-0 pl-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4
                        className={cn(
                          'font-bold truncate',
                          isCurrent
                            ? 'text-rail-blue text-sm'
                            : isPassed
                            ? 'text-slate-800 dark:text-slate-200 text-xs'
                            : 'text-slate-500 dark:text-slate-400 text-xs'
                        )}
                      >
                        {st.name} <span className="font-mono text-[11px] opacity-75">({st.code})</span>
                      </h4>

                      {isCurrent && (
                        <span className="rounded-md bg-rail-blue px-1.5 py-0.5 font-mono text-[9px] font-bold text-white shadow-sm flex-shrink-0">
                          CURRENT
                        </span>
                      )}

                      {st.platform && (
                        <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.2 font-mono text-[9px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 flex-shrink-0">
                          PF {st.platform}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span>{st.distanceKm} km</span>
                      {st.haltMinutes ? <span>Halt: {st.haltMinutes}m</span> : null}
                    </div>
                  </div>

                  {/* Schedule & Delay Timing */}
                  <div className="text-right font-mono text-xs flex-shrink-0">
                    <div
                      className={cn(
                        'font-bold',
                        isCurrent
                          ? 'text-rail-blue'
                          : 'text-slate-800 dark:text-slate-200'
                      )}
                    >
                      {st.actualArrival || st.scheduledArrival || st.scheduledDeparture || '--:--'}
                    </div>
                    {st.delayMinutes > 0 ? (
                      <div className={cn('text-[10px] font-bold', delayInfo.color)}>
                        +{st.delayMinutes}m delay
                      </div>
                    ) : (
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        On Time
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
