import React from 'react';
import { Megaphone, X } from 'lucide-react';
import { ConstructionNoticeAction } from '../context/WeddingsContext';
import { normalizeInternalDirectLink, NOTICE_LINK_NAVIGATION_KEY } from '../utils/directLinks';

interface ConstructionNoticeModalProps {
  message: string;
  actions: ConstructionNoticeAction[];
  onClose: () => void;
}

export const ConstructionNoticeModal: React.FC<ConstructionNoticeModalProps> = ({
  message,
  actions,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/65 p-4 backdrop-blur-xs">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="construction-notice-title"
        dir="rtl"
        className="notice-pop-in w-full max-w-xl rounded-2xl border-2 border-amber-500/80 bg-[#f5f0e6] p-5 sm:p-7 text-center text-amber-950 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-right">
            <Megaphone className="h-5 w-5 shrink-0 text-amber-800" />
            <h2 id="construction-notice-title" className="text-lg font-bold font-serif text-amber-950">
              הודעה חשובה
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירת ההודעה"
            className="rounded-lg p-2 text-amber-950/70 hover:bg-white/40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="whitespace-pre-line text-sm sm:text-base font-semibold leading-relaxed text-amber-950">
          {message}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {actions.map((action) => {
            const actionHref = normalizeInternalDirectLink(action.link);
            if (!actionHref || !action.label.trim()) return null;

            return (
              <a
                key={action.id}
                href={actionHref}
                onClick={(event) => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  try {
                    sessionStorage.setItem(NOTICE_LINK_NAVIGATION_KEY, 'true');
                  } catch (error) {
                    console.error('Failed to prepare notice link navigation:', error);
                  }
                }}
                className="rounded-xl bg-amber-800 px-5 py-2.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-amber-900"
              >
                {action.label.trim()}
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
};
