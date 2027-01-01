import React, { useState, useMemo } from 'react';
import { useWeddings } from '../context/WeddingsContext';
import { WeddingCard } from './WeddingCard';
import { WeddingGroupBadges } from './WeddingGroupBadges';
import { exportWeddingsToExcel } from '../utils/excelExport';
import { exportWeddingsToPdf } from '../utils/pdfExport';
import { matchesWeddingSearch } from '../utils/smartSearch';
import { updateDirectLinkParameters } from '../utils/directLinks';
import { getIsraelIsoDate } from '../utils/hebrewDate';
import {
  Search,
  PlusCircle,
  Filter,
  Calendar,
  Sparkles,
  Archive,
  Grid,
  List as ListIcon,
  ChevronLeft,
  FileSpreadsheet,
  Download,
  FileText,
} from 'lucide-react';

export const WeddingsList: React.FC = () => {
  const { weddings, weddingsLoadStatus, archivedWeddings, setActiveTab, weddingGroups, weddingLabels } = useWeddings();
  const allWeddings = useMemo(() => [...weddings, ...archivedWeddings], [weddings, archivedWeddings]);

  const [searchQuery, setSearchQuery] = useState(
    () => new URLSearchParams(window.location.search).get('search') || ''
  );
  const [selectedGroup, setSelectedGroup] = useState(
    () => new URLSearchParams(window.location.search).get('group')
      || new URLSearchParams(window.location.search).get('shiur')
      || new URLSearchParams(window.location.search).get('cycle')
      || 'ALL'
  );
  const [timeFilter, setTimeFilter] = useState<'all' | 'upcoming' | 'past'>(() => {
    const filter = new URLSearchParams(window.location.search).get('time');
    return filter === 'upcoming' || filter === 'past' ? filter : 'all';
  });
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const updateSearchQuery = (value: string) => {
    setSearchQuery(value);
    updateDirectLinkParameters({ search: value || null });
  };
  const updateGroupFilter = (value: string) => {
    setSelectedGroup(value);
    updateDirectLinkParameters({
      group: value === 'ALL' ? null : value,
      shiur: null,
      cycle: null,
    });
  };
  const updateTimeFilter = (value: 'all' | 'upcoming' | 'past') => {
    setTimeFilter(value);
    updateDirectLinkParameters({ time: value });
  };

  // Today reference for filtering
  const todayStr = getIsraelIsoDate();
  const upcomingWeddings = useMemo(
    () => weddings.filter((wedding) => wedding.dateGregorian >= todayStr),
    [weddings, todayStr]
  );

  // Filtered & sorted weddings
  const filteredWeddings = useMemo(() => {
    const sourceWeddings = searchQuery.trim() || timeFilter === 'all'
      ? allWeddings
      : timeFilter === 'past'
        ? archivedWeddings
        : weddings;
    return sourceWeddings
      .filter((w) => {
        // If searching, allow finding weddings regardless of upcoming/past time filter
        if (!searchQuery.trim()) {
          // Time filter
          if (timeFilter === 'upcoming' && w.dateGregorian < todayStr) return false;
          if (timeFilter === 'past' && w.dateGregorian >= todayStr) return false;
        }

        if (selectedGroup !== 'ALL'
          && !w.groupIds?.includes(selectedGroup)
          && !w.groupNames?.includes(selectedGroup)
          && w.groomShiur !== selectedGroup
          && w.groomCycle !== selectedGroup) return false;

        // Search query with smart Hebrew & Gregorian date support
        if (searchQuery.trim()) {
          return matchesWeddingSearch(w, searchQuery);
        }

        return true;
      })
      .sort((a, b) => {
        const aIsUpcoming = a.dateGregorian >= todayStr;
        const bIsUpcoming = b.dateGregorian >= todayStr;
        if (timeFilter === 'all' && aIsUpcoming !== bIsUpcoming) {
          return aIsUpcoming ? -1 : 1;
        }
        if (timeFilter === 'past' || (timeFilter === 'all' && !aIsUpcoming)) {
          return b.dateGregorian.localeCompare(a.dateGregorian);
        }
        return a.dateGregorian.localeCompare(b.dateGregorian);
      });
  }, [weddings, archivedWeddings, allWeddings, timeFilter, selectedGroup, searchQuery, todayStr]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" dir="rtl">
      {/* Page Title & Top Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <span>רשימת החתונות והשמחות</span>
            <span className="text-sm font-sans font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60">
              {weddingsLoadStatus === 'loading'
                ? null
                : weddingsLoadStatus === 'error'
                  ? 'טעינת החתונות נכשלה'
                  : `${filteredWeddings.length} חתונות`}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1 font-serif">
            כל שמחות הנישואין, עם סינון לפי הקבוצות שהוגדרו באתר
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => exportWeddingsToExcel(upcomingWeddings, weddingLabels)}
            title="הורדת החתונות הקרובות לקובץ אקסל"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-800/80 shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>הורדת החתונות לאקסל</span>
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </button>
          <button
            onClick={() => {
              void exportWeddingsToPdf(upcomingWeddings, weddingLabels).catch((error: unknown) => {
                console.error('Failed to export upcoming weddings as PDF', error);
                window.alert('לא ניתן ליצור את קובץ ה-PDF. נסו שוב.');
              });
            }}
            title="הורדת החתונות הקרובות כקובץ PDF בגודל A4 לאורך"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-300 dark:border-red-800/80 shadow-xs transition-all cursor-pointer"
          >
            <FileText className="w-4 h-4 text-red-600 dark:text-red-400" />
            <span>הורדת החתונות ל-PDF</span>
            <Download className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#141210] p-4 rounded-xl border border-stone-200/90 dark:border-stone-800 shadow-xs mb-6 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="חיפוש לפי שם החתן, הכלה, אולם, עיר או קבוצה..."
              value={searchQuery}
              onChange={(e) => updateSearchQuery(e.target.value)}
              className="w-full pr-9 pl-4 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 focus:outline-hidden focus:border-amber-600 dark:focus:border-amber-500 bg-stone-50/50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500"
            />
          </div>

          {/* Time Filter Tabs */}
          <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800/80 p-1 rounded-lg self-start md:self-auto text-xs font-medium">
            <button
              onClick={() => updateTimeFilter('upcoming')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                timeFilter === 'upcoming'
                  ? 'bg-white dark:bg-amber-950/90 text-stone-900 dark:text-amber-200 font-bold shadow-xs border border-transparent dark:border-amber-800/60'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              חתונות קרובות
            </button>
            <button
              onClick={() => updateTimeFilter('all')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                timeFilter === 'all'
                  ? 'bg-white dark:bg-amber-950/90 text-stone-900 dark:text-amber-200 font-bold shadow-xs border border-transparent dark:border-amber-800/60'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              כל החתונות
            </button>
            <button
              onClick={() => updateTimeFilter('past')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                timeFilter === 'past'
                  ? 'bg-white dark:bg-amber-950/90 text-stone-900 dark:text-amber-200 font-bold shadow-xs border border-transparent dark:border-amber-800/60'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              ארכיון שמחות
            </button>
          </div>

          {/* View Mode Toggle */}
          <div className="hidden sm:flex items-center gap-1 border-r border-stone-200 dark:border-stone-800 pr-2">
            <button
              onClick={() => setViewMode('grid')}
              title="תצוגת כרטיסים"
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-amber-100 dark:bg-amber-950/90 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60'
                  : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              title="תצוגת רשימה"
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-amber-100 dark:bg-amber-950/90 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60'
                  : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <ListIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Group Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs text-stone-600 dark:text-stone-400 border-t border-stone-100 dark:border-stone-800/80 pt-3">
          <span className="font-semibold text-stone-700 dark:text-stone-300 shrink-0">סינון לפי קבוצה:</span>
          <button
            onClick={() => updateGroupFilter('ALL')}
            className={`px-2.5 py-1 rounded-md shrink-0 cursor-pointer ${
              selectedGroup === 'ALL'
                ? 'bg-amber-800 dark:bg-amber-700 text-white font-medium'
                : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300'
            }`}
          >
            כל הקבוצות
          </button>
          {weddingGroups.map((group) => (
            <button
              key={group.id}
              onClick={() => updateGroupFilter(group.id)}
              className={`px-2.5 py-1 rounded-md shrink-0 cursor-pointer ${
                selectedGroup === group.id
                  ? 'bg-amber-800 dark:bg-amber-700 text-white font-medium'
                  : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300'
              }`}
            >
              {group.name}
            </button>
          ))}
        </div>
      </div>

      {/* No results state */}
      {weddingsLoadStatus === 'loading' ? null : weddingsLoadStatus === 'error' ? (
        <div className="text-center py-16 bg-white dark:bg-[#141210] rounded-2xl border border-stone-200 dark:border-stone-800 p-8" role="status">
          <p className="text-stone-600 dark:text-stone-400">לא ניתן לטעון את החתונות כרגע. נסו לרענן את הדף.</p>
        </div>
      ) : filteredWeddings.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-[#141210] rounded-2xl border border-stone-200 dark:border-stone-800 p-8">
          <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100 mb-1">
            לא נמצאו חתונות התואמות לחיפוש
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mb-4">
            {searchQuery.trim()
              ? `לא נמצאו חתונות התואמות לחיפוש "${searchQuery}". ניתן לבדוק האם התאריך פנוי בלוח השנה העברי.`
              : 'נסו לשנות את מילות החיפוש או לאפס את הסינונים.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {searchQuery.trim() && (
              <button
                onClick={() => setActiveTab('calendar')}
                className="px-4 py-2 text-xs rounded-lg bg-amber-800 hover:bg-amber-900 text-white font-medium transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>בדוק ימים פנויים בלוח השנה</span>
              </button>
            )}
            <button
              onClick={() => {
                updateSearchQuery('');
                updateGroupFilter('ALL');
                updateTimeFilter('all');
              }}
              className="px-4 py-2 text-xs rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-medium transition-colors cursor-pointer"
            >
              איפוס סינונים
            </button>
            <button
              onClick={() => setActiveTab('add')}
              className="px-4 py-2 text-xs rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-medium transition-colors cursor-pointer"
            >
              הוספת חתונה ראשונה
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredWeddings.map((wedding) => (
            <WeddingCard key={wedding.id} wedding={wedding} />
          ))}
        </div>
      ) : (
        /* Compact Table View */
        <div className="bg-white dark:bg-[#141210] rounded-xl border border-stone-200 dark:border-stone-800 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-stone-100/80 dark:bg-stone-900 text-stone-700 dark:text-stone-300 font-semibold border-b border-stone-200 dark:border-stone-800">
                <tr>
                  <th className="py-3 px-4">החתן והכלה</th>
                  <th className="py-3 px-4">קבוצות</th>
                  <th className="py-3 px-4">תאריך</th>
                  <th className="py-3 px-4">שעות</th>
                  <th className="py-3 px-4">אולם ועיר</th>
                  <th className="py-3 px-4">טלפון החתן</th>
                  <th className="py-3 px-4">בעלי המנגנים</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {filteredWeddings.map((w) => (
                  <tr
                    key={w.id}
                    className="hover:bg-amber-50/40 dark:hover:bg-amber-950/30 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5 font-serif">
                        <div className="flex flex-col items-start leading-tight">
                          <span className="font-bold text-stone-900 dark:text-stone-100 text-sm whitespace-nowrap">
                            {w.groomName}
                          </span>
                          <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-400">
                            ני״ו
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 border border-amber-200/80 dark:border-amber-800/60 px-1.5 py-0.5 rounded-full shrink-0">
                          ✨ עב״ג ✨
                        </span>
                        <div className="flex flex-col items-start leading-tight">
                          <span className="font-bold text-stone-900 dark:text-stone-100 text-sm whitespace-nowrap">
                            {w.brideName}
                          </span>
                          <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-400">
                            תחי׳
                          </span>
                        </div>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {w.groomCity} • {w.brideCity}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-amber-900 dark:text-amber-300">
                      <WeddingGroupBadges
                        groupIds={w.groupIds}
                        groupNames={w.groupNames}
                        groups={weddingGroups}
                        className="justify-start"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-stone-800 dark:text-stone-200">{w.dateHebrew}</div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">{w.dayOfWeekHebrew}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                        <span>{w.hallName}</span>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">{w.city}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {w.groomPhone ? (
                        <span className="font-mono text-stone-900 dark:text-stone-100 font-semibold" dir="ltr">
                          {w.groomPhone}
                        </span>
                      ) : (
                        <span className="text-stone-400 dark:text-stone-600">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-[180px] truncate text-stone-700 dark:text-stone-300">
                      {w.musicians || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
