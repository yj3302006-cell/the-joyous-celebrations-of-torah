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
import { WeddingDecorativeLabels } from './WeddingDecorativeLabels';
import { WeddingGroupBadges } from './WeddingGroupBadges';
import { getWeddingCardFrame } from '../utils/weddingGroupFrame';
import {
  MapPin,
  Calendar,
  Download,
  Phone,
  Music,
  Sparkles,
} from 'lucide-react';

interface HomeSpotlightProps {
  wedding: Wedding;
  sameDayCount?: number;
  sameDayIndex?: number;
}

export const HomeSpotlight: React.FC<HomeSpotlightProps> = ({ wedding }) => {
  const {
    setDownloadCardWedding,
    weddingGroups,
    weddingLabels,
  } = useWeddings();
  const hasHallInfo = hasWeddingHallInfo(wedding);
  const isWeddingToday = getWeddingTimingStatus(wedding.dateGregorian).isToday;
  const weddingFrame = getWeddingCardFrame(
    wedding.groupIds,
    weddingGroups,
    wedding.groupNames,
    wedding.weddingLabelIds,
    weddingLabels
  );
  return (
    <div
      className="relative mx-auto w-fit max-w-full lg:min-w-[52rem] overflow-hidden rounded-2xl bg-gradient-to-br from-stone-900 via-amber-950 to-stone-900 border-amber-500/30 text-amber-50 shadow-xl border"
      style={weddingFrame ? {
        borderColor: weddingFrame.borderColor,
        borderStyle: 'solid',
        borderWidth: `${weddingFrame.borderWidth}px`,
        boxSizing: 'border-box',
      } : undefined}
    >
      {/* Decorative Traditional Jewish Arch Patterns */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent pointer-events-none" />
      <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600" />

      <div className="relative p-4 sm:p-5 lg:p-6">
        {/* Top Badging & Status */}
        <div className="flex flex-col items-center text-center gap-1.5 border-b border-amber-500/20 pb-3 mb-5">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <span className="text-amber-300 font-bold text-2xl sm:text-3xl tracking-wide font-serif flex items-center justify-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>החתונה הקרובה</span>
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {isWeddingToday && (
                <span className="rounded-lg bg-amber-800/60 px-2 py-0.5 text-xl font-black text-amber-100 sm:text-2xl">
                  היום!
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Traditional Yeshiva Header - Side-by-Side Groom & Bride */}
        <div className="mx-auto my-4 w-full max-w-full">
          <div className="text-center text-amber-400 font-serif text-xs sm:text-sm tracking-widest mb-1.5">
            — קול ששון וקול שמחה • קול חתן וקול כלה —
          </div>
          <div className="text-center text-xl sm:text-3xl font-serif text-amber-300 font-extrabold tracking-wide mb-4">
            שמחת נישואי
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-6 py-1">
            {/* Groom Section (Right) */}
            <div className="text-right space-y-0.5">
              <div className="text-xs sm:text-base font-serif text-amber-300 font-bold tracking-wide leading-tight">
                {wedding.groomTitle || 'החתן המופלג'}
              </div>
              <h2 className="text-xl sm:text-4xl font-extrabold text-white font-serif tracking-normal leading-tight">
                <div>{wedding.groomName}</div>
                <div className="text-xs sm:text-base font-semibold text-amber-300 font-serif leading-none">ני״ו</div>
              </h2>
              {wedding.groomParents && (
                <div className="text-xs sm:text-base text-amber-100 font-serif pt-0.5 font-semibold leading-tight">
                  {formatFatherDisplay(wedding.groomParents, 'בן', wedding.groomParentsTitle, wedding.groomParentsHonorific)}
                </div>
              )}
              <div className="text-[11px] sm:text-xs text-amber-200/90 font-medium font-serif leading-snug">
                {wedding.groomYeshiva || DEFAULT_GROOM_YESHIVA}
              </div>
            </div>

            {/* Center עב״ג Badge */}
            <div className="flex flex-col items-center justify-start pt-5 sm:pt-8 px-1">
              <span className="px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-amber-950/80 border border-amber-400/40 text-amber-300 font-serif text-xs sm:text-sm font-bold shadow-md whitespace-nowrap">
                ✨ עב״ג ✨
              </span>
            </div>

            {/* Bride Section (Left) */}
            <div className="text-left space-y-0.5">
              <div className="text-xs sm:text-base font-serif text-amber-300 font-bold tracking-wide leading-tight">
                {formatBrideTitle(wedding.brideTitle)}
              </div>
              <h3 className="text-xl sm:text-4xl font-extrabold text-white font-serif tracking-normal leading-tight">
                <div>{wedding.brideName}</div>
                <div className="text-xs sm:text-base font-semibold text-amber-300 font-serif leading-none">תחי׳</div>
              </h3>
              {wedding.brideParents && (
                <div className="text-xs sm:text-base text-amber-100 font-serif pt-0.5 font-semibold leading-tight">
                  {formatFatherDisplay(wedding.brideParents, 'בת', wedding.brideParentsTitle, wedding.brideParentsHonorific)}
                </div>
              )}
              {wedding.brideSeminar && (
                <div className="text-[11px] sm:text-xs text-amber-200/90 font-medium font-serif leading-snug">
                  {wedding.brideSeminar}
                </div>
              )}
            </div>
          </div>

          {/* Row with Groom City (Right), Shiur (Center), Bride City (Left) */}
          <div className="grid grid-cols-3 items-center pt-1 mt-0.5 text-xs sm:text-sm">
            {/* Groom City */}
            <div className="text-right text-stone-300 truncate">
              {wedding.groomCity || '—'}
            </div>

            {/* Groom Shiur (Center between both cities) */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-center">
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

            {/* Bride City */}
            <div className="text-left text-stone-300 truncate">
              {wedding.brideCity || '—'}
            </div>
          </div>
        </div>

        {/* Wedding Details Grid */}
        <div className="w-fit max-w-full mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3 my-4 text-sm">
          {/* Date */}
          <div className="w-full min-w-0 bg-amber-950/40 rounded-xl p-3.5 border border-amber-500/30 flex items-center justify-center text-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 text-amber-300">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0 max-w-full">
              <div className="text-xs text-amber-300/80 font-medium">מועד השמחה</div>
              <div className="text-base font-bold text-white font-serif">
                {wedding.dayOfWeekHebrew}, {wedding.dateHebrew}
              </div>
              <div className="text-xs text-stone-300">
                {formatGregorianDateHe(wedding.dateGregorian)}
              </div>
            </div>
          </div>

          {/* Wedding location */}
          <div className="w-full min-w-0 bg-amber-950/40 rounded-xl p-3.5 border border-amber-500/30 flex items-center justify-center text-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 text-amber-300">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0 max-w-full">
              <div className="text-xs text-amber-300/80 font-medium">מקום השמחה</div>
              <div className="text-base font-bold text-white font-serif">
                {formatWeddingLocation(wedding)}
              </div>
              <div className="text-xs text-stone-300 break-words">
                {wedding.address}
              </div>
            </div>
          </div>
          {/* Extra Information: Phone Number of the Groom & Musicians (No "חייג עכשיו" link) */}
          {/* Groom Phone Number (Displayed as text without call button) */}
          <div className="w-full min-w-0 bg-amber-950/40 rounded-xl p-3.5 border border-amber-500/30 flex items-center justify-center text-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0 max-w-full">
              <span className="text-xs text-amber-300/80 block font-medium">מספר טלפון החתן:</span>
              <span className="text-base font-bold text-white font-mono tracking-wide" dir="ltr">
                {wedding.groomPhone || 'לא עודכן'}
              </span>
            </div>
          </div>

          {/* Musicians */}
          <div className="w-full min-w-0 bg-amber-950/40 rounded-xl p-3.5 border border-amber-500/30 flex items-center justify-center text-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
              <Music className="w-4 h-4" />
            </div>
            <div className="min-w-0 max-w-full">
              <span className="text-xs text-amber-300/80 block font-medium">בעלי המנגנים:</span>
              <span className="text-sm font-semibold text-amber-100">
                {wedding.musicians || 'לא עודכן'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons Toolbar (No WhatsApp, includes Google Maps, Moovit & Waze) */}
        <div className="flex flex-nowrap items-center justify-center gap-1 sm:gap-2 pt-2 border-t border-amber-500/20">
          {/* Google Maps Button */}
          {hasHallInfo && <button
              type="button"
              aria-label="הצג בגוגל מפות"
              onClick={() => openGoogleTransitDirections(getWeddingDestination(wedding))}
              className="group inline-flex shrink-0 items-center gap-0 px-1.5 py-1.5 text-xs font-medium text-red-200 transition-all duration-200 cursor-pointer rounded-lg border border-red-500/30 bg-red-950/40 hover:bg-red-900/50 hover:gap-1 hover:px-2.5 focus-visible:gap-1 focus-visible:px-2.5"
              title="הצג בגוגל מפות"
            >
              <img src="/assets/navigation/google-maps.png" alt="" aria-hidden="true" className="h-6 w-6 shrink-0 rounded-md object-cover" />
              <span className="inline-block max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:max-w-[8rem] group-hover:opacity-100 group-focus-visible:max-w-[8rem] group-focus-visible:opacity-100">הצג בגוגל מפות</span>
          </button>}

          {hasHallInfo && <button
              type="button"
              aria-label="ניווט ב-Moovit"
              onClick={() => openMoovitTransitDirections(getWeddingNavigationDestination(wedding))}
              className="group inline-flex shrink-0 items-center gap-0 px-1.5 py-1.5 text-xs font-medium text-orange-100 transition-all duration-200 cursor-pointer rounded-lg border border-orange-400/40 bg-orange-500/20 hover:bg-orange-500/30 hover:gap-1 hover:px-2.5 focus-visible:gap-1 focus-visible:px-2.5"
              title="פתח מסלול בתחבורה ציבורית ב-Moovit"
            >
              <img src="/assets/navigation/moovit.png" alt="" aria-hidden="true" className="h-6 w-6 shrink-0 rounded-md object-cover" />
              <span className="inline-block max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:max-w-[7rem] group-hover:opacity-100 group-focus-visible:max-w-[7rem] group-focus-visible:opacity-100">ניווט ב-Moovit</span>
          </button>}

          {/* Waze Link */}
          {hasHallInfo && <button
              type="button"
              aria-label="נווט ב-Waze"
              onClick={() => openWazeDirections(getWeddingNavigationDestination(wedding))}
              className="group inline-flex shrink-0 items-center gap-0 px-1.5 py-1.5 text-xs font-medium text-blue-200 transition-all duration-200 cursor-pointer rounded-lg border border-blue-500/30 bg-sky-400/20 hover:bg-sky-400/30 hover:gap-1 hover:px-2.5 focus-visible:gap-1 focus-visible:px-2.5"
              title="נווט ב-Waze"
            >
              <img src="/assets/navigation/waze.png" alt="" aria-hidden="true" className="h-6 w-6 shrink-0 rounded-md object-cover" />
              <span className="inline-block max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:max-w-[6rem] group-hover:opacity-100 group-focus-visible:max-w-[6rem] group-focus-visible:opacity-100">נווט ב-Waze</span>
          </button>}

          {/* Google Calendar */}
          <a
              href={createGoogleCalendarUrl(wedding)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="הוסף ליומן Google"
              title="הוסף ליומן Google"
              className="group inline-flex shrink-0 items-center gap-0 px-1.5 py-1.5 text-xs font-medium text-sky-100 transition-all duration-200 cursor-pointer rounded-lg border border-sky-300/50 bg-blue-950/40 hover:bg-blue-900/50 hover:gap-1 hover:px-2.5 focus-visible:gap-1 focus-visible:px-2.5"
            >
              <img src="/assets/navigation/google-calendar.png" alt="" aria-hidden="true" className="h-6 w-6 shrink-0 rounded-md object-cover" />
              <span className="inline-block max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:max-w-[6rem] group-hover:opacity-100 group-focus-visible:max-w-[6rem] group-focus-visible:opacity-100">הוסף ליומן</span>
          </a>

          {/* Download Announcement Card */}
          <button
              onClick={() => setDownloadCardWedding(wedding)}
              aria-label="הורדת כרטיסיה ללוח"
              className="group inline-flex shrink-0 items-center gap-0 px-1.5 py-1.5 text-xs font-medium text-amber-200 transition-all duration-200 cursor-pointer rounded-lg border border-amber-500/30 bg-amber-500/20 hover:bg-amber-500/30 hover:gap-1 hover:px-2.5 focus-visible:gap-1 focus-visible:px-2.5"
              title="הורדת כרטיסיית מודעת השמחה ללוח כ-PDF או כתמונה"
            >
              <Download className="w-5 h-5 text-amber-300" />
              <span className="inline-block max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:max-w-[10rem] group-hover:opacity-100 group-focus-visible:max-w-[10rem] group-focus-visible:opacity-100">הורדת כרטיסיה ללוח</span>
          </button>
        </div>
      </div>
    </div>
  );
};
