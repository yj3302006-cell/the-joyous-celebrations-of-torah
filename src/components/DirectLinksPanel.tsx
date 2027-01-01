import React, { useState } from 'react';
import { Copy, ExternalLink, Link2 } from 'lucide-react';
import { useWeddings } from '../context/WeddingsContext';
import { createDirectLink } from '../utils/directLinks';

interface DirectLinkEntry {
  label: string;
  parameters: Record<string, string | undefined>;
}

const publicLinks: DirectLinkEntry[] = [
  { label: 'דף הבית', parameters: { tab: 'home' } },
  { label: 'תצוגת לוח השנה', parameters: { tab: 'calendar' } },
  { label: 'כל החתונות - חתונות קרובות', parameters: { tab: 'list', time: 'upcoming' } },
  { label: 'כל החתונות - כולל ארכיון', parameters: { tab: 'list', time: 'all' } },
  { label: 'ארכיון חתונות', parameters: { tab: 'list', time: 'past' } },
  { label: 'שליחת הודעה ועדכון למנהלים', parameters: { tab: 'home', modal: 'feedback' } },
  { label: 'הרשמה לצינתוקים', parameters: { tab: 'home', modal: 'phone' } },
  { label: 'מדיניות פרטיות', parameters: { tab: 'home', modal: 'privacy' } },
  { label: 'תנאי שימוש', parameters: { tab: 'home', modal: 'terms' } },
  { label: 'תפריט נגישות', parameters: { tab: 'home', modal: 'accessibility' } },
  { label: 'הצהרת נגישות', parameters: { tab: 'home', modal: 'accessibility-statement' } },
  { label: 'הוספת חתונה (למנהלים)', parameters: { tab: 'admin', admin: 'weddings', add: 'wedding' } },
];

const adminSections: Array<{ label: string; key: string }> = [
  { label: 'ניהול ועריכת חתונות', key: 'weddings' },
  { label: 'ארכיון חתונות', key: 'archive' },
  { label: 'ניהול אירועים', key: 'events' },
  { label: 'תאריכים חסומים בלוח השנה', key: 'blocked_dates' },
  { label: 'ניהול אולמות', key: 'halls' },
  { label: 'הודעות ופניות', key: 'messages' },
  { label: 'ניהול קבוצות', key: 'groups' },
  { label: 'ניהול משתמשים', key: 'users' },
  { label: 'ניהול הקו והצינתוקים', key: 'telephony' },
  { label: 'העלאת לוגו לאתר', key: 'logo' },
  { label: 'עריכת תוכן הודעת דף הבית', key: 'notice' },
  { label: 'קישורים ישירים', key: 'links' },
];

export const DirectLinksPanel: React.FC = () => {
  const { weddingGroups } = useWeddings();
  const [copiedLabel, setCopiedLabel] = useState('');
  const [copyError, setCopyError] = useState('');

  const copyLink = async (label: string, url: string) => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLabel(label);
      window.setTimeout(() => setCopiedLabel(''), 1800);
    } catch (error) {
      console.error('Failed to copy direct link:', error);
      setCopyError('העתקת הקישור נכשלה. אפשר לסמן ולהעתיק את הקישור עצמו.');
    }
  };

  const renderLinks = (entries: DirectLinkEntry[]) => (
    <div className="space-y-2">
      {entries.map(({ label, parameters }) => {
        const url = createDirectLink(parameters);
        return (
          <div
            key={`${label}-${url}`}
            className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 p-3"
          >
            <span className="min-w-0 flex-1 text-sm font-semibold text-stone-800 dark:text-stone-200">{label}</span>
            <code dir="ltr" className="min-w-0 break-all text-left text-[11px] text-stone-500 dark:text-stone-400">
              {url}
            </code>
            <div className="flex shrink-0 items-center gap-2">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`פתיחת הקישור: ${label}`}
                title="פתיחה בחלון חדש"
                className="rounded-lg border border-stone-300 dark:border-stone-600 p-2 text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-800"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => copyLink(label, url)}
                aria-label={`העתקת הקישור: ${label}`}
                title={copiedLabel === label ? 'הקישור הועתק' : 'העתקת הקישור'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-2 text-xs font-bold text-white hover:bg-amber-900"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedLabel === label ? 'הועתק' : 'העתקה'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  const groupLinks: DirectLinkEntry[] = [
    { label: 'כל התוויות', parameters: { tab: 'list', time: 'all' } },
    ...weddingGroups.map((group) => ({
      label: `חתונות: ${group.name}`,
      parameters: { tab: 'list', time: 'all', group: group.id },
    })),
  ];

  const managementLinks = adminSections.map(({ label, key }) => ({
    label,
    parameters: { tab: 'admin', admin: key },
  }));
  return (
    <section className="max-w-4xl space-y-6" dir="rtl">
      <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-[#141210] p-5 sm:p-7">
        <h3 className="flex items-center gap-2 text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
          <Link2 className="h-5 w-5 text-amber-700 dark:text-amber-400" />
          קישורים ישירים לאתר
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
          כל קישור פותח את היעד ישירות. אפשר לפתוח אותו לבדיקה או להעתיק ולשלוח אותו הלאה.
        </p>
        {copyError && <p role="alert" className="mt-3 text-sm font-semibold text-red-700 dark:text-red-300">{copyError}</p>}
      </div>

      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] p-5">
        <h4 className="mb-3 text-base font-bold text-stone-900 dark:text-stone-100">הקישורים הראשיים</h4>
        {renderLinks(publicLinks)}
      </div>

      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] p-5">
        <h4 className="mb-3 text-base font-bold text-stone-900 dark:text-stone-100">סינון לפי קבוצה</h4>
        {renderLinks(groupLinks)}
      </div>

      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] p-5">
        <h4 className="mb-3 text-base font-bold text-stone-900 dark:text-stone-100">קישורים לניהול</h4>
        {renderLinks(managementLinks)}
      </div>
    </section>
  );
};
