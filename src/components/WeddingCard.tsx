import React from 'react';
import { DEFAULT_GROOM_YESHIVA, Wedding } from '../types/wedding';
import { useWeddings } from '../context/WeddingsContext';
import {
  formatGregorianDateHe,
  createGoogleCalendarUrl,
  getWeddingTimingStatus,
  formatFatherDisplay,
  formatBrideTitle,
  formatWeddingLocation,
} from '../utils/hebrewDate';
import {
  getWeddingDestination,
  getWeddingNavigationDestination,
  hasWeddingHallInfo,
  openGoogleTransitDirections,
  openMoovitTransitDirections,
  openWazeDirections,
} from '../utils/navigation';
import { downloadWeddingCardPlacard } from '../utils/cardDownloader';
import { getWeddingCardFrame } from '../utils/weddingGroupFrame';
import { WeddingDecorativeLabels } from './WeddingDecorativeLabels';
import { WeddingGroupBadges } from './WeddingGroupBadges';
import {
  Calendar,
  MapPin,
  Download,
  Sparkles,
  Phone,
  Music,
} from 'lucide-react';

interface WeddingCardProps {
  wedding: Wedding;
  isCompact?: boolean;
  isExpanded?: boolean;
}

export const WeddingCard: React.FC<WeddingCardProps> = ({ wedding, isCompact = false, isExpanded = false }) => {
  const {
    setDownloadCardWedding,
    setSelectedWedding,
    weddings,
    weddingGroups,
    weddingLabels,
  } = useWeddings();
  const timing = getWeddingTimingStatus(wedding.dateGregorian);
  const hasHallInfo = hasWeddingHallInfo(wedding);

  const sameDayWeddingsCount = weddings.filter(
    (w) => w.dateGregorian === wedding.dateGregorian
  ).length;
  const weddingFrame = getWeddingCardFrame(
    wedding.groupIds,
    weddingGroups,
    wedding.groupNames,
    wedding.weddingLabelIds,
    weddingLabels
  );

  return (
    <div
      className={`group relative rounded-xl transition-all duration-200 bg-white dark:bg-[#141210] border-stone-200/90 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-500/50 hover:shadow-md flex flex-col justify-between overflow-hidden ${
        timing.isToday
          ? 'bg-amber-50/20 dark:bg-amber-950/20'
          : timing.isPast
          ? 'opacity-85 bg-stone-50/60 dark:bg-[#110f0e]/80'
          : ''
      } ${weddingFrame ? 'border-solid' : ''}`}
      style={weddingFrame ? {
        borderColor: weddingFrame.borderColor,
        borderStyle: 'solid',
        borderWidth: `${weddingFrame.borderWidth}px`,
        boxSizing: 'border-box',
      } : undefined}
    >
      {/* Top Accent Strip */}
      <div
        className={`h-1.5 w-full ${
          timing.isToday
            ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600'
            : timing.isPast
            ? 'bg-stone-300 dark:bg-stone-700'
            : 'bg-gradient-to-r from-amber-700 to-amber-900'
        }`}
      />

      {!isExpanded && (
        <button
          type="button"
          onClick={() => setSelectedWedding(wedding)}
          aria-label={`פתיחת כרטיס החתונה של ${wedding.groomName} ו${wedding.brideName}`}
          title="פתיחת הכרטיס בגודל מלא"
          className="absolute inset-0 z-10 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
        />
      )}

      <div className={`p-5 flex-1 flex flex-col ${isExpanded ? 'justify-start' : 'justify-between'} ${isExpanded ? 'relative' : 'pointer-events-none relative z-20'}`}>
        {/* Card Header: Timing & Shiur */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold flex-wrap">
              {timing.isToday ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-stone-950 font-bold">
                  <Sparkles className="w-3 h-3" />
                  היום!
                </span>
              ) : timing.isPast ? (
                <span className="px-2 py-0.5 rounded-md bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-400 text-xs">
                  התקיימה בברכה
                </span>
              ) : timing.diffDays <= 7 ? (
                <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 text-xs font-medium border border-amber-200 dark:border-amber-800/60">
                  עוד {timing.diffDays} ימים
                </span>
              ) : (
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  בעוד {timing.diffDays} ימים
                </span>
              )}

              {sameDayWeddingsCount >= 2 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-700 text-white font-bold text-[11px] shadow-xs">
                  <Sparkles className="w-3 h-3 text-amber-200" />
                  שתי חתונות באותו יום
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <WeddingGroupBadges
                groupIds={wedding.groupIds}
                groupNames={wedding.groupNames}
                groups={weddingGroups}
              />
              <WeddingDecorativeLabels
                labelIds={wedding.weddingLabelIds}
                labels={weddingLabels}
                groupIds={wedding.groupIds}
                groupNames={wedding.groupNames}
                groups={weddingGroups}
              />
            </div>
          </div>

          {/* Groom & Bride Names - On the same line from two sides */}
          <div className="mb-3.5 pb-3 border-b border-stone-100 dark:border-stone-800/80">
            {/* Same Line for Groom & Bride Names */}
            <div className="flex items-center justify-between gap-2 mb-2.5">
              {/* Groom Name (Right) */}
              <div className="text-right flex-1 min-w-0">
                <div className="text-[10px] font-semibold font-serif truncate text-amber-800 dark:text-amber-400">
                  {wedding.groomTitle || 'החתן המופלג'}
                </div>
                <div className="leading-tight">
                  <h3
                    className={`text-base sm:text-lg font-bold font-serif text-stone-900 dark:text-stone-100 ${
                      isExpanded ? 'whitespace-normal break-words' : 'truncate'
                    }`}
                    title={wedding.groomName}
                  >
                    {wedding.groomName}
                  </h3>
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-400 font-serif">
                    ני״ו
                  </div>
                </div>
              </div>

              {/* Symmetric עב״ג badge with שמחת נישואי above (Center) */}
              <div className="shrink-0 flex flex-col items-center">
                <div className="text-[10px] text-amber-800 dark:text-amber-400 font-bold font-serif whitespace-nowrap mb-0.5">
                  שמחת נישואי
                </div>
                <div className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/70 border border-amber-200/70 dark:border-amber-800/60 text-[11px] font-serif font-bold text-amber-900 dark:text-amber-200 shadow-2xs whitespace-nowrap">
                  ✨ עב״ג ✨
                </div>
              </div>

              {/* Bride Name (Left) */}
              <div className="text-left flex-1 min-w-0">
                <div className="text-[10px] font-semibold font-serif truncate text-amber-800 dark:text-amber-400">
                  {formatBrideTitle(wedding.brideTitle)}
                </div>
                <div className="leading-tight">
                  <div
                    className={`text-base sm:text-lg font-bold font-serif text-stone-900 dark:text-stone-100 ${
                      isExpanded ? 'whitespace-normal break-words' : 'truncate'
                    }`}
                    title={wedding.brideName}
                  >
                    {wedding.brideName}
                  </div>
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-400 font-serif">
                    תחי׳
                  </div>
                </div>
              </div>
            </div>

            {/* Structured 2-column info for Parents, Seminar & City */}
            <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-stone-100 dark:border-stone-800/80">
              {/* Groom info (Right) */}
              <div className="text-right space-y-0.5">
                {wedding.groomParents && (
                  <div className="text-[11px] text-stone-700 dark:text-stone-300 font-medium font-serif leading-snug">
                    {formatFatherDisplay(wedding.groomParents, 'בן', wedding.groomParentsTitle, wedding.groomParentsHonorific)}
                  </div>
                )}
                <div className="text-[10px] text-amber-900 dark:text-amber-300 font-serif font-medium leading-snug">
                  {wedding.groomYeshiva || DEFAULT_GROOM_YESHIVA}
                </div>
                {wedding.groomCity && (
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">
                    {wedding.groomCity}
                  </div>
                )}
              </div>

              {/* Bride info (Left) */}
              <div className="text-left space-y-0.5">
                {wedding.brideParents && (
                  <div className="text-[11px] text-stone-700 dark:text-stone-300 font-medium font-serif leading-snug">
                    {formatFatherDisplay(wedding.brideParents, 'בת', wedding.brideParentsTitle, wedding.brideParentsHonorific)}
                  </div>
                )}
                {wedding.brideSeminar && (
                  <div className="text-[10px] text-amber-900 dark:text-amber-300 font-medium font-serif leading-snug">
                    {wedding.brideSeminar}
                  </div>
                )}
                {wedding.brideCity && (
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">
                    {wedding.brideCity}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Key Details (Date, Hall, Phone, Musicians) */}
          <div className={`space-y-1.5 text-xs text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-[#1a1714] rounded-lg p-3 border border-stone-100 dark:border-stone-800 ${isExpanded ? 'mb-2' : 'mb-4'}`}>
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
              <span className="font-semibold text-stone-900 dark:text-stone-100 font-serif">
                {wedding.dayOfWeekHebrew}, {wedding.dateHebrew}
              </span>
              <span className="text-stone-400 dark:text-stone-600">•</span>
              <span className="text-stone-500 dark:text-stone-400 text-[11px]">
                {formatGregorianDateHe(wedding.dateGregorian)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
              <span className="truncate">
                <strong>{formatWeddingLocation(wedding)}</strong>
              </span>
            </div>

            {/* Groom Phone */}
            {wedding.groomPhone && (
              <div className="flex items-center gap-2 text-stone-800 dark:text-stone-200 pt-0.5">
                <Phone className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>טלפון החתן: </span>
                <span className="font-mono font-semibold text-stone-900 dark:text-stone-100" dir="ltr">
                  {wedding.groomPhone}
                </span>
              </div>
            )}

            {/* Musicians */}
            {wedding.musicians && (
              <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200 font-medium pt-0.5">
                <Music className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  בעלי המנגנים: <strong>{wedding.musicians}</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className={`pt-2 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-center gap-2 ${isExpanded ? '' : 'pointer-events-none relative z-20'}`}>
          {/* Quick Actions (Google Maps, Moovit, Waze, Print) */}
          <div className="flex items-center justify-center gap-1">
            {hasHallInfo && <>
            <button
              type="button"
              onClick={() => openGoogleTransitDirections(getWeddingDestination(wedding))}
              title="הצג בגוגל מפות"
              aria-label="הצג בגוגל מפות"
              className="pointer-events-auto p-1.5 rounded-md bg-red-50 dark:bg-red-950/40 text-stone-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors cursor-pointer"
            >
              <img src="/assets/navigation/google-maps.png" alt="" aria-hidden="true" className="h-5 w-5 rounded object-cover" />
            </button>

            <button
              type="button"
              onClick={() => openMoovitTransitDirections(getWeddingNavigationDestination(wedding))}
              title="פתח מסלול בתחבורה ציבורית ב-Moovit"
              aria-label="ניווט ב-Moovit"
              className="pointer-events-auto p-1.5 rounded-md bg-orange-50 dark:bg-orange-950/40 text-stone-500 dark:text-stone-400 hover:text-orange-700 dark:hover:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors cursor-pointer"
            >
              <img src="/assets/navigation/moovit.png" alt="" aria-hidden="true" className="h-5 w-5 rounded object-cover" />
            </button>

            <button
              type="button"
              onClick={() => openWazeDirections(getWeddingNavigationDestination(wedding))}
              title="פתח ב-Waze"
              aria-label="נווט ב-Waze"
              className="pointer-events-auto p-1.5 rounded-md bg-sky-50 dark:bg-sky-950/40 text-stone-500 dark:text-stone-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors cursor-pointer"
            >
              <img src="/assets/navigation/waze.png" alt="" aria-hidden="true" className="h-5 w-5 rounded object-cover" />
            </button>
              </>}

            <a
              href={createGoogleCalendarUrl(wedding)}
              target="_blank"
              rel="noopener noreferrer"
              title="הוסף ליומן Google"
              aria-label="הוסף ליומן Google"
              className="pointer-events-auto p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-stone-500 dark:text-stone-400 hover:text-sky-700 dark:hover:text-sky-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
            >
              <img src="/assets/navigation/google-calendar.png" alt="" aria-hidden="true" className="h-5 w-5 rounded object-cover" />
            </a>

            <button
              onClick={() => setDownloadCardWedding(wedding)}
              title="הורדת כרטיסיה ללוח (PDF או תמונה)"
              aria-label="הורדת כרטיסיה ללוח"
              className="pointer-events-auto p-1.5 rounded-md text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 hover:bg-amber-100/80 dark:hover:bg-amber-950/80 transition-colors cursor-pointer"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
