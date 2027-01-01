import React, { useState, useRef, useEffect } from 'react';
import { useWeddings } from '../context/WeddingsContext';
import { DEFAULT_GROOM_YESHIVA } from '../types/wedding';
import {
  X,
  FileText,
  Image as ImageIcon,
  CheckCircle,
  Loader2,
  Download,
  Sparkles,
  Calendar,
  MapPin,
  Phone,
  Music,
} from 'lucide-react';
import {
  formatGregorianDateHe,
  formatFatherDisplay,
  formatBrideTitle,
  formatWeddingLocation,
} from '../utils/hebrewDate';
import {
  downloadWeddingCardPlacardAsImage,
  downloadWeddingCardPlacardAsPDF,
} from '../utils/cardDownloader';
import { CelebrationGoblets } from './CelebrationGoblets';
import { WeddingDecorativeLabels } from './WeddingDecorativeLabels';
import { WeddingGroupBadges } from './WeddingGroupBadges';
import { getWeddingCardFrame } from '../utils/weddingGroupFrame';

export const DownloadCardModal: React.FC = () => {
  const {
    downloadCardWedding,
    setDownloadCardWedding,
    weddingGroups,
    weddingLabels,
  } = useWeddings();
  const weddingFrame = downloadCardWedding
    ? getWeddingCardFrame(
        downloadCardWedding.groupIds,
        weddingGroups,
        downloadCardWedding.groupNames,
        downloadCardWedding.weddingLabelIds,
        weddingLabels
      )
    : null;
  const [isGenerating, setIsGenerating] = useState<'pdf' | 'image' | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDownloadCardWedding(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setDownloadCardWedding]);

  if (!downloadCardWedding) return null;

  const wedding = downloadCardWedding;
  const groomFather = wedding.groomParents
    ? formatFatherDisplay(wedding.groomParents, 'בן', wedding.groomParentsTitle, wedding.groomParentsHonorific)
    : '';
  const brideFather = wedding.brideParents
    ? formatFatherDisplay(wedding.brideParents, 'בת', wedding.brideParentsTitle, wedding.brideParentsHonorific)
    : '';
  const brideTitle = formatBrideTitle(wedding.brideTitle);

  const handleDownloadImage = async () => {
    if (isGenerating) return;
    setIsGenerating('image');
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await downloadWeddingCardPlacardAsImage(wedding, cardRef.current, weddingLabels, weddingGroups);
      setSuccessMsg('קובץ התמונה (PNG) הורד בהצלחה למחשב/מכשיר שלך!');
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Error generating image:', err);
      setErrorMsg('אירעה שגיאה ביצירת קובץ התמונה, אנא נסה שוב.');
    } finally {
      setIsGenerating(null);
    }
  };

  const handleDownloadPDF = async () => {
    if (isGenerating) return;
    setIsGenerating('pdf');
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await downloadWeddingCardPlacardAsPDF(wedding, cardRef.current, weddingLabels, weddingGroups);
      setSuccessMsg('קובץ ה-PDF הורד בהצלחה מוכן להדפסה באיכות גבוהה!');
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Error generating PDF:', err);
      setErrorMsg('אירעה שגיאה ביצירת קובץ ה-PDF, אנא נסה שוב.');
    } finally {
      setIsGenerating(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      dir="rtl"
      onClick={() => setDownloadCardWedding(null)}
    >
      <div
        className="bg-stone-900 border border-amber-500/40 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 border-b border-amber-500/30 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold font-serif text-white">
                הורדת כרטיסיית מודעת השמחה ללוח
              </h3>
              <p className="text-xs text-amber-200/80 font-serif">
                שמחת נישואי {wedding.groomName} ני״ו עב״ג {wedding.brideName} תחי׳
              </p>
            </div>
          </div>

          <button
            onClick={() => setDownloadCardWedding(null)}
            className="p-2 rounded-xl text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="סגירה"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Actions Bar (PDF or Image) */}
        <div className="p-4 sm:p-6 bg-stone-900/90 border-b border-stone-800 space-y-3">
          <div className="text-center">
            <span className="text-xs sm:text-sm text-stone-300 font-medium">
              בחר את הפורמט הרצוי להורדה:
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
            {/* Option 1: PDF */}
            <button
              onClick={handleDownloadPDF}
              disabled={isGenerating !== null}
              className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-800 via-amber-700 to-amber-800 hover:from-amber-700 hover:to-amber-600 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border border-amber-500/40"
            >
              {isGenerating === 'pdf' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-200" />
                  <span>מייצר קובץ PDF...</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 text-amber-200" />
                  <span>הורדה כמסמך PDF (להדפסה)</span>
                </>
              )}
            </button>

            {/* Option 2: Image */}
            <button
              onClick={handleDownloadImage}
              disabled={isGenerating !== null}
              className="p-3.5 rounded-2xl bg-gradient-to-r from-stone-800 via-stone-750 to-stone-800 hover:from-stone-700 hover:to-stone-600 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border border-stone-700"
            >
              {isGenerating === 'image' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-200" />
                  <span>מייצר קובץ תמונה...</span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4 text-emerald-400" />
                  <span>הורדה כתמונה PNG (לשיתוף)</span>
                </>
              )}
            </button>
          </div>

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-semibold text-center flex items-center justify-center gap-2 animate-fadeIn">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-semibold text-center flex items-center justify-center gap-2 animate-fadeIn">
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Scrollable Preview Area */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-stone-950/70 flex items-center justify-center">
          <div className="w-full max-w-3xl">
            <div className="text-[11px] text-stone-400 mb-2 text-center font-serif">
              תצוגה מקדימה של הכרטיסיה ללוח (בדיוק כמו מודעת ההדפסה):
            </div>

            {/* Announcement card preview */}
            <div
              ref={cardRef}
              id="printable-placard-preview"
              className="printable-placard relative overflow-hidden rounded-2xl bg-gradient-to-br from-stone-900 via-amber-950 to-stone-900 text-amber-50 shadow-2xl border border-amber-500/30"
              dir="rtl"
              style={{
                overflowWrap: 'anywhere',
                ...(weddingFrame ? {
                  borderColor: weddingFrame.borderColor,
                  borderStyle: 'solid',
                  borderWidth: `${weddingFrame.borderWidth}px`,
                  boxSizing: 'border-box',
                } : {}),
              }}
            >
              {/* Decorative Arch Gradient & Top Gold Line */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent pointer-events-none" />
              <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600" />

              {/* Corner Filigrees */}
              <div className="absolute top-3 right-4 text-amber-500/20 text-3xl sm:text-4xl font-serif select-none pointer-events-none">
                ❦
              </div>
              <div className="absolute top-3 left-4 text-amber-500/20 text-3xl sm:text-4xl font-serif select-none pointer-events-none">
                ❧
              </div>

              <div className="relative p-6 sm:p-8 lg:p-10">
                {/* Top Badging & Status */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-4 mb-6">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="text-amber-400 font-semibold text-xs tracking-wider uppercase flex items-center gap-1.5 flex-wrap">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ישיבת רנה של תורה - כרמיאל • מודעת שמחה</span>
                    </span>
                  </div>

                  <div className="text-xs text-amber-200/70 font-medium">
                    תאריך החתונה: {wedding.dayOfWeekHebrew}, {wedding.dateHebrew} ({formatGregorianDateHe(wedding.dateGregorian)})
                  </div>
                </div>

                {/* Traditional Yeshiva Header - Side-by-Side Groom & Bride */}
                <div className="my-6">
                  <div className="text-center text-amber-400 font-serif text-xs sm:text-sm tracking-widest mb-1.5">
                    — קול ששון וקול שמחה • קול חתן וקול כלה —
                  </div>
                  <div className="text-center text-xl sm:text-3xl font-serif text-amber-300 font-extrabold tracking-wide mb-4">
                    שמחת נישואי
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-6 py-2">
                    {/* Groom Section (Right) */}
                    <div className="min-w-0 text-right space-y-1">
                      <div className="text-xs sm:text-base font-serif text-amber-300 font-bold tracking-wide">
                        {wedding.groomTitle || 'החתן המופלג'}
                      </div>
                      <h2 className="text-xl sm:text-4xl font-extrabold text-white font-serif tracking-normal leading-tight">
                        <div>{wedding.groomName}</div>
                        <div className="text-xs sm:text-base font-semibold text-amber-300 font-serif pt-0.5">ני״ו</div>
                      </h2>
                      {groomFather && (
                        <div className="text-xs sm:text-base text-amber-100 font-serif pt-1 font-semibold leading-snug">
                          {groomFather}
                        </div>
                      )}
                      <div className="text-[11px] sm:text-xs text-amber-200/90 font-medium font-serif leading-snug">
                        {wedding.groomYeshiva || DEFAULT_GROOM_YESHIVA}
                      </div>
                    </div>

                    {/* Center עב״ג Badge */}
                    <div className="min-w-0 flex flex-col items-center justify-start pt-5 sm:pt-8 px-1">
                      <CelebrationGoblets className="w-20 h-14 mb-1" />
                      <span className="px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-amber-950/80 border border-amber-400/40 text-amber-300 font-serif text-xs sm:text-sm font-bold shadow-md whitespace-nowrap">
                        ✨ עב״ג ✨
                      </span>
                    </div>

                    {/* Bride Section (Left) */}
                    <div className="min-w-0 text-left space-y-1">
                      <div className="text-xs sm:text-base font-serif text-amber-300 font-bold tracking-wide">
                        {brideTitle}
                      </div>
                      <h3 className="text-xl sm:text-4xl font-extrabold text-white font-serif tracking-normal leading-tight">
                        <div>{wedding.brideName}</div>
                        <div className="text-xs sm:text-base font-semibold text-amber-300 font-serif pt-0.5">תחי׳</div>
                      </h3>
                      {brideFather && (
                        <div className="text-xs sm:text-base text-amber-100 font-serif pt-1 font-semibold leading-snug">
                          {brideFather}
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
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] items-center gap-2 pt-1.5 mt-1 text-xs sm:text-sm">
                    {/* Groom City */}
                    <div className="min-w-0 text-right text-stone-300 break-words">
                      {wedding.groomCity || '—'}
                    </div>

                    {/* Groom Shiur (Center between both cities) */}
                    <div className="flex min-w-0 flex-wrap items-center justify-center gap-1.5 text-center">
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
                    <div className="min-w-0 text-left text-stone-300 break-words">
                      {wedding.brideCity || '—'}
                    </div>
                  </div>
                </div>

                {/* Wedding Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-6 text-sm max-w-3xl mx-auto">
                  {/* Date */}
                  <div className="min-w-0 bg-white/5 rounded-xl p-4 border border-amber-500/20 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-center">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 text-amber-300">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-amber-300/80 font-medium">מועד השמחה</div>
                      <div className="text-base font-bold text-white font-serif">
                        {wedding.dayOfWeekHebrew}, {wedding.dateHebrew}
                      </div>
                      <div className="text-xs text-stone-300">
                        {formatGregorianDateHe(wedding.dateGregorian)}
                      </div>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="min-w-0 bg-white/5 rounded-xl p-4 border border-amber-500/20 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-center">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 text-amber-300">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-amber-300/80 font-medium">מקום השמחה</div>
                      <div className="text-base font-bold text-white font-serif">
                        {formatWeddingLocation(wedding)}
                      </div>
                      <div className="text-xs text-stone-300">
                        {wedding.address}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Extra Information: Phone Number of the Groom & Musicians */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 text-sm">
                  {/* Groom Phone Number */}
                  <div className="bg-amber-950/40 rounded-xl p-3.5 border border-amber-500/30 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs text-amber-300/80 block font-medium">מספר טלפון החתן:</span>
                      <span className="text-base font-bold text-white font-mono tracking-wide" dir="ltr">
                        {wedding.groomPhone || 'לא עודכן'}
                      </span>
                    </div>
                  </div>

                  {/* Musicians */}
                  <div className="bg-amber-950/40 rounded-xl p-3.5 border border-amber-500/30 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                      <Music className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs text-amber-300/80 block font-medium">בעלי המנגנים:</span>
                      <span className="text-sm font-semibold text-amber-100">
                        {wedding.musicians || 'לא עודכן'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Blessing */}
                <div className="border-t border-amber-500/30 pt-6 mt-6 text-center font-serif">
                  <div className="text-sm sm:text-base text-amber-200/90 font-medium">
                    יה״ר שיזכו לבנות בית נאמן בישראל
                  </div>
                  <div className="text-3xl sm:text-5xl font-black text-amber-300 tracking-wider mt-2">
                    מזל טוב!
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
