import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Download, ExternalLink, FileText, Link2 } from 'lucide-react';
import { useWeddings, GroomResource } from '../context/WeddingsContext';
import { updateDirectLinkParameters } from '../utils/directLinks';

type GroomPageResource = GroomResource & { href: string; isExternal: boolean };

function renderTextWithLinks(
  text: string,
  copiedEmail: string | null,
  onCopyEmail: (email: string) => void
): React.ReactNode[] {
  const expression = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = expression.exec(text)) !== null) {
    const matchedText = match[0];
    const isWebLink = /^(https?:\/\/|www\.)/i.test(matchedText);
    const trailingPunctuation = isWebLink
      ? matchedText.match(/[.,!?;:)\]}»״׳]+$/)?.[0] || ''
      : '';
    const token = matchedText.slice(0, matchedText.length - trailingPunctuation.length);

    nodes.push(text.slice(lastIndex, match.index));
    if (isWebLink) {
      const href = /^www\./i.test(token) ? `https://${token}` : token;
      nodes.push(
        <a
          key={`text-link-${key++}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-amber-800 underline decoration-amber-500/50 underline-offset-2 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200"
          dir="ltr"
        >
          {token}
        </a>
      );
    } else {
      nodes.push(
        <button
          key={`text-email-${key++}`}
          type="button"
          onClick={() => onCopyEmail(token)}
          title={copiedEmail === token ? 'כתובת המייל הועתקה' : 'לחץ להעתקת כתובת המייל'}
          aria-label={`העתקת כתובת המייל ${token}`}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-1 font-mono text-amber-800 underline decoration-amber-500/50 underline-offset-2 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-950/60"
          dir="ltr"
        >
          {token}
          {copiedEmail === token
            ? <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            : <Copy className="h-3 w-3" />}
        </button>
      );
    }

    if (trailingPunctuation) nodes.push(trailingPunctuation);
    lastIndex = match.index + matchedText.length;
  }

  nodes.push(text.slice(lastIndex));
  return nodes;
}

function getPreviewUrl(url: string): string {
  const parsedUrl = new URL(url);
  if (parsedUrl.hostname === 'drive.google.com') {
    const fileId = parsedUrl.pathname.match(/\/file\/d\/([^/]+)/)?.[1]
      || parsedUrl.searchParams.get('id');
    return fileId
      ? `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
      : url;
  }

  if (parsedUrl.hostname === 'docs.google.com') {
    const match = parsedUrl.pathname.match(/\/(document|spreadsheets|presentation|drawings)\/(?:u\/\d+\/)?d\/([^/]+)/);
    if (match) {
      return `https://docs.google.com/${match[1]}/d/${encodeURIComponent(match[2])}/preview`;
    }
  }

  return url;
}

function getDownloadUrl(url: string): string {
  const parsedUrl = new URL(url);
  if (parsedUrl.hostname === 'drive.google.com') {
    const fileId = parsedUrl.pathname.match(/\/file\/d\/([^/]+)/)?.[1]
      || parsedUrl.searchParams.get('id');
    return fileId
      ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`
      : url;
  }

  if (parsedUrl.hostname === 'docs.google.com') {
    const match = parsedUrl.pathname.match(/\/(document|spreadsheets|presentation|drawings)\/(?:u\/\d+\/)?d\/([^/]+)/);
    if (match) {
      const format = {
        document: 'pdf',
        spreadsheets: 'xlsx',
        presentation: 'pptx',
        drawings: 'png',
      }[match[1]];
      return `https://docs.google.com/${match[1]}/d/${encodeURIComponent(match[2])}/export?format=${format}`;
    }
  }

  return url;
}

export const GroomResourcesPage: React.FC = () => {
  const { groomResources, generalConfigLoadStatus } = useWeddings();
  const [selectedResourceId, setSelectedResourceId] = useState(
    () => new URLSearchParams(window.location.search).get('resource')
  );
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [emailCopyError, setEmailCopyError] = useState('');

  useEffect(() => {
    const handlePopState = () => {
      setSelectedResourceId(new URLSearchParams(window.location.search).get('resource'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const validResources = groomResources.flatMap<GroomPageResource>((resource) => {
    if (resource.kind === 'text') {
      return resource.content?.trim() ? [{ ...resource, href: '', isExternal: false }] : [];
    }
    try {
      const url = new URL(resource.link, window.location.origin);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
      return [{ ...resource, href: url.toString(), isExternal: url.origin !== window.location.origin }];
    } catch {
      return [];
    }
  });
  const resourceSections = [
    { kind: 'link' as const, title: 'קישורים ישירים', resources: validResources.filter((resource) => resource.kind === 'link') },
    {
      kind: 'download' as const,
      title: 'קבצים לצפייה',
      resources: validResources.filter((resource) => resource.kind === 'download' || resource.kind === 'text'),
    },
  ].filter((section) => section.resources.length > 0);
  const selectedResource = validResources.find((resource) => resource.id === selectedResourceId);

  if (generalConfigLoadStatus === 'loading') return null;

  const openResourcePage = (resource: GroomPageResource) => {
    const url = new URL(window.location.href);
    url.searchParams.set('resource', resource.id);
    window.history.pushState(
      { ...window.history.state, groomResourcePage: true },
      '',
      url.toString()
    );
    setSelectedResourceId(resource.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const returnToResources = () => {
    if (window.history.state?.groomResourcePage) {
      window.history.back();
      return;
    }
    setSelectedResourceId(null);
    updateDirectLinkParameters({ resource: null });
  };

  const copyEmail = async (email: string) => {
    setEmailCopyError('');
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      window.setTimeout(() => setCopiedEmail(null), 1800);
    } catch (error) {
      console.error('Failed to copy groom resource email:', error);
      setEmailCopyError('העתקת כתובת המייל נכשלה. אפשר לסמן ולהעתיק את הכתובת ידנית.');
    }
  };

  if (selectedResource) {
    return (
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6 lg:px-8" dir="rtl">
        <button
          type="button"
          onClick={returnToResources}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 transition hover:border-amber-500 hover:text-amber-900 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-200 dark:hover:text-amber-300"
        >
          <ArrowRight className="h-4 w-4" />
          חזרה לקבצים לצפייה
        </button>

        <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-[#141210]">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 p-5 dark:border-stone-800 sm:px-7">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-400">אזור חתנים · קבצים לצפייה</p>
              <h1 className="mt-1 truncate font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">
                {selectedResource.label}
              </h1>
            </div>
            {selectedResource.kind === 'download' && (
              <a
                href={getDownloadUrl(selectedResource.link)}
                download
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-amber-900"
              >
                <Download className="h-4 w-4" />
                הורדת הקובץ
              </a>
            )}
          </header>

          {selectedResource.kind === 'text' ? (
            <div className="mx-auto max-w-3xl px-5 py-8 text-base leading-8 text-stone-900 dark:text-stone-100 sm:px-10 sm:py-12">
              <article className="whitespace-pre-wrap">
                {renderTextWithLinks(selectedResource.content || '', copiedEmail, (email) => void copyEmail(email))}
              </article>
              {copiedEmail && (
                <p role="status" className="mt-4 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  כתובת המייל הועתקה.
                </p>
              )}
              {emailCopyError && (
                <p role="alert" className="mt-4 text-sm font-semibold text-red-700 dark:text-red-400">
                  {emailCopyError}
                </p>
              )}
            </div>
          ) : (
            <div className="h-[85vh] min-h-[70vh] w-full overflow-hidden">
              <iframe
                title={selectedResource.label}
                src={getPreviewUrl(selectedResource.link)}
                className="h-full min-h-full w-full origin-top scale-90 border-0 bg-white"
                allow="autoplay"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8" dir="rtl">
      <header className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-stone-900 via-amber-950 to-stone-900 p-6 text-white shadow-xl sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
          <FileText className="h-4 w-4" />
          <span>ישיבת רנה של תורה - כרמיאל</span>
        </div>
        <h1 className="font-serif text-3xl font-extrabold tracking-tight sm:text-4xl">אזור חתנים</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-300">
          קישורים, מסמכים וקבצים שימושיים לחתנים.
        </p>
      </header>

      {validResources.length ? (
        <div className="space-y-8">
          {resourceSections.map((section) => (
            <section key={section.kind} aria-labelledby={`groom-resources-${section.kind}`}>
              <h2 id={`groom-resources-${section.kind}`} className="mb-3 flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                {section.kind === 'download'
                  ? <Download className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                  : <Link2 className="h-5 w-5 text-amber-700 dark:text-amber-400" />}
                {section.title}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {section.resources.map((resource) => {
                  const isLink = resource.kind === 'link';
                  const Icon = isLink ? Link2 : resource.kind === 'download' ? Download : FileText;
                  const cardContent = (
                    <>
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-stone-900 transition-colors group-hover:text-amber-800 dark:text-stone-100 dark:group-hover:text-amber-300">
                          {resource.label}
                        </span>
                        <span className="mt-1 flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                          {isLink ? 'לפתיחת הקישור' : resource.kind === 'download' ? 'לצפייה בקובץ באתר' : 'לקריאת הדף'}
                          {isLink && resource.isExternal && <ExternalLink className="h-3 w-3" />}
                        </span>
                      </span>
                    </>
                  );
                  const cardClassName = 'group flex min-h-28 items-center gap-4 rounded-2xl border border-stone-200 bg-white p-5 text-right shadow-sm transition hover:border-amber-400 hover:shadow-md dark:border-stone-800 dark:bg-[#141210] dark:hover:border-amber-600';

                  return isLink ? (
                    <a
                      key={resource.id}
                      href={resource.href}
                      target={resource.isExternal ? '_blank' : undefined}
                      rel={resource.isExternal ? 'noopener noreferrer' : undefined}
                      className={cardClassName}
                    >
                      {cardContent}
                    </a>
                  ) : (
                    <button
                      key={resource.id}
                      type="button"
                      onClick={() => openResourcePage(resource)}
                      className={`${cardClassName} w-full`}
                    >
                      {cardContent}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600 dark:border-stone-800 dark:bg-[#141210] dark:text-stone-400">
          {generalConfigLoadStatus === 'error'
            ? 'טעינת המידע לאזור החתנים נכשלה. נסו לרענן את הדף.'
            : 'הקישורים והקבצים לחתנים יופיעו כאן לאחר שיוזנו במערכת הניהול.'}
        </div>
      )}

    </div>
  );
};
