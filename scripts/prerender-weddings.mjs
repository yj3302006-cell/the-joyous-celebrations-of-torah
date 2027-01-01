import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const config = JSON.parse(
  await readFile(resolve(projectRoot, 'firebase-applet-config.json'), 'utf8')
);
const databaseId = encodeURIComponent(config.firestoreDatabaseId || '(default)');
const snapshotMarker = '<!-- STATIC_WEDDINGS_SNAPSHOT -->';

async function loadCollection(collectionName) {
  const documents = [];
  let pageToken;

  do {
    const url = new URL(
      `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/${databaseId}/documents/${collectionName}`
    );
    url.searchParams.set('pageSize', '1000');
    url.searchParams.set('key', config.apiKey);
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const response = await fetch(url, {
      headers: { referer: 'https://torah-infused-weddings.web.app/' },
    });
    if (!response.ok) {
      throw new Error(`Failed to load ${collectionName} for static snapshot (HTTP ${response.status}).`);
    }

    const result = await response.json();
    documents.push(...(result.documents || []));
    pageToken = result.nextPageToken;
  } while (pageToken);

  return documents;
}

function getStringField(document, fieldName) {
  const value = document.fields?.[fieldName]?.stringValue;
  return typeof value === 'string' ? value.trim() : '';
}

function toSnapshotWedding(document) {
  const dateGregorian = getStringField(document, 'dateGregorian');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateGregorian)) return null;

  return {
    groomName: getStringField(document, 'groomName'),
    brideName: getStringField(document, 'brideName'),
    dateGregorian,
  };
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function renderWeddingList(weddings) {
  if (weddings.length === 0) return '<p>אין חתונות ברשימה זו כרגע.</p>';

  const items = weddings.map(({ groomName, brideName, dateGregorian }) => {
    const names = [groomName, brideName].filter(Boolean).map(escapeHtml).join(' עב״ג ');
    const description = names || 'פרטי החתונה יעודכנו';
    return `<li><time datetime="${dateGregorian}">${dateGregorian}</time> — ${description}</li>`;
  });

  return `<ol>${items.join('')}</ol>`;
}

const [activeDocuments, archivedDocuments] = await Promise.all([
  loadCollection('weddings'),
  loadCollection('archivedWeddings'),
]);
const activeWeddings = activeDocuments.map(toSnapshotWedding).filter(Boolean);
const archivedWeddings = archivedDocuments.map(toSnapshotWedding).filter(Boolean);
activeWeddings.sort((first, second) => first.dateGregorian.localeCompare(second.dateGregorian));
archivedWeddings.sort((first, second) => second.dateGregorian.localeCompare(first.dateGregorian));

const snapshot = `<noscript><style>#startup-splash { display: none !important; }</style></noscript>
<style>
  #seo-wedding-snapshot { max-width: 56rem; margin: 0 auto; padding: 2rem 1rem; color: #292524; font-family: sans-serif; line-height: 1.8; }
  #seo-wedding-snapshot h1, #seo-wedding-snapshot h2 { color: #78350f; }
  #seo-wedding-snapshot li { margin-block: .35rem; }
</style>
<section id="seo-wedding-snapshot" lang="he" dir="rtl">
    <h1>שמחות ישיבת רנה של תורה – כרמיאל</h1>
    <p>לוח החתונות והשמחות של הישיבה. באתר מופיעות ${activeWeddings.length} חתונות קרובות ו-${archivedWeddings.length} חתונות בארכיון.</p>
    <section>
      <h2>חתונות קרובות</h2>
      ${renderWeddingList(activeWeddings)}
    </section>
    <section>
      <h2>חתונות בארכיון</h2>
      ${renderWeddingList(archivedWeddings)}
    </section>
</section>`;
const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'חתונות קרובות – ישיבת רנה של תורה',
  numberOfItems: activeWeddings.length,
  itemListElement: activeWeddings.map((wedding, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item: {
      '@type': 'Event',
      name: [wedding.groomName, wedding.brideName].filter(Boolean).join(' עב״ג ') || 'חתונה',
      startDate: wedding.dateGregorian,
      eventStatus: 'https://schema.org/EventScheduled',
    },
  })),
};
const structuredDataScript = `<script type="application/ld+json">${JSON.stringify(structuredData)
  .replace(/</g, '\\u003c')
  .replace(/>/g, '\\u003e')
  .replace(/&/g, '\\u0026')}</script>`;

const builtIndexPath = resolve(projectRoot, 'dist/index.html');
let builtIndex = await readFile(builtIndexPath, 'utf8');
for (const [marker, replacement] of [
  [snapshotMarker, snapshot],
  ['<!-- STATIC_WEDDING_EVENTS_JSONLD -->', structuredDataScript],
]) {
  if (!builtIndex.includes(marker)) {
    throw new Error(`Static snapshot marker ${marker} was not found in dist/index.html.`);
  }
  builtIndex = builtIndex.replace(marker, replacement);
}

await writeFile(builtIndexPath, builtIndex, 'utf8');
console.log(`Generated static snapshot for ${activeWeddings.length} active and ${archivedWeddings.length} archived weddings.`);
