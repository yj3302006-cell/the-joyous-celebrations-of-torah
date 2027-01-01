import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useWeddings } from '../context/WeddingsContext';
import {
  generateHebrewMonths,
  HebrewMonthData,
  CalendarDayInfo,
  getHebrewFastDayName,
  getHebrewHolidayName,
} from '../utils/hebrewCalendar';
import { Wedding } from '../types/wedding';
import { formatWeddingLocation } from '../utils/hebrewDate';
import {
  matchesWeddingSearch,
  matchesHebrewDate,
  parseGregorianDateQuery,
  matchesGregorianDate,
  parseHebrewDateQuery,
} from '../utils/smartSearch';
import {
  Calendar as CalendarIcon,
  ChevronRight,
  ChevronLeft,
  Search,
  Sparkles,
  MapPin,
  CheckCircle2,
  X,
  Filter,
  ArrowRight,
  Heart,
  MessageSquare,
} from 'lucide-react';

const getHolidayIcon = (holidayName: string): string => {
  if (holidayName.includes('ראש השנה')) return '🍎';
  if (holidayName.includes('יום הכיפורים')) return '📖';
  if (holidayName.includes('סוכות')) return '🌿';
  if (holidayName.includes('שמיני עצרת')) return '📜';
  if (holidayName.includes('פסח')) return '🍷';
  if (holidayName.includes('שבועות')) return '🌾';
  if (holidayName.includes('חנוכה')) return '🕎';
  if (holidayName.includes('פורים')) return '🎭';
  return '✨';
};

const getFastDayIcon = (fastDayName: string): string =>
  fastDayName.includes('תשעה באב') ? '🕯️' : '⏳';

const WEEK_DAYS = [
  { name: 'ראשון', short: 'א׳' },
  { name: 'שני', short: 'ב׳' },
  { name: 'שלישי', short: 'ג׳' },
  { name: 'רביעי', short: 'ד׳' },
  { name: 'חמישי', short: 'ה׳' },
  { name: 'שישי (ערש״ק)', short: 'ו׳' },
  { name: 'שבת קודש', short: 'שבת' },
];

export const HebrewCalendarView: React.FC<{ initialDateIso?: string }> = ({ initialDateIso }) => {
  const { weddings, setActiveTab, blockedDates, setSelectedWedding } = useWeddings();
  const months = useMemo(() => generateHebrewMonths(), []);
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const isDatePast = (dateIso: string) => dateIso < todayIso;

  const blockedDatesByIso = useMemo(() => {
    const map = new Map<string, (typeof blockedDates)[0]>();
    (blockedDates || []).forEach((b) => {
      if (b.dateGregorian) {
        map.set(b.dateGregorian, b);
      }
    });
    return map;
  }, [blockedDates]);

  // Find month with upcoming wedding or current month as default
  const initialMonthIndex = useMemo(() => {
    // Find closest upcoming wedding
    const upcoming = weddings
      .filter((w) => w.dateGregorian >= todayIso)
      .sort((a, b) => a.dateGregorian.localeCompare(b.dateGregorian));

    const targetDate = upcoming.length > 0 ? upcoming[0].dateGregorian : todayIso;
    const idx = months.findIndex((m) => m.days.some((d) => d.dateIso === targetDate));
    return idx !== -1 ? idx : 1; // default to Elul / Tishrei
  }, [months, weddings, todayIso]);

  const requestedMonthIndex = initialDateIso
    ? months.findIndex((month) => month.days.some((day) => day.dateIso === initialDateIso))
    : -1;
  const [currentMonthIndex, setCurrentMonthIndex] = useState<number>(
    requestedMonthIndex >= 0 ? requestedMonthIndex : initialMonthIndex
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const monthChipsRef = useRef<HTMLDivElement>(null);

  const currentMonth: HebrewMonthData = months[currentMonthIndex] || months[0];

  useEffect(() => {
    if (initialDateIso) return;
    const selectedChip = monthChipsRef.current?.querySelector<HTMLButtonElement>(
      `[data-month-index="${currentMonthIndex}"]`
    );
    selectedChip?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [currentMonthIndex, initialDateIso]);

  // Map weddings by dateIso
  const weddingsByDate = useMemo(() => {
    const map = new Map<string, Wedding[]>();
    for (const w of weddings) {
      if (!map.has(w.dateGregorian)) {
        map.set(w.dateGregorian, []);
      }
      map.get(w.dateGregorian)!.push(w);
    }
    return map;
  }, [weddings]);

  // Search filter across ALL weddings using smart Hebrew & Gregorian date matcher
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return weddings.filter((w) => matchesWeddingSearch(w, searchQuery));
  }, [weddings, searchQuery]);

  // Matching calendar days (for when user searches a specific date like "28.11" or "כג חשוון תשפז")
  const matchingCalendarDays = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];

    const parsedGreg = parseGregorianDateQuery(q);
    const parsedHeb = parseHebrewDateQuery(q);
    const matches: { monthIndex: number; month: HebrewMonthData; day: CalendarDayInfo }[] = [];

    months.forEach((m, mIdx) => {
      m.days.forEach((d) => {
        let isMatch = false;

        // 1. Gregorian date match (e.g. 28.11, 28/11, 2026-11-28, 28 בנובמבר)
        if (parsedGreg && matchesGregorianDate(d.dateIso, parsedGreg)) {
          isMatch = true;
        }

        // 2. Structured Hebrew date match (e.g. "כג חשוון תשפז", "כ\"ג חשון", "23 מרחשוון")
        if (!isMatch && parsedHeb) {
          const dayMatches = parsedHeb.day === undefined || d.hebrewDay === parsedHeb.day;
          const monthMatches =
            parsedHeb.month === undefined ||
            m.month.includes(parsedHeb.month) ||
            parsedHeb.month.includes(m.month);
          const yearMatches = parsedHeb.year === undefined || m.year === parsedHeb.year;

          if (dayMatches && monthMatches && yearMatches) {
            isMatch = true;
          }
        }

        // 3. Fallback Hebrew date match on day + month text
        if (!isMatch) {
          const fullHebDate = `${d.hebrewDayStr} ${m.title}`;
          if (matchesHebrewDate(fullHebDate, q)) {
            isMatch = true;
          }
        }

        if (isMatch) {
          matches.push({ monthIndex: mIdx, month: m, day: d });
        }
      });
    });

    return matches;
  }, [months, searchQuery]);

  // Count months with weddings for quick badges
  const monthsWithWeddings = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of weddings) {
      const monthObj = months.find((m) => m.days.some((d) => d.dateIso === w.dateGregorian));
      if (monthObj) {
        counts.set(monthObj.key, (counts.get(monthObj.key) || 0) + 1);
      }
    }
    return counts;
  }, [months, weddings]);

  // Auto jump to month when searching a specific wedding or date
  useEffect(() => {
    if (!searchQuery.trim()) return;
    if (searchResults.length > 0) {
      const idx = months.findIndex((m) =>
        m.days.some((d) => d.dateIso === searchResults[0].dateGregorian)
      );
      if (idx !== -1 && idx !== currentMonthIndex) {
        setCurrentMonthIndex(idx);
      }
    } else if (matchingCalendarDays.length > 0) {
      const targetMonthIdx = matchingCalendarDays[0].monthIndex;
      if (targetMonthIdx !== currentMonthIndex) {
        setCurrentMonthIndex(targetMonthIdx);
      }
    }
  }, [searchQuery, searchResults, matchingCalendarDays, months]);

  // Jump to specific wedding date
  const handleJumpToWedding = (wedding: Wedding) => {
    const idx = months.findIndex((m) => m.days.some((d) => d.dateIso === wedding.dateGregorian));
    if (idx !== -1) {
      setCurrentMonthIndex(idx);
    }
  };

  // Check if a day matches search
  const isDayMatchingSearch = (dateIso: string) => {
    if (!searchQuery.trim()) return false;
    if (searchResults.some((w) => w.dateGregorian === dateIso)) return true;
    return matchingCalendarDays.some((m) => m.day.dateIso === dateIso);
  };

  // Month stats
  const currentMonthWeddingsCount = useMemo(() => {
    let count = 0;
    for (const d of currentMonth.days) {
      const dayWeddings = weddingsByDate.get(d.dateIso);
      if (dayWeddings && dayWeddings.length > 0) {
        count += dayWeddings.length;
      }
    }
    return count;
  }, [currentMonth, weddingsByDate]);

  const currentMonthFreeDaysCount = useMemo(() => {
    return currentMonth.days.filter((d) => {
      const dayWeddings = weddingsByDate.get(d.dateIso);
      return (
        d.dateIso >= todayIso &&
        d.dayOfWeek < 5 &&
        (!dayWeddings || dayWeddings.length === 0) &&
        !blockedDatesByIso.has(d.dateIso) &&
        !getHebrewHolidayName(d.dateIso) &&
        !getHebrewFastDayName(d.dateIso)
      );
    }).length;
  }, [currentMonth, weddingsByDate, blockedDatesByIso, todayIso]);

  const scrollMonthChips = (direction: 'previous' | 'next') => {
    const container = monthChipsRef.current;
    if (!container) return;

    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-month-index]'));
    const containerRect = container.getBoundingClientRect();
    const visibleIndexes = buttons
      .filter((button) => {
        const rect = button.getBoundingClientRect();
        return rect.right > containerRect.left && rect.left < containerRect.right;
      })
      .map((button) => Number(button.dataset.monthIndex));
    if (visibleIndexes.length === 0) return;

    const scrollStep = Math.max(1, Math.floor(visibleIndexes.length * 0.75));
    const edgeIndex =
      direction === 'next' ? Math.max(...visibleIndexes) : Math.min(...visibleIndexes);
    const targetIndex =
      direction === 'next'
        ? Math.min(months.length - 1, edgeIndex + scrollStep)
        : Math.max(0, edgeIndex - scrollStep);
    const target = buttons.find((button) => Number(button.dataset.monthIndex) === targetIndex);

    target?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6" dir="rtl">
      {/* Top Banner & Header */}
      <div className="bg-gradient-to-br from-stone-900 via-amber-950 to-stone-900 text-white rounded-3xl p-6 sm:p-8 border border-amber-500/30 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold">
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>ישיבת רנה של תורה - כרמיאל</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold font-serif text-white tracking-tight">
              לוח שנה עברי • שמחות הישיבה
            </h1>
            <p className="text-stone-300 text-xs sm:text-sm font-serif max-w-2xl">
              תצוגת לוח שנה עברי מרוכזת: מעקב אחר תאריכי החתונות, בדיקת ימים פנויים לקביעת שמחות,
              וחיפוש מתקדם לפי תאריך, אולם או שם חתן.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveTab('list')}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <span>מעבר לרשימת החתונות</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Search Engine Bar */}
        <div className="mt-6 pt-5 border-t border-amber-500/20">
          <div className="relative max-w-2xl">
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-amber-400">
              <Search className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש בלוח: הקלד שם חתן, אולם שמחות, עיר או תאריך עברי/לועזי..."
              className="w-full pr-11 pl-10 py-3 rounded-2xl bg-white/10 hover:bg-white/15 focus:bg-stone-900 border border-amber-500/40 focus:border-amber-400 text-white placeholder-stone-400 text-sm focus:outline-hidden transition-all shadow-inner"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-stone-400 hover:text-white cursor-pointer"
                title="נקה חיפוש"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Search Results Summary */}
          {searchQuery.trim() && (
            <div className="mt-3 bg-stone-900/90 border border-amber-400/40 rounded-2xl p-4 text-xs">
              <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <span className="font-semibold text-amber-300 flex items-center gap-1.5 flex-wrap">
                  <Filter className="w-3.5 h-3.5" />
                  <span>תוצאות חיפוש עבור &ldquo;{searchQuery}&rdquo;:</span>
                  {searchResults.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-800 text-amber-100 font-bold text-[11px]">
                      {searchResults.length} חתונות
                    </span>
                  )}
                  {matchingCalendarDays.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-200 border border-emerald-500/40 font-bold text-[11px]">
                      {matchingCalendarDays.length} תאריכים בלוח
                    </span>
                  )}
                </span>
                {searchResults.length === 0 && matchingCalendarDays.length === 0 && (
                  <span className="text-stone-400">לא נמצאו חתונות או תאריכים התואמים לחיפוש זה</span>
                )}
              </div>

              {/* Single Date Highlight Banner */}
              {matchingCalendarDays.length === 1 && (() => {
                const single = matchingCalendarDays[0];
                const dayWeddings = weddingsByDate.get(single.day.dateIso) || [];
                const isFree = dayWeddings.length === 0;
                const blockedEntry = blockedDatesByIso.get(single.day.dateIso);
                const holidayName =
                  blockedEntry?.showHolidayAlongside === false
                    ? null
                    : getHebrewHolidayName(single.day.dateIso);
                const fastDayName =
                  holidayName === 'יום הכיפורים'
                    ? null
                    : getHebrewFastDayName(single.day.dateIso);
                const isAvailable =
                  isFree &&
                  !isDatePast(single.day.dateIso) &&
                  !single.day.isShabbat &&
                  !single.day.isFriday &&
                  !blockedEntry &&
                  !holidayName &&
                  !fastDayName;
                const dateMessage = !isFree
                  ? `ביום זה מתקיימת ${dayWeddings.length === 1 ? 'חתונה אחת' : 'שתי חתונות'} בישיבה.`
                  : blockedEntry
                  ? blockedEntry.title
                  : holidayName
                  ? holidayName
                  : fastDayName
                  ? fastDayName
                  : single.day.isShabbat
                  ? 'שבת שלום ומבורך!'
                  : isDatePast(single.day.dateIso)
                  ? 'התאריך עבר ואינו מסומן כפנוי.'
                  : single.day.isFriday
                  ? 'ערב שבת — אינו מסומן כפנוי.'
                  : '✨ תאריך זה פנוי לקביעת שמחות! אין חתונות בישיבה ביום זה (מוצג ומודגש כעת בלוח למטה).';
                return (
                  <div
                    className={`p-3.5 rounded-xl border mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isAvailable
                        ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-100'
                        : 'bg-amber-950/90 border-amber-500/60 text-amber-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isAvailable ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                      {isAvailable ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Sparkles className="w-5 h-5 text-amber-400" />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-serif font-bold text-white">
                          נמצא תאריך בלוח: יום {WEEK_DAYS[single.day.dayOfWeek]?.name}, {single.day.hebrewDayStr} {single.month.title} ({single.day.gregorianDay}.{single.day.gregorianMonth}.{single.day.gregorianYear})
                        </div>
                        <div className="text-[11px] opacity-90 mt-0.5">
                          {dateMessage}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => setCurrentMonthIndex(single.monthIndex)}
                      className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0"
                    >
                      עבור לחודש זה בלוח
                    </button>
                  </div>
                );
              })()}

              {/* Matching Weddings */}
              {searchResults.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1 mb-2">
                  {searchResults.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => {
                        handleJumpToWedding(w);
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-950/80 hover:bg-amber-900 text-amber-100 border border-amber-500/50 transition-all cursor-pointer text-xs"
                    >
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <div className="flex flex-col items-start leading-tight">
                        <span className="font-bold font-serif">{w.groomName}</span>
                        <span className="text-[10px] font-semibold text-amber-300">ני״ו</span>
                      </div>
                      <span className="text-stone-300">({w.dateHebrew})</span>
                      <span className="text-amber-300 font-medium">📍 {formatWeddingLocation(w)}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Matching Free Dates (When search matches dates with no wedding) */}
              {matchingCalendarDays.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {matchingCalendarDays.map(({ monthIndex, month, day }) => {
                    const dayWeddings = weddingsByDate.get(day.dateIso) || [];
                    const isFree = dayWeddings.length === 0;
                    const blockedEntry = blockedDatesByIso.get(day.dateIso);
                    const holidayName =
                      blockedEntry?.showHolidayAlongside === false
                        ? null
                        : getHebrewHolidayName(day.dateIso);
                    const fastDayName =
                      holidayName === 'יום הכיפורים'
                        ? null
                        : getHebrewFastDayName(day.dateIso);
                    const isPast = isDatePast(day.dateIso);
                    const isAvailable =
                      isFree &&
                      !isPast &&
                      !day.isShabbat &&
                      !day.isFriday &&
                      !blockedEntry &&
                      !holidayName &&
                      !fastDayName;

                    return (
                      <button
                        key={day.dateIso}
                        onClick={() => setCurrentMonthIndex(monthIndex)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all cursor-pointer text-xs ${
                          blockedEntry?.displayMode === 'message'
                            ? 'bg-sky-950/80 hover:bg-sky-900 text-sky-100 border-sky-500/50'
                            : blockedEntry
                            ? 'bg-stone-900 hover:bg-stone-800 text-amber-200 border-amber-600/50'
                            : holidayName || fastDayName || day.isShabbat
                            ? 'bg-amber-950/80 hover:bg-amber-900 text-amber-200 border-amber-500/50'
                            : isAvailable
                            ? 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-100 border-emerald-500/50'
                            : isPast || isFree
                            ? 'bg-stone-900 hover:bg-stone-800 text-stone-200 border-stone-600/50'
                            : 'bg-amber-950/60 hover:bg-amber-900 text-amber-200 border-amber-500/40'
                        }`}
                      >
                        {blockedEntry?.displayMode === 'message' ? (
                          <MessageSquare className="h-3.5 w-3.5 text-sky-300" />
                        ) : blockedEntry ? (
                          <span className="text-amber-400">⚠️</span>
                        ) : holidayName || fastDayName || day.isShabbat ? (
                          <span>🕯️</span>
                        ) : isAvailable ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : isPast || isFree ? (
                          <CalendarIcon className="w-3.5 h-3.5 text-stone-400" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        )}
                        <span className="font-bold font-serif">
                          {day.hebrewDayStr} {month.title} ({day.gregorianDay}.{day.gregorianMonth})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            blockedEntry?.displayMode === 'message'
                              ? 'bg-sky-700 text-white'
                              : blockedEntry
                              ? 'bg-stone-700 text-amber-300'
                              : holidayName || fastDayName || day.isShabbat
                              ? 'bg-amber-700 text-white'
                              : isAvailable
                              ? 'bg-emerald-600 text-white'
                              : isPast || isFree
                              ? 'bg-stone-700 text-stone-200'
                              : 'bg-amber-800 text-amber-100'
                          }`}
                        >
                          {blockedEntry?.displayMode === 'message'
                            ? blockedEntry.title
                            : blockedEntry
                            ? blockedEntry.title
                            : holidayName
                            ? holidayName
                            : fastDayName
                            ? fastDayName
                            : day.isShabbat
                            ? 'שבת קודש • שבת שלום ומבורך!'
                            : isAvailable
                            ? 'פנוי לשמחות (לחץ לצפייה בלוח)'
                            : isPast
                            ? 'התאריך עבר'
                            : day.isFriday
                            ? 'ערב שבת'
                            : isFree
                            ? 'ללא חתונה בישיבה'
                            : `${dayWeddings.length} חתונות ביום זה`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Month Navigation & Selector Bar */}
      <div className="bg-white dark:bg-[#141210] rounded-2xl p-4 sm:p-5 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Previous / Next Month Arrows & Current Month Title */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentMonthIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentMonthIndex === 0}
              className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:border-amber-400 dark:hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
              title="חודש קודם"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="text-right">
              <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-900 dark:text-stone-100 leading-tight">
                חודש {currentMonth.title}
              </h2>
              <div className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                {currentMonth.gregorianRange}
              </div>
            </div>

            <button
              onClick={() => setCurrentMonthIndex((prev) => Math.min(months.length - 1, prev + 1))}
              disabled={currentMonthIndex === months.length - 1}
              className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:border-amber-400 dark:hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
              title="חודש הבא"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>

          {/* Month Stats Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
              <span>שמחות בחודש זה: {currentMonthWeddingsCount}</span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>ימי חול פנויים: {currentMonthFreeDaysCount}</span>
            </div>

            {/* Jump to Today Button */}
            <button
              onClick={() => setCurrentMonthIndex(initialMonthIndex)}
              className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-medium transition-all cursor-pointer"
            >
              חזור לחודש הנוכחי
            </button>
          </div>
        </div>

        {/* Quick Month Chips with Wedding Counts */}
        <div className="flex items-center gap-1.5 min-w-0 text-xs">
          <button
            type="button"
            onClick={() => scrollMonthChips('previous')}
            aria-label="חודשים קודמים"
            title="חודשים קודמים"
            className="shrink-0 p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div
            ref={monthChipsRef}
            className="flex flex-1 min-w-0 items-center gap-1.5 overflow-x-auto pb-1 pt-1 no-scrollbar scroll-smooth"
          >
          {months.map((m, idx) => {
            const count = monthsWithWeddings.get(m.key) || 0;
            const isSelected = idx === currentMonthIndex;
            return (
              <button
                key={m.key}
                data-month-index={idx}
                onClick={() => setCurrentMonthIndex(idx)}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-amber-800 text-white font-bold shadow-xs'
                    : 'bg-stone-50 dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200/80 dark:border-stone-800'
                }`}
              >
                <span>{m.title}</span>
                {count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      isSelected
                        ? 'bg-amber-400 text-stone-950'
                        : 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
          </div>
          <button
            type="button"
            onClick={() => scrollMonthChips('next')}
            aria-label="חודשים הבאים"
            title="חודשים הבאים"
            className="shrink-0 p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid View */}
      <div
        data-calendar-screenshot
        className="bg-white dark:bg-[#12100e] rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden"
      >
        {/* Days of the Week Header */}
        <div className="grid grid-cols-7 bg-stone-100/90 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 text-center font-serif font-bold text-xs sm:text-sm text-stone-800 dark:text-stone-200 py-3">
          {WEEK_DAYS.map((wd, i) => (
            <div
              key={wd.name}
              className={`px-1 ${i === 6 ? 'text-amber-900 dark:text-amber-400 font-extrabold' : ''}`}
            >
              <span className="hidden sm:inline">{wd.name}</span>
              <span className="sm:hidden">{wd.short}</span>
            </div>
          ))}
        </div>

        {/* Day Tiles Grid */}
        <div className="calendar-day-grid grid grid-cols-7 gap-px bg-stone-200 dark:bg-stone-800">
          {/* Empty Padding Cells Before Day 1 */}
          {Array.from({ length: currentMonth.firstDayOfWeek }).map((_, padIdx) => (
            <div
              key={`pad-${padIdx}`}
              className="calendar-day-spacer bg-stone-50/50 dark:bg-[#0c0a09]/60 min-h-[110px] sm:min-h-[140px] p-2 text-stone-300 dark:text-stone-700 text-xs"
            />
          ))}

          {/* Actual Month Days */}
          {currentMonth.days.map((day: CalendarDayInfo) => {
            const dayWeddings = weddingsByDate.get(day.dateIso) || [];
            const hasWeddings = dayWeddings.length > 0;
            const matchesSearch = isDayMatchingSearch(day.dateIso);
            const blockedEntry = blockedDatesByIso.get(day.dateIso);
            const calendarHolidayName = getHebrewHolidayName(day.dateIso);
            const holidayName =
              blockedEntry?.showHolidayAlongside === false
                ? null
                : calendarHolidayName;
            const fastDayName =
              holidayName === 'יום הכיפורים'
                ? null
                : getHebrewFastDayName(day.dateIso);
            const isTishaBav = fastDayName === 'תשעה באב';
            const dayBackgroundImage = isTishaBav
              ? '/assets/tisha-bav-temple.png'
              : day.isShabbat
              ? '/assets/shabbat.webp?v=2'
              : null;

            return (
              <div
                key={day.dateIso}
                style={
                  dayBackgroundImage
                    ? {
                        backgroundImage: `url('${dayBackgroundImage}')`,
                        backgroundPosition: 'center',
                        backgroundSize: 'cover',
                      }
                    : undefined
                }
                className={`calendar-day-cell min-h-[110px] sm:min-h-[140px] p-2 sm:p-2.5 flex flex-col justify-between transition-all relative ${
                  matchesSearch
                    ? 'bg-amber-100/90 dark:bg-amber-950/90 ring-4 ring-amber-500 shadow-xl scale-[1.02] z-20'
                    : hasWeddings
                    ? 'bg-amber-50/40 dark:bg-[#191512] hover:bg-amber-50/70 dark:hover:bg-[#201b16]'
                    : holidayName || fastDayName
                    ? 'bg-amber-50/60 dark:bg-[#191512] hover:bg-amber-50/80 dark:hover:bg-[#201b16]'
                    : day.isShabbat
                    ? 'bg-stone-50/90 dark:bg-[#100e0d]'
                    : 'bg-white dark:bg-[#141210] hover:bg-stone-50/60 dark:hover:bg-[#191613]'
                } ${day.isToday ? 'ring-2 ring-inset ring-amber-600 dark:ring-amber-500' : ''}`}
              >
                {/* Tile Header: Hebrew Day & Gregorian Day */}
                <div className="flex items-center justify-between gap-1 mb-1">
                  <div className="flex items-center gap-1">
                    <span
                      className={`text-sm sm:text-base font-bold font-serif ${
                        hasWeddings
                          ? 'text-amber-900 dark:text-amber-300 font-extrabold'
                          : day.isShabbat
                          ? 'text-stone-700 dark:text-stone-300'
                          : 'text-stone-900 dark:text-stone-100'
                      }`}
                    >
                      {day.hebrewDayStr}
                    </span>
                    {day.isToday && !day.isShabbat && (
                      <span className="text-[10px] bg-amber-600 text-white font-bold px-1.5 py-0.2 rounded-full hidden sm:inline">
                        היום
                      </span>
                    )}
                    {matchesSearch && !day.isShabbat && (
                      <span className="text-[10px] bg-amber-700 text-white font-bold px-1.5 py-0.2 rounded-full shadow-xs">
                        נמצא!
                      </span>
                    )}
                  </div>

                  <span className="text-[10px] sm:text-[11px] text-stone-400 dark:text-stone-500 font-mono">
                    {day.gregorianDay}.{day.gregorianMonth}
                  </span>
                </div>

                {/* Day Content */}
                <div className="flex-1 flex flex-col justify-center my-1 gap-1">
                  {holidayName && (
                    <div className="flex items-center justify-center gap-1 rounded-md border border-amber-300/80 bg-amber-50/90 px-1 py-0.5 text-[10px] sm:text-xs font-bold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-200">
                      <span role="img" aria-label={`סמל ${holidayName}`} className="text-sm leading-none">
                        {getHolidayIcon(holidayName)}
                      </span>
                      <span>{holidayName}</span>
                    </div>
                  )}
                  {!day.isShabbat && fastDayName && (
                    <div className="flex items-center justify-center gap-1 rounded-md border border-orange-300/80 bg-orange-50/90 px-1 py-0.5 text-[10px] font-bold text-orange-950 dark:border-orange-800/60 dark:bg-orange-950/60 dark:text-orange-200 sm:text-xs">
                      <span
                        role="img"
                        aria-label={isTishaBav ? 'תשעה באב' : 'סימון צום'}
                        className="text-sm leading-none"
                      >
                        {getFastDayIcon(fastDayName)}
                      </span>
                      <span>{fastDayName}</span>
                    </div>
                  )}
                  {!day.isShabbat && (hasWeddings ? (
                    /* Day has Weddings */
                    <div className="space-y-1.5">
                      {/* Notice if 2 weddings on the same date */}
                      {dayWeddings.length >= 2 && (
                        <div className="text-[10px] font-bold text-amber-900 dark:text-amber-200 bg-amber-200/90 dark:bg-amber-900/80 border border-amber-300 dark:border-amber-700 rounded px-1.5 py-0.5 text-center leading-tight">
                          ✨ שתי חתונות באותו יום!
                        </div>
                      )}

                      {/* Wedding Mini-Cards */}
                      {dayWeddings.map((w) => (
                        <button
                          type="button"
                          key={w.id}
                          onClick={() => setSelectedWedding(w)}
                          aria-label={`פתיחת כרטיס החתונה של ${w.groomName}`}
                          title="לפתיחת הכרטיס בגודל מלא"
                          className="calendar-mini-wedding w-full p-1.5 rounded-lg bg-gradient-to-r from-amber-900 to-amber-950 text-white text-right shadow-xs border border-amber-400/40 transition hover:border-amber-200 hover:shadow-md cursor-pointer"
                        >
                          <div className="text-[11px] sm:text-xs font-bold font-serif text-amber-200 leading-tight">
                            <div className="truncate">{w.groomName}</div>
                            <div className="text-[9px] sm:text-[10px] text-amber-300 font-semibold">ני״ו</div>
                          </div>
                          <div className="calendar-wedding-location text-[9px] sm:text-[10px] text-stone-300 truncate">
                            {formatWeddingLocation(w)}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : blockedEntry?.displayMode === 'message' ? (
                    /* Day has a custom message without an alert marker */
                    <div className="text-center py-1 sm:py-1.5 px-0.5">
                      <div className="flex flex-col items-center justify-center gap-0.5 p-1.5 rounded-lg bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 text-sky-950 dark:text-sky-200 text-[10px] sm:text-[11px] font-bold leading-tight shadow-2xs">
                        <span className="font-extrabold line-clamp-2">{blockedEntry.title}</span>
                        {blockedEntry.note &&
                        !blockedEntry.note.includes('הנחיית') &&
                        !blockedEntry.note.includes('הנהלת הישיבה') && (
                          <span className="text-[9px] text-stone-600 dark:text-stone-400 font-normal line-clamp-1">
                            {blockedEntry.note}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : blockedEntry ? (
                    /* Day has Blocked Date */
                    <div className="text-center py-1 sm:py-1.5 px-0.5">
                      <div className="flex flex-col items-center justify-center gap-0.5 p-1.5 rounded-lg bg-amber-50/90 dark:bg-[#1d1611] border border-amber-300 dark:border-amber-800/70 text-stone-800 dark:text-stone-200 text-[10px] sm:text-[11px] font-bold leading-tight shadow-2xs">
                        <span className="font-extrabold text-amber-900 dark:text-amber-300 flex items-center gap-1">
                          <span className="text-xs">⚠️</span>
                          <span className="line-clamp-2">{blockedEntry.title}</span>
                        </span>
                        {blockedEntry.note &&
                        !blockedEntry.note.includes('הנחיית') &&
                        !blockedEntry.note.includes('הנהלת הישיבה') && (
                          <span className="text-[9px] text-stone-600 dark:text-stone-400 font-normal line-clamp-1">
                            {blockedEntry.note}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : !isDatePast(day.dateIso) && !holidayName && !fastDayName && !day.isFriday ? (
                      /* Day has NO Weddings: פנוי */
                      <div className="text-center py-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-bold tracking-wide shadow-2xs">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>פנוי</span>
                        </span>
                      </div>
                  ) : null)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend & Help Footer */}
      <div className="bg-stone-50 dark:bg-[#141210] rounded-2xl p-4 border border-stone-200 dark:border-stone-800 text-xs text-stone-600 dark:text-stone-400 flex flex-wrap items-center justify-between gap-4 font-serif">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-gradient-to-r from-amber-900 to-amber-950 border border-amber-400/40" />
            <span>יום עם חתונה</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700" />
            <span><strong>פנוי</strong> - יום ללא חתונה, זמין לקביעת שמחות</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-amber-200 dark:bg-amber-900 border border-amber-400 dark:border-amber-600" />
            <span>שתי חתונות באותו יום</span>
          </div>
        </div>

        <div>
          מעוניינים לעדכן תאריך חתונה בלוח? פנו לגבאי השמחות או שלחו הודעה באתר.
        </div>
      </div>
    </div>
  );
};
