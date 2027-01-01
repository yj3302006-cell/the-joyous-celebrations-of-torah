import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle, Loader2, ShieldCheck, UserRoundX, X } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../lib/firebase';

const STORAGE_KEY = 'rina_shel_torah_phone_notifications';

interface SavedSubscription {
  phone: string;
  unsubscribeToken: string;
}

interface PhoneNotificationsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PhoneNotifications: React.FC<PhoneNotificationsProps> = ({ isOpen, onClose }) => {
  const [savedSubscription, setSavedSubscription] = useState<SavedSubscription | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showUnavailablePopup, setShowUnavailablePopup] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setSavedSubscription(JSON.parse(saved) as SavedSubscription);
    } catch (error) {
      console.error('Failed to read phone notification subscription:', error);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    setShowUnavailablePopup(true);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, onClose]);

  const unsubscribe = async () => {
    if (!savedSubscription || isSubmitting) return;
    setIsSubmitting(true);
    setMessage(null);
    try {
      const call = httpsCallable<{ phone: string; unsubscribeToken: string }, { ok: boolean }>(
        functions,
        'unsubscribePhone'
      );
      await call(savedSubscription);
      localStorage.removeItem(STORAGE_KEY);
      setSavedSubscription(null);
      setMessage({ type: 'success', text: 'ההרשמה לצינתוקים הוסרה בהצלחה.' });
    } catch (error) {
      console.error('Phone notification unsubscribe failed:', error);
      setMessage({ type: 'error', text: 'לא הצלחנו להסיר את ההרשמה. נסה שוב או פנה למנהלי האתר.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="phone-notifications-title"
        className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#141210] border border-amber-200 dark:border-amber-900/60 rounded-3xl p-5 sm:p-7 shadow-2xl"
        dir="rtl"
      >
      {showUnavailablePopup && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-stone-950/45 p-5">
          <div
            role="alertdialog"
            aria-live="assertive"
            className="w-full max-w-sm rounded-2xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#1c1916] p-6 text-center shadow-2xl"
          >
            <p className="text-base font-bold text-stone-900 dark:text-stone-100">
              אפשרות זו לא פעילה כרגע.
            </p>
            <button
              type="button"
              onClick={() => setShowUnavailablePopup(false)}
              className="mt-4 rounded-xl bg-amber-800 px-5 py-2 text-sm font-bold text-white hover:bg-amber-900"
            >
              הבנתי
            </button>
          </div>
        </div>
      )}
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 shrink-0 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 flex items-center justify-center">
          <Bell className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 id="phone-notifications-title" className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
            קבלת צינתוק ביום חתונה
          </h3>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
            אפשר לבדוק כאן הרשמה קיימת ולהסיר אותה. הרשמה חדשה אינה זמינה כרגע.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירת חלון ההרשמה"
          className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`mt-4 p-3 rounded-xl text-sm font-medium flex items-start gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
          }`}
        >
          <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{message.text}</span>
        </div>
      )}

      {savedSubscription ? (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-stone-700 dark:text-stone-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>המספר {savedSubscription.phone} רשום לקבלת עדכונים.</span>
          </div>
          <button
            type="button"
            onClick={unsubscribe}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserRoundX className="w-4 h-4" />}
            הסרת ההרשמה
          </button>
        </div>
      ) : null}
      </section>
    </div>
  );
};
