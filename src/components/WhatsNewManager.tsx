import React, { FormEvent, useState } from 'react';
import { ExternalLink, Newspaper, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useWeddings } from '../context/WeddingsContext';

export const WhatsNewManager: React.FC = () => {
  const { newsPosts, newsPostsLoadError, addNewsPost, updateNewsPost, deleteNewsPost } = useWeddings();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [link, setLink] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const resetForm = () => {
    setTitle('');
    setContent('');
    setLink('');
    setEditingId(null);
  };

  const savePost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    const trimmedLink = link.trim();
    if (!trimmedTitle || !trimmedContent) {
      setStatus({ type: 'error', text: 'יש למלא כותרת ותוכן לעדכון.' });
      return;
    }

    let safeLink = '';
    if (trimmedLink) {
      try {
        const parsedLink = new URL(trimmedLink);
        if (parsedLink.protocol !== 'https:' && parsedLink.protocol !== 'http:') {
          throw new Error('Unsupported link protocol.');
        }
        safeLink = parsedLink.toString();
      } catch {
        setStatus({ type: 'error', text: 'יש להזין קישור תקין שמתחיל ב־https:// או http://.' });
        return;
      }
    }

    setIsSaving(true);
    setStatus(null);
    const post = {
      title: trimmedTitle,
      content: trimmedContent,
      ...(safeLink ? { link: safeLink } : {}),
    };
    try {
      if (editingId) {
        await updateNewsPost(editingId, post);
        setStatus({ type: 'success', text: 'העדכון נשמר.' });
      } else {
        await addNewsPost(post);
        setStatus({ type: 'success', text: 'העדכון פורסם.' });
      }
      resetForm();
    } catch (error) {
      console.error('Failed to save news post:', error);
      setStatus({ type: 'error', text: 'שמירת העדכון נכשלה. בדוק חיבור והרשאות ונסה שוב.' });
    } finally {
      setIsSaving(false);
    }
  };

  const startEditing = (post: (typeof newsPosts)[number]) => {
    setEditingId(post.id);
    setTitle(post.title);
    setContent(post.content);
    setLink(post.link || '');
    setStatus(null);
  };

  const removePost = async (id: string, postTitle: string) => {
    if (!window.confirm(`למחוק את העדכון ״${postTitle}״?`)) return;
    setIsSaving(true);
    setStatus(null);
    try {
      await deleteNewsPost(id);
      if (editingId === id) resetForm();
      setStatus({ type: 'success', text: 'העדכון נמחק.' });
    } catch (error) {
      console.error('Failed to delete news post:', error);
      setStatus({ type: 'error', text: 'מחיקת העדכון נכשלה. בדוק חיבור והרשאות ונסה שוב.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6" dir="rtl">
      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
        <div className="mb-5 border-b border-stone-100 pb-4 dark:border-stone-800">
          <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            <Newspaper className="h-5 w-5 text-amber-700 dark:text-amber-400" />
            ניהול מה חדש?
          </h3>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            פרסומים שתוסיף כאן יוצגו בעמוד ״מה חדש?״ באתר.
          </p>
        </div>

        {newsPostsLoadError && (
          <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {newsPostsLoadError}
          </p>
        )}

        <form onSubmit={(event) => void savePost(event)} className="space-y-4">
          <label className="block text-sm font-semibold text-stone-700 dark:text-stone-300">
            כותרת
            <input
              type="text"
              value={title}
              maxLength={140}
              required
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </label>
          <label className="block text-sm font-semibold text-stone-700 dark:text-stone-300">
            תוכן העדכון
            <textarea
              value={content}
              rows={5}
              maxLength={5000}
              required
              onChange={(event) => setContent(event.target.value)}
              className="mt-1.5 w-full resize-y rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm leading-6 text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </label>
          <label className="block text-sm font-semibold text-stone-700 dark:text-stone-300">
            קישור לפרטים נוספים (לא חובה)
            <input
              type="url"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="https://"
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editingId ? 'שמירת שינויים' : 'פרסום עדכון'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-900"
              >
                <X className="h-4 w-4" />
                ביטול עריכה
              </button>
            )}
          </div>
        </form>

        {status && (
          <p
            role={status.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 rounded-xl border p-3 text-sm ${
              status.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {status.text}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h4 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
          עדכונים שפורסמו ({newsPosts.length})
        </h4>
        {newsPosts.map((post) => (
          <article
            key={post.id}
            className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#141210] sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0">
              <h5 className="font-bold text-stone-900 dark:text-stone-100">{post.title}</h5>
              <p className="mt-1 whitespace-pre-line text-sm text-stone-600 dark:text-stone-400">
                {post.content}
              </p>
              {post.link && (
                <a
                  href={post.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-amber-800 dark:text-amber-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  קישור מצורף
                </a>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => startEditing(post)}
                disabled={isSaving}
                aria-label={`עריכת העדכון ${post.title}`}
                className="rounded-lg p-2 text-amber-800 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void removePost(post.id, post.title)}
                disabled={isSaving}
                aria-label={`מחיקת העדכון ${post.title}`}
                className="rounded-lg p-2 text-red-700 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </article>
        ))}
        {!newsPosts.length && (
          <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600 dark:bg-stone-900 dark:text-stone-400">
            עדיין לא פורסמו עדכונים.
          </p>
        )}
      </section>
    </div>
  );
};
