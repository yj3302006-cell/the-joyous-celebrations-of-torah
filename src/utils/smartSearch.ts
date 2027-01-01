import { Wedding } from '../types/wedding';

// Normalize Hebrew words by removing gershayim, geresh, quotes, hyphens, and standardizing common spellings
export function normalizeHebrew(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/["'״׳`־\-–—]/g, '') // remove quotation marks & hyphens
    // Normalize prefixes on month names (e.g. בחשוון, במרחשון, בכסלו)
    .replace(/\bב(תשרי|מרחשוון|מרחשון|חשוון|חשון|כסלו|טבת|שבט|אדר|ניסן|אייר|איר|סיוון|סיון|תמוז|אב|אלול)\b/g, '$1')
    .replace(/מרחשוון|מרחשון|חשוון/g, 'חשון')
    .replace(/סיוון/g, 'סיון')
    .replace(/אייר/g, 'איר')
    .replace(/מנחם אב/g, 'אב')
    .replace(/\bבשנת\b|\bשנת\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Gregorian month names in Hebrew
const GREG_MONTHS_HE: Record<number, string[]> = {
  1: ['ינואר'],
  2: ['פברואר'],
  3: ['מרץ', 'מרס'],
  4: ['אפריל'],
  5: ['מאי'],
  6: ['יוני'],
  7: ['יולי'],
  8: ['אוגוסט'],
  9: ['ספטמבר'],
  10: ['אוקטובר'],
  11: ['נובמבר'],
  12: ['דצמבר'],
};

export interface ParsedGregorianQuery {
  day?: number;
  month?: number;
  year?: number;
}

// Parse Gregorian date patterns like 28.11, 28/11, 28-11, 28.11.2026, 2026-11-28, 28 בנובמבר, ב-28.11
export function parseGregorianDateQuery(query: string): ParsedGregorianQuery | null {
  if (!query) return null;
  // Clean query and strip leading prefix 'ב-', 'ה-', 'ב', 'ה'
  let q = query.trim().replace(/^(?:ב-|ה-|ב|ה)/, '').trim().replace(/[.,;:]$/, '');

  // Pattern: 28.11 or 28/11 or 28-11 with optional year .2026 or .26
  const dmyMatch = q.match(/^(\d{1,2})[./\-](\d{1,2})(?:[./\-](\d{2,4}))?$/);
  if (dmyMatch) {
    const p1 = parseInt(dmyMatch[1], 10);
    const p2 = parseInt(dmyMatch[2], 10);
    let yr = dmyMatch[3] ? parseInt(dmyMatch[3], 10) : undefined;
    if (yr && yr < 100) yr += 2000;

    // Usually day.month (e.g. 28.11)
    if (p1 <= 31 && p2 <= 12) {
      return { day: p1, month: p2, year: yr };
    }
    // Alternatively month.day (e.g. 11.28)
    if (p1 <= 12 && p2 <= 31) {
      return { day: p2, month: p1, year: yr };
    }
  }

  // Pattern: 2026-11-28
  const ymdMatch = q.match(/^(\d{4})[./\-](\d{1,2})[./\-](\d{1,2})$/);
  if (ymdMatch) {
    return {
      year: parseInt(ymdMatch[1], 10),
      month: parseInt(ymdMatch[2], 10),
      day: parseInt(ymdMatch[3], 10),
    };
  }

  // Pattern: 28 בנובמבר or 28 נובמבר
  const textMonthMatch = q.match(/^(\d{1,2})\s+(?:ב)?([א-ת]+)(?:\s+(\d{4}))?$/);
  if (textMonthMatch) {
    const day = parseInt(textMonthMatch[1], 10);
    const monthWord = textMonthMatch[2];
    const year = textMonthMatch[3] ? parseInt(textMonthMatch[3], 10) : undefined;
    for (const [mNum, names] of Object.entries(GREG_MONTHS_HE)) {
      if (names.some((n) => monthWord.includes(n) || n.includes(monthWord))) {
        return { day, month: parseInt(mNum, 10), year };
      }
    }
  }

  return null;
}

// Check if a wedding matches a Gregorian date query
export function matchesGregorianDate(dateIso: string, parsed: ParsedGregorianQuery): boolean {
  if (!dateIso) return false;
  const parts = dateIso.split('-');
  if (parts.length < 3) return false;

  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);

  if (parsed.day !== undefined && parsed.day !== d) return false;
  if (parsed.month !== undefined && parsed.month !== m) return false;
  if (parsed.year !== undefined && parsed.year !== y) return false;

  return true;
}

export const HEB_DAYS_MAP: Record<number, string> = {
  1: 'א', 2: 'ב', 3: 'ג', 4: 'ד', 5: 'ה', 6: 'ו', 7: 'ז', 8: 'ח', 9: 'ט', 10: 'י',
  11: 'יא', 12: 'יב', 13: 'יג', 14: 'יד', 15: 'טו', 16: 'טז', 17: 'יז', 18: 'יח', 19: 'יט', 20: 'כ',
  21: 'כא', 22: 'כב', 23: 'כג', 24: 'כד', 25: 'כה', 26: 'כו', 27: 'כז', 28: 'כח', 29: 'כט', 30: 'ל',
};

export const HEB_LETTERS_TO_NUM: Record<string, number> = Object.fromEntries(
  Object.entries(HEB_DAYS_MAP).map(([num, str]) => [str, parseInt(num, 10)])
);

export const HEB_MONTHS_LIST = [
  'תשרי',
  'חשון',
  'כסלו',
  'טבת',
  'שבט',
  'אדר',
  'אדר א',
  'אדר ב',
  'ניסן',
  'איר',
  'סיון',
  'תמוז',
  'אב',
  'אלול',
];

export const HEB_YEARS_MAP: Record<string, number> = {
  תשפד: 5784,
  תשפה: 5785,
  תשפו: 5786,
  תשפז: 5787,
  תשפח: 5788,
  תשפט: 5789,
  תשצ: 5790,
  תשצא: 5791,
};

export interface ParsedHebrewQuery {
  day?: number;
  month?: string; // normalized, e.g. 'חשון', 'כסלו', 'אלול'
  year?: number; // 5787 etc.
}

// Parse smart Hebrew date query: e.g. "כג חשוון תשפז", "כ\"ג חשון", "23 מרחשוון", "כז אלול", "תשפ״ז"
export function parseHebrewDateQuery(query: string): ParsedHebrewQuery | null {
  if (!query) return null;
  const norm = normalizeHebrew(query);
  if (!norm) return null;

  const tokens = norm.split(' ').filter(Boolean);
  if (tokens.length === 0) return null;

  let day: number | undefined;
  let month: string | undefined;
  let year: number | undefined;

  for (const token of tokens) {
    // Strip leading prefix 'ב' if present (e.g. בכג, בחשון)
    const raw = token;
    const stripped = token.startsWith('ב') && token.length > 2 ? token.slice(1) : token;

    // Check year
    if (HEB_YEARS_MAP[raw]) {
      year = HEB_YEARS_MAP[raw];
      continue;
    }
    if (HEB_YEARS_MAP[stripped]) {
      year = HEB_YEARS_MAP[stripped];
      continue;
    }
    if (/^\d{4}$/.test(raw)) {
      const yrNum = parseInt(raw, 10);
      if (yrNum >= 5780 && yrNum <= 5800) {
        year = yrNum;
        continue;
      }
    }

    // Check month
    const foundMonth = HEB_MONTHS_LIST.find((m) => raw === m || stripped === m);
    if (foundMonth) {
      month = foundMonth;
      continue;
    }

    // Check day (numeric 1..30)
    if (/^\d{1,2}$/.test(raw)) {
      const dNum = parseInt(raw, 10);
      if (dNum >= 1 && dNum <= 30) {
        day = dNum;
        continue;
      }
    }

    // Check day (Hebrew letters e.g. כג, כז, א, טו)
    if (HEB_LETTERS_TO_NUM[raw]) {
      day = HEB_LETTERS_TO_NUM[raw];
      continue;
    }
    if (HEB_LETTERS_TO_NUM[stripped]) {
      day = HEB_LETTERS_TO_NUM[stripped];
      continue;
    }
  }

  if (day !== undefined || month !== undefined || year !== undefined) {
    return { day, month, year };
  }

  return null;
}

// Check if a Hebrew date string matches a Hebrew date query
export function matchesHebrewDate(dateHebrew: string, query: string): boolean {
  if (!dateHebrew || !query) return false;

  const normTarget = normalizeHebrew(dateHebrew);
  let normQuery = normalizeHebrew(query);

  // If query contains digits 1..30 (e.g. "23 חשוון"), convert to Hebrew letters ("כג חשון")
  normQuery = normQuery.replace(/\b([1-9]|[12][0-9]|30)\b/g, (match) => {
    const num = parseInt(match, 10);
    return HEB_DAYS_MAP[num] || match;
  });

  if (normTarget.includes(normQuery)) return true;

  // Split into tokens: e.g. "כג", "חשון", "תשפז"
  const tokens = normQuery.split(' ').filter((t) => t.length > 0);
  if (tokens.length === 0) return false;

  // All tokens must be present in the target string
  return tokens.every((token) => {
    const raw = token;
    const stripped = token.startsWith('ב') && token.length > 2 ? token.slice(1) : token;
    return normTarget.includes(raw) || normTarget.includes(stripped);
  });
}

// Smart search for weddings across all fields including smart Hebrew & Gregorian dates
export function matchesWeddingSearch(wedding: Wedding, query: string): boolean {
  const q = query.trim();
  if (!q) return true;

  // 1. Check Gregorian date match (e.g. 28.11 or 28/11 or 2026-11-28 or 28 בנובמבר)
  const parsedGreg = parseGregorianDateQuery(q);
  if (parsedGreg && matchesGregorianDate(wedding.dateGregorian, parsedGreg)) {
    return true;
  }

  // 2. Check Hebrew date match (e.g. "כג חשוון תשפז", "כ״ז אלול", "תשפ״ו", "אלול")
  if (matchesHebrewDate(wedding.dateHebrew, q)) {
    return true;
  }

  // 2b. Check parsed Hebrew date query against wedding Hebrew date
  const parsedHeb = parseHebrewDateQuery(q);
  if (parsedHeb) {
    const normWedHeb = normalizeHebrew(wedding.dateHebrew);
    let allPartsMatch = true;

    if (parsedHeb.day !== undefined) {
      const dayLetter = HEB_DAYS_MAP[parsedHeb.day];
      if (!normWedHeb.includes(dayLetter)) {
        allPartsMatch = false;
      }
    }
    if (parsedHeb.month !== undefined) {
      if (!normWedHeb.includes(parsedHeb.month)) {
        allPartsMatch = false;
      }
    }
    if (parsedHeb.year !== undefined) {
      const yrKey = Object.entries(HEB_YEARS_MAP).find(([, yr]) => yr === parsedHeb.year)?.[0];
      if (yrKey && !normWedHeb.includes(yrKey)) {
        allPartsMatch = false;
      }
    }

    if (allPartsMatch) {
      return true;
    }
  }

  // 3. Normalized query words search across all wedding fields
  const normQ = normalizeHebrew(q);
  const fields = [
    wedding.groomName,
    wedding.groomTitle,
    wedding.groomParents,
    wedding.groupNames?.join(' '),
    wedding.groomYeshiva,
    wedding.groomCity,
    wedding.groomPhone,
    wedding.brideName,
    wedding.brideTitle,
    wedding.brideParents,
    wedding.brideSeminar,
    wedding.brideCity,
    wedding.hallName,
    wedding.city,
    wedding.address,
    wedding.musicians,
    wedding.notes,
    wedding.dayOfWeekHebrew,
    wedding.dateHebrew,
    wedding.dateGregorian,
  ]
    .filter(Boolean)
    .join(' ');

  const normFields = normalizeHebrew(fields);

  // Exact normalized substring match
  if (normFields.includes(normQ)) return true;

  // Multiple words: e.g. "היכלי מלכות בני ברק" or "לוין כרמיאל"
  const words = normQ.split(' ').filter((w) => w.length > 1);
  if (words.length > 1 && words.every((w) => normFields.includes(w))) {
    return true;
  }

  // Also check raw non-hebrew (e.g. phone numbers or english)
  const lowQ = q.toLowerCase();
  const rawFields = fields.toLowerCase();
  return rawFields.includes(lowQ);
}
