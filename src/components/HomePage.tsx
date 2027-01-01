import React from 'react';
import { useWeddings } from '../context/WeddingsContext';
import { HomeSpotlight } from './HomeSpotlight';
import { formatGregorianDateHe } from '../utils/hebrewDate';
import {
  Calendar,
  ScrollText,
  Sparkles,
  ArrowLeft,
  MessageSquare,
  MapPin,
  CheckCircle2,
  Download,
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const {
    getClosestWeddings,
    weddings,
    weddingsLoadStatus,
    events,
    groomResources,
    generalConfigLoadStatus,
    getUpcomingEvents,
    setActiveTab,
    setIsFeedbackModalOpen,
  } = useWeddings();
  const closestWeddings = getClosestWeddings();
  const upcomingEvents = getUpcomingEvents();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" dir="rtl">
      {/* Top Welcome Header - Centered */}
      <div className="text-center max-w-3xl mx-auto space-y-2 pb-2">
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-serif text-stone-900 dark:text-stone-100 tracking-tight">
          קול ששון וקול שמחה
        </h1>
        <p className="text-stone-600 dark:text-stone-400 text-sm sm:text-base font-serif">
          לוח שמחות מרכזי • התעדכנו בפרטי האולמות ובעלי המנגנים.
        </p>
      </div>

      {/* Top Prominent Announcement: General Events (אירועים ושמחות בישיבה כמודעה בראש האתר) */}
      {upcomingEvents.length > 0 && (
        <div className="w-full space-y-3">
          {upcomingEvents.map((evt) => (
            <div
              key={evt.id}
              className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 text-white p-5 sm:p-6 rounded-3xl border-2 border-amber-400/50 shadow-xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-400 via-amber-200 to-amber-500" />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-amber-200/90 font-serif">
                    {evt.dayOfWeekHebrew}, {evt.dateHebrew} ({formatGregorianDateHe(evt.dateGregorian)})
                  </span>
                </div>
                <div className="text-xs font-bold text-amber-300 bg-white/10 px-2.5 py-1 rounded-lg">
                  בשעה: {evt.time}
                </div>
              </div>

              <h3 className="text-lg sm:text-2xl font-bold font-serif text-amber-100 tracking-wide my-1.5">
                {evt.title}
              </h3>

              {evt.description && (
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed mt-1">
                  {evt.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-amber-200/90 pt-3 border-t border-amber-500/20 mt-3">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>מיקום: <strong>{evt.location}</strong> {evt.address && `(${evt.address})`}</span>
                </div>
                {evt.musicians && (
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>בעלי המנגנים: <strong>{evt.musicians}</strong></span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1. Item on the Closest Upcoming Wedding(s) */}
      {weddingsLoadStatus === 'loading' ? null : weddingsLoadStatus === 'error' ? (
        <div className="text-center p-10 bg-white dark:bg-[#141210] rounded-2xl border border-stone-200 dark:border-stone-800" role="status">
          <p className="text-stone-600 dark:text-stone-400">לא ניתן לטעון את החתונות כרגע. נסו לרענן את הדף.</p>
        </div>
      ) : closestWeddings.length > 0 ? (
        <section aria-label="החתונות הקרובות" className="space-y-4">
          {closestWeddings.length >= 2 && (
            <div className="bg-gradient-to-r from-amber-900 via-amber-800 to-stone-900 border-2 border-amber-400/50 p-4 sm:p-5 rounded-3xl text-center shadow-lg text-amber-100 flex flex-col sm:flex-row items-center justify-between gap-3 font-serif">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div className="text-right">
                  <div className="text-lg sm:text-xl font-bold text-amber-300">
                    שימו לב! שתי חתונות מתקיימות באותו יום:
                  </div>
                  <div className="text-xs text-amber-200/90 font-sans mt-0.5">
                    {closestWeddings[0].dayOfWeekHebrew}, {closestWeddings[0].dateHebrew} (
                    {formatGregorianDateHe(closestWeddings[0].dateGregorian)})
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3.5 py-1 rounded-full bg-amber-400 text-stone-950 font-bold text-xs shadow-xs">
                  2 חתונות באותו יום
                </span>
              </div>
            </div>
          )}

          <div className="space-y-6">
            {closestWeddings.map((w, index) => (
              <HomeSpotlight
                key={w.id}
                wedding={w}
                sameDayCount={closestWeddings.length}
                sameDayIndex={index + 1}
              />
            ))}
          </div>
        </section>
      ) : (
        <div className="text-center p-10 bg-white dark:bg-[#141210] rounded-2xl border border-stone-200 dark:border-stone-800">
          <p className="text-stone-600 dark:text-stone-400">אין חתונות בלוח כרגע.</p>
        </div>
      )}

      {/* 2. Primary Navigation & Action Cards Row */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
        {/* Card 1: תצוגת לוח שנה */}
        <a
          href="/?tab=calendar"
          onClick={(event) => {
            event.preventDefault();
            setActiveTab('calendar');
          }}
          className="group relative p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#141210] border border-stone-200 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-500/60 hover:shadow-lg transition-all text-right cursor-pointer flex flex-col justify-between overflow-hidden"
        >
          <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-amber-600 via-amber-500 to-amber-700 group-hover:from-amber-500 group-hover:to-amber-600 transition-colors" />
          <div>
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform border border-amber-200/50 dark:border-amber-800/40">
              <Calendar className="w-6 h-6 text-amber-800 dark:text-amber-400" />
            </div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h3 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-amber-800 dark:group-hover:text-amber-300 transition-colors">
                תצוגת לוח שנה
              </h3>
              <span className="text-xs bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                ימים פנויים
              </span>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed mt-2">
              צפייה בכל חתונות הישיבה בלוח שנה עברי חודשי, בדיקת ימים פנויים לקביעת שמחות, ומנוע חיפוש לפי תאריך, אולם או שם חתן.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between text-sm font-bold text-amber-800 dark:text-amber-400 group-hover:text-amber-900 dark:group-hover:text-amber-300">
            <span>תצוגת לוח שנה</span>
            <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          </div>
        </a>

        {/* Card 2: כל החתונות */}
        <a
          href="/?tab=list"
          onClick={(event) => {
            event.preventDefault();
            setActiveTab('list');
          }}
          className="group relative p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#141210] border border-stone-200 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-500/60 hover:shadow-lg transition-all text-right cursor-pointer flex flex-col justify-between overflow-hidden"
        >
          <div className="absolute top-0 right-0 left-0 h-1.5 bg-amber-700 group-hover:bg-amber-600 transition-colors" />
          <div>
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform border border-amber-200/50 dark:border-amber-800/40">
              <ScrollText className="w-6 h-6 text-amber-800 dark:text-amber-400" />
            </div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-amber-800 dark:group-hover:text-amber-300 transition-colors">
                כל החתונות
              </h3>
              {weddingsLoadStatus === 'ready' && (
                <span className="text-xs bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50 px-2.5 py-0.5 rounded-full font-bold">
                  {weddings.length} חתונות
                </span>
              )}
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed mt-2">
              צפייה בכל החתונות, הורדה לאקסל, חיפוש מהיר, סינון לפי קבוצות, עיר ותאריך, ופרטי בעלי המנגנים.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between text-sm font-bold text-amber-800 dark:text-amber-400 group-hover:text-amber-900 dark:group-hover:text-amber-300">
            <span>לרשימה המלאה</span>
            <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          </div>
        </a>

        {/* Card: אזור חתנים */}
        <a
          href="/?tab=grooms"
          onClick={(event) => {
            event.preventDefault();
            setActiveTab('grooms');
          }}
          className="group relative p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#141210] border border-stone-200 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-500/60 hover:shadow-lg transition-all text-right cursor-pointer flex flex-col justify-between overflow-hidden"
        >
          <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-amber-600 via-amber-500 to-amber-700 group-hover:from-amber-500 group-hover:to-amber-600 transition-colors" />
          <div>
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform border border-amber-200/50 dark:border-amber-800/40">
              <Download className="w-6 h-6 text-amber-800 dark:text-amber-400" />
            </div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h3 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-amber-800 dark:group-hover:text-amber-300 transition-colors">
                אזור חתנים
              </h3>
              {generalConfigLoadStatus === 'ready' ? (
                <span className="text-xs bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50 px-2.5 py-0.5 rounded-full font-bold">
                  {groomResources.length} פריטים
                </span>
              ) : generalConfigLoadStatus === 'error' ? (
                <span className="text-xs text-red-700 dark:text-red-400">טעינת המידע נכשלה</span>
              ) : null}
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed mt-2">
              קישורים, מסמכים וקבצים שימושיים לחתנים.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between text-sm font-bold text-amber-800 dark:text-amber-400 group-hover:text-amber-900 dark:group-hover:text-amber-300">
            <span>לפתיחת אזור חתנים</span>
            <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          </div>
        </a>

        {/* Card 3: שליחת עדכון או הודעה למנהלי האתר */}
        <button
          onClick={() => setIsFeedbackModalOpen(true)}
          className="group relative p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#141210] border border-stone-200 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-500/60 hover:shadow-lg transition-all text-right cursor-pointer flex flex-col justify-between overflow-hidden"
        >
          <div className="absolute top-0 right-0 left-0 h-1.5 bg-amber-700 group-hover:bg-amber-600 transition-colors" />
          <div>
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform border border-amber-200/50 dark:border-amber-800/40">
              <MessageSquare className="w-6 h-6 text-amber-800 dark:text-amber-400" />
            </div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-amber-800 dark:group-hover:text-amber-300 transition-colors">
                שליחת עדכון למנהלים
              </h3>
              <span className="shrink-0 whitespace-nowrap text-xs bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50 px-2.5 py-0.5 rounded-full font-bold">
                יצירת קשר
              </span>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed mt-2">
              יש לכם עדכון על חתונה? שינוי שעה או אולם? ברצונכם להודיע על ביטול או להוסיף הערה? שלחו הודעה ישירה למנהלי המערכת.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between text-sm font-bold text-amber-800 dark:text-amber-400 group-hover:text-amber-900 dark:group-hover:text-amber-300">
            <span>פתיחת פנייה</span>
            <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          </div>
        </button>
      </section>

    </div>
  );
};
