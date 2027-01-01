import React, { useState, useEffect } from 'react';
import { useWeddings } from '../context/WeddingsContext';
import {
  X,
  Send,
  MessageSquare,
  CheckCircle2,
  Phone,
  User,
  Mail,
  FileText,
} from 'lucide-react';

export const FeedbackModal: React.FC = () => {
  const { isFeedbackModalOpen, setIsFeedbackModalOpen, addFeedbackMessage } = useWeddings();

  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('עדכון פרטי חתונה');
  const [content, setContent] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!senderName.trim() || !senderEmail.trim() || !content.trim()) {
      setSubmitError('נא למלא שם, כתובת דוא״ל ותוכן הודעה.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    try {
      await addFeedbackMessage({
        senderName,
        senderPhone,
        senderEmail: senderEmail.trim(),
        subject,
        content,
      });

      setIsSubmitted(true);
      setTimeout(() => {
        setIsSubmitted(false);
        setIsFeedbackModalOpen(false);
        setSenderName('');
        setSenderPhone('');
        setSenderEmail('');
        setContent('');
      }, 2200);
    } catch (error) {
      console.error('Feedback submission failed:', error);
      setSubmitError('שליחת ההודעה נכשלה. בדקו את החיבור לאינטרנט ונסו שוב.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setIsFeedbackModalOpen(false);
    setIsSubmitted(false);
  };

  useEffect(() => {
    if (!isFeedbackModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFeedbackModalOpen]);

  if (!isFeedbackModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="bg-white dark:bg-[#141210] rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 max-w-lg w-full overflow-hidden transition-all transform animate-in fade-in zoom-in-95 duration-200"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 text-white p-5 flex items-center justify-between border-b border-amber-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-amber-100">
                שליחת הודעה למנהלי האתר
              </h3>
              <p className="text-xs text-stone-300 font-serif">
                ישיבת רנה של תורה - כרמיאל
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="סגור"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        {isSubmitted ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h4 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
              הפנייה נשלחה בהצלחה!
            </h4>
            <p className="text-sm text-stone-600 dark:text-stone-400 max-w-sm mx-auto">
              תודה רבה! הודעתך הועברה ישירות לתיבת ההודעות של מנהלי האתר והם יעודכנו בהקדם.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed bg-amber-50/80 dark:bg-[#1a1714] p-3 rounded-xl border border-amber-200 dark:border-amber-800/60 font-serif">
              רוצים לעדכן על שינוי בפרטי חתונה? להודיע על ביטול או שינוי שעה? לשלוח הערה או תגובה?
              מלאו את הטופס וההודעה תועבר מיידית למנהלי המערכת.
            </p>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                שם מלא <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="לדוגמה: ישראל ישראלי"
                  className="w-full pr-9 pl-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 focus:border-amber-800 dark:focus:border-amber-600"
                />
                <User className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute right-3 top-2.5" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  טלפון ליצירת קשר
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="050-0000000"
                    dir="ltr"
                    className="w-full pr-9 pl-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 text-sm text-right focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 focus:border-amber-800 dark:focus:border-amber-600"
                  />
                  <Phone className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute right-3 top-2.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  דוא״ל <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="name@example.com"
                    dir="ltr"
                    className="w-full pr-9 pl-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 text-sm text-right focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 focus:border-amber-800 dark:focus:border-amber-600"
                  />
                  <Mail className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute right-3 top-2.5" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                נושא הפנייה
              </label>
              <div className="relative">
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full pr-9 pl-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-sm bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 focus:border-amber-800 dark:focus:border-amber-600 cursor-pointer"
                >
                  <option value="עדכון פרטי חתונה">עדכון פרטי חתונה קיימת</option>
                  <option value="הודעה על ביטול חתונה">הודעה על ביטול חתונה</option>
                  <option value="בקשה לפרסום חתונה חדשה">בקשה לפרסום חתונה חדשה</option>
                  <option value="עדכון אולם או פרטים">עדכון אולם או פרטים</option>
                  <option value="תגובה כללית / שאלה">תגובה כללית / שאלה</option>
                </select>
                <FileText className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute right-3 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                תוכן ההודעה <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="כתבו כאן את פרטי הפנייה או העדכון..."
                className="w-full p-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 focus:border-amber-800 dark:focus:border-amber-600"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-100 dark:border-stone-800">
              {submitError && (
                <p role="alert" className="ml-auto text-xs font-medium text-red-700 dark:text-red-400">
                  {submitError}
                </p>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 shadow-sm hover:shadow transition-all cursor-pointer"
              >
                <Send className="w-4 h-4 text-amber-200" />
                <span>{isSubmitting ? 'שולח...' : 'שליחת הודעה'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
