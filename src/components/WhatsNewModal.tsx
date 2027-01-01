import React, { useEffect, useRef } from 'react';
import { ExternalLink, Newspaper, X } from 'lucide-react';
import { useWeddings } from '../context/WeddingsContext';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatPublicationDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({ isOpen, onClose }) => {
  const { newsPosts, newsPostsLoadError } = useWeddings();
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    panelRef.current?.focus();

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-stone-950/35 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        tabIndex={-1}
        dir="rtl"
        className="absolute bottom-20 right-4 flex max-h-[calc(100vh-7rem)] w-[calc(100%-2rem)] max-w-md flex-col overflow-hidden rounded-3xl border border-amber-300/70 bg-white shadow-2xl outline-none dark:border-amber-800 dark:bg-[#141210] sm:right-6"
      >
        <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/30 bg-amber-500/20">
              <Newspaper className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h2 id="whats-new-title" className="font-serif text-lg font-bold text-amber-100">מה חדש?</h2>
              <p className="text-xs text-amber-100/70">עדכונים והודעות</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירת חלונית מה חדש"
            className="rounded-lg p-2 text-stone-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="overflow-y-auto p-4 sm:p-5">
          {newsPostsLoadError ? (
            <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {newsPostsLoadError}
            </p>
          ) : newsPosts.length ? (
            <div className="space-y-3">
              {newsPosts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900/60"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-serif text-base font-bold text-stone-900 dark:text-stone-100">
                      {post.title}
                    </h3>
                    <time className="text-[11px] text-stone-500 dark:text-stone-400" dateTime={post.createdAt}>
                      {formatPublicationDate(post.createdAt)}
                    </time>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-stone-700 dark:text-stone-300">
                    {post.content}
                  </p>
                  {post.link && (
                    <a
                      href={post.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-amber-800 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200"
                    >
                      <ExternalLink className="h-4 w-4" />
                      לפרטים נוספים
                    </a>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-600 dark:border-stone-700 dark:text-stone-400">
              עדיין אין עדכונים חדשים.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
