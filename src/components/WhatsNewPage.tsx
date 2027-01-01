import React from 'react';
import { ExternalLink, Newspaper } from 'lucide-react';
import { useWeddings } from '../context/WeddingsContext';

function formatPublicationDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const WhatsNewPage: React.FC = () => {
  const { newsPosts, newsPostsLoadError } = useWeddings();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8" dir="rtl">
      <header className="mb-6 rounded-3xl bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 p-6 text-white shadow-lg sm:p-8">
        <div className="flex items-center gap-3">
          <Newspaper className="h-7 w-7 text-amber-300" />
          <div>
            <h1 className="font-serif text-2xl font-bold sm:text-3xl">מה חדש?</h1>
            <p className="mt-1 text-sm text-amber-100/80">עדכונים והודעות</p>
          </div>
        </div>
      </header>

      {newsPostsLoadError ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {newsPostsLoadError}
        </p>
      ) : newsPosts.length ? (
        <div className="space-y-4">
          {newsPosts.map((post) => (
            <article
              key={post.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-7"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                  {post.title}
                </h2>
                <time className="text-xs text-stone-500 dark:text-stone-400" dateTime={post.createdAt}>
                  {formatPublicationDate(post.createdAt)}
                </time>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-stone-700 dark:text-stone-300">
                {post.content}
              </p>
              {post.link && (
                <a
                  href={post.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-amber-800 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200"
                >
                  <ExternalLink className="h-4 w-4" />
                  לפרטים נוספים
                </a>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-400">
          עדיין אין עדכונים חדשים.
        </p>
      )}
    </div>
  );
};
