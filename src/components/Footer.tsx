import React, { useState } from 'react';
import { useWeddings } from '../context/WeddingsContext';
import {
  Crown,
  MessageSquare,
  Mail,
  Copy,
  Check,
  Accessibility,
} from 'lucide-react';

export const Footer: React.FC = () => {
  const { setActiveTab, setIsFeedbackModalOpen, setLegalModalType, customLogo } = useWeddings();
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText('simchaupdates.net@gmail.com');
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  return (
    <footer className="no-print bg-stone-900 text-stone-300 border-t border-stone-800 mt-16 pt-12 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 mb-8 text-right">
          {/* Col 1: About */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400 overflow-hidden">
                {customLogo ? (
                  <img src={customLogo} alt="לוגו" className="w-full h-full object-contain bg-white/90 p-0.5" />
                ) : (
                  <Crown className="w-4 h-4" />
                )}
              </div>
              <h4 className="text-lg font-bold font-serif text-white">
                ישיבת רנה של תורה - כרמיאל
              </h4>
            </div>
            <p className="text-xs text-stone-400 leading-relaxed max-w-md font-serif">
              לוח השמחות המרכזי לתלמידי ובוגרי הישיבה. נבנה על מנת להרבות שמחה בישראל, לאפשר השתתפות פעילה בשמחת החברים ועדכון מלא על כל האירועים.
            </p>
            <div className="text-xs text-amber-300 font-serif">
              ״קול ששון וקול שמחה קול חתן וקול כלה״
            </div>
          </div>

          {/* Col 2: Navigation Links */}
          <div className="md:col-span-2">
            <h5 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-3">
              קישורים מהירים
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <ul className="space-y-2 text-xs">
                <li>
                  <a
                    href="/"
                    onClick={(event) => {
                      event.preventDefault();
                      setActiveTab('home');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    דף הבית
                  </a>
                </li>
                <li>
                  <a
                    href="/?tab=list"
                    onClick={(event) => {
                      event.preventDefault();
                      setActiveTab('list');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    כל החתונות
                  </a>
                </li>
                <li>
                  <a
                    href="/?tab=calendar"
                    onClick={(event) => {
                      event.preventDefault();
                      setActiveTab('calendar');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    תצוגת לוח שנה
                  </a>
                </li>
                <li>
                  <a
                    href="/?tab=grooms"
                    onClick={(event) => {
                      event.preventDefault();
                      setActiveTab('grooms');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    אזור חתנים
                  </a>
                </li>
              </ul>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    onClick={() => setIsFeedbackModalOpen(true)}
                    className="flex items-center gap-1.5 text-amber-200 transition-colors hover:text-white"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>שליחת תגובה למנהלים</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      const btn = document.querySelector('[data-a11y-btn="true"]') as HTMLButtonElement | null;
                      if (btn) btn.click();
                    }}
                    className="flex items-center gap-1.5 text-amber-200 transition-colors hover:text-white"
                  >
                    <Accessibility className="h-3.5 w-3.5" />
                    <span>תפריט נגישות</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Col 3: Contact */}
          <div>
            <h5 className="text-xs font-bold text-amber-400 leading-relaxed mb-3">
              לעדכון ולשליחת פרטים ניתן לשלוח הודעה באתר או לדוא״ל
            </h5>
            <div className="mt-3">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-2 text-xs font-mono dir-ltr bg-stone-800/90 hover:bg-stone-800 text-amber-200 px-3 py-2 rounded-lg border border-amber-500/30 hover:border-amber-400 transition-all cursor-pointer group shadow-xs"
                title="לחץ להעתקת כתובת הדוא״ל"
              >
                <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="select-all">simchaupdates.net@gmail.com</span>
                {copiedEmail ? (
                  <span className="text-[11px] text-emerald-400 font-sans font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    הועתק!
                  </span>
                ) : (
                  <span className="text-[11px] text-stone-400 group-hover:text-amber-300 font-sans flex items-center gap-1">
                    <Copy className="w-3 h-3" />
                    העתק
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-stone-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div>
            כל הזכויות שמורות לישיבת רנה של תורה - כרמיאל • תמיד בשמחות!
          </div>
          <div className="flex items-center gap-4 text-stone-400">
            <button
              onClick={() => setLegalModalType('privacy')}
              className="hover:text-amber-300 transition-colors cursor-pointer underline-offset-4 hover:underline"
            >
              מדיניות פרטיות
            </button>
            <span className="text-stone-700">•</span>
            <button
              onClick={() => setLegalModalType('terms')}
              className="hover:text-amber-300 transition-colors cursor-pointer underline-offset-4 hover:underline"
            >
              תנאי שימוש
            </button>
            <span className="text-stone-700">•</span>
            <button
              onClick={() => {
                const btn = document.querySelector('[data-a11y-btn="true"]') as HTMLButtonElement | null;
                if (btn) btn.click();
              }}
              className="hover:text-amber-300 transition-colors cursor-pointer underline-offset-4 hover:underline"
            >
              הצהרת נגישות
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
