import React, { useState, useEffect } from 'react';
import { useWeddings } from '../context/WeddingsContext';
import { approximateHebrewDate, getHebrewDayOfWeek, getIsraelIsoDate } from '../utils/hebrewDate';
import { Bell, Calendar, Crown, Sparkles, House, ScrollText, Lock, ShieldCheck, Moon, Sun, Download, Mail, Newspaper } from 'lucide-react';
import { PhoneNotifications } from './PhoneNotifications';
import { EmailWeddingNotifications } from './EmailWeddingNotifications';
import { ConstructionNoticeModal } from './ConstructionNoticeModal';
import { WhatsNewModal } from './WhatsNewModal';

export const Header: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    weddings,
    weddingsLoadStatus,
    getClosestWedding,
    customLogo,
    currentAdmin,
    isDarkMode,
    toggleDarkMode,
    isPhoneSignupOpen,
    setIsPhoneSignupOpen,
    emailSignupDisabled,
    generalConfigLoadStatus,
  } = useWeddings();
  const [currentDateStr, setCurrentDateStr] = useState('');
  const [currentHebrewDate, setCurrentHebrewDate] = useState('');
  const [currentDayName, setCurrentDayName] = useState('');
  const [isEmailSignupOpen, setIsEmailSignupOpen] = useState(false);
  const [isEmailSignupNoticeOpen, setIsEmailSignupNoticeOpen] = useState(false);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  useEffect(() => {
    const today = new Date();
    const iso = getIsraelIsoDate(today);

    setCurrentDateStr(today.toLocaleDateString('he-IL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jerusalem',
    }));
    setCurrentHebrewDate(approximateHebrewDate(iso));
    setCurrentDayName(getHebrewDayOfWeek(iso));
  }, []);

  const closest = getClosestWedding();

  return (
    <>
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#12100e]/95 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800/80 shadow-xs w-full transition-colors duration-200">
      {/* Top Banner - Traditional Yeshivish Bar */}
      <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 text-amber-100/90 text-xs py-1.5 px-4 sm:px-6 lg:px-8 border-b border-amber-900/40 w-full">
        <div className="w-full flex items-center justify-between flex-wrap gap-2 text-xs font-medium">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center text-amber-400 font-serif font-semibold">
              בס״ד
            </span>
            <span className="text-stone-400">|</span>
            <span className="font-semibold">שמחות הישיבה • ישיבת רנה של תורה - כרמיאל</span>
            <span className="hidden sm:inline text-stone-500">•</span>
            <span className="hidden sm:inline text-amber-200/80">״קול ששון וקול שמחה קול חתן וקול כלה״</span>
          </div>

          <div className="flex items-center gap-3 text-stone-300">
            {currentDayName && (
              <span>
                {currentDayName}, {currentHebrewDate} ({currentDateStr})
              </span>
            )}
            {closest && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-amber-300 bg-amber-900/40 px-2 py-0.5 rounded border border-amber-800/40">
                <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
                <span>החתונה הקרובה: {closest.groomName} ({closest.dateHebrew})</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-stretch min-h-20 gap-y-2 w-full py-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Logo & Title */}
            <a
              href="/"
              onClick={(event) => {
                event.preventDefault();
                setActiveTab('home');
              }}
              className="flex items-center gap-3 text-right group cursor-pointer focus:outline-hidden"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-800 via-amber-900 to-stone-900 p-0.5 shadow-md flex items-center justify-center transition-transform group-hover:scale-105">
                <div className="w-full h-full rounded-[10px] bg-stone-900 border border-amber-500/30 flex items-center justify-center overflow-hidden">
                  {customLogo ? (
                    <img
                      src={customLogo}
                      alt="לוגו רנה של תורה"
                      className="w-full h-full object-contain bg-white/95 p-0.5"
                    />
                  ) : (
                    <Crown className="w-6 h-6 text-amber-400" />
                  )}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <div className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100 font-serif">
                    שמחות הישיבה
                  </div>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 hidden sm:block">
                  ישיבת רנה של תורה - כרמיאל
                </p>
              </div>
            </a>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPhoneSignupOpen(true)}
                aria-label="הרשמה לצינתוקים"
                className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-200 dark:hover:bg-amber-900/80 transition-colors"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">הרשמה לצינתוקים</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (emailSignupDisabled) {
                    setIsEmailSignupNoticeOpen(true);
                    return;
                  }
                  setIsEmailSignupOpen(true);
                }}
                aria-label="הרשמה לקבלת כרטיסיות במייל"
                aria-disabled={emailSignupDisabled}
                className={`inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg text-sm font-semibold border transition-colors ${
                  emailSignupDisabled
                    ? 'text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 border-stone-300 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700'
                    : 'text-amber-900 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800/60 hover:bg-amber-200 dark:hover:bg-amber-900/80'
                }`}
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">הרשמה למייל</span>
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                title={isDarkMode ? 'מעבר לתצוגת יום (עיצוב בהיר)' : 'מעבר לעיצוב ערב יוקרתי (מצב כהה)'}
                aria-label={isDarkMode ? 'מעבר לתצוגת יום' : 'מעבר לתצוגת לילה'}
                className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border shadow-2xs ${
                  isDarkMode
                    ? 'bg-amber-950/80 text-amber-300 border-amber-700/60 hover:bg-amber-900/80 hover:border-amber-400'
                    : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-amber-50 hover:text-amber-900 hover:border-amber-300'
                }`}
              >
                {isDarkMode ? (
                  <Sun className="w-4 h-4 text-amber-300 animate-in spin-in-180 duration-300" />
                ) : (
                  <Moon className="w-4 h-4 text-stone-600" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                title={currentAdmin ? `ניהול מערכת (${currentAdmin.fullName})` : 'כניסה לניהול'}
                aria-label="כניסה לניהול"
                className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs tracking-wider transition-all cursor-pointer shadow-xs border ${
                  activeTab === 'admin'
                    ? 'bg-amber-900 text-amber-200 border-amber-500 ring-2 ring-amber-400/60 scale-105'
                    : 'bg-gradient-to-br from-stone-800 to-amber-950 text-amber-300 border-amber-700/60 hover:from-amber-900 hover:to-stone-900 hover:border-amber-400 hover:scale-105'
                }`}
              >
                BG
              </button>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex w-full justify-center items-center gap-1 sm:gap-2 overflow-x-auto">
            <a
              href="/"
              onClick={(event) => {
                event.preventDefault();
                setActiveTab('home');
              }}
              aria-label="דף הבית"
              title="דף הבית"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'home'
                  ? 'bg-amber-100/80 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 font-semibold border border-amber-200 dark:border-amber-800/60 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/80'
              }`}
            >
              <House className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span className="hidden lg:inline">דף הבית</span>
            </a>

            <a
              href="/?tab=list"
              onClick={(event) => {
                event.preventDefault();
                setActiveTab('list');
              }}
              aria-label="כל החתונות"
              title="כל החתונות"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-amber-100/80 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 font-semibold border border-amber-200 dark:border-amber-800/60 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/80'
              }`}
            >
              <ScrollText className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span className="hidden lg:inline">כל החתונות</span>
              {weddingsLoadStatus === 'ready' && (
                <span className="hidden lg:inline text-xs px-1.5 py-0.2 rounded-full bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                  {weddings.length}
                </span>
              )}
            </a>

            <a
              href="/?tab=calendar"
              onClick={(event) => {
                event.preventDefault();
                setActiveTab('calendar');
              }}
              aria-label="תצוגת לוח שנה"
              title="תצוגת לוח שנה"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'calendar'
                  ? 'bg-amber-100/80 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 font-semibold border border-amber-200 dark:border-amber-800/60 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/80'
              }`}
            >
              <Calendar className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span className="hidden lg:inline">תצוגת לוח שנה</span>
            </a>

            <a
              href="/?tab=grooms"
              onClick={(event) => {
                event.preventDefault();
                setActiveTab('grooms');
              }}
              aria-label="אזור חתנים"
              title="אזור חתנים"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'grooms'
                  ? 'bg-amber-100/80 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 font-semibold border border-amber-200 dark:border-amber-800/60 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/80'
              }`}
            >
              <Download className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span className="hidden lg:inline">אזור חתנים</span>
            </a>

          </nav>
        </div>
      </div>
    </header>
    <button
      type="button"
      onClick={() => setIsWhatsNewOpen(true)}
      aria-label="פתיחת חלונית מה חדש"
      title="מה חדש?"
      aria-haspopup="dialog"
      aria-expanded={isWhatsNewOpen}
      className="fixed bottom-6 right-4 z-30 no-print inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-800 px-4 py-3 text-sm font-bold text-white shadow-xl transition-all hover:-translate-y-0.5 hover:bg-amber-900 focus:outline-none focus:ring-4 focus:ring-amber-400"
    >
      <Newspaper className="h-4 w-4" />
      <span>מה חדש?</span>
    </button>
    <WhatsNewModal isOpen={isWhatsNewOpen} onClose={() => setIsWhatsNewOpen(false)} />
    <PhoneNotifications isOpen={isPhoneSignupOpen} onClose={() => setIsPhoneSignupOpen(false)} />
    <EmailWeddingNotifications isOpen={isEmailSignupOpen} onClose={() => setIsEmailSignupOpen(false)} />
    {isEmailSignupNoticeOpen && (
      <ConstructionNoticeModal
        message="ההרשמה לקבלת עדכונים במייל אינה זמינה כרגע. ניתן לנסות שוב מאוחר יותר."
        actions={[]}
        onClose={() => setIsEmailSignupNoticeOpen(false)}
      />
    )}
    </>
  );
};
