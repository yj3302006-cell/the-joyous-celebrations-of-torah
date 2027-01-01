import { Wedding } from '../types/wedding';

// Mapping Hebrew Days of week
export const HEBREW_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';

export function getIsraelIsoDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ISRAEL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return year && month && day ? `${year}-${month}-${day}` : '';
}

export function formatWeddingLocation(wedding: Pick<Wedding, 'hallName' | 'city'>): string {
  const location = [wedding.hallName, wedding.city]
    .map((part) => part?.trim() || '')
    .filter(Boolean)
    .join(', ');
  return location || 'לא עודכן';
}

export function getHebrewDayOfWeek(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) {
    const fallback = new Date(dateStr);
    return `יום ${HEBREW_DAYS[fallback.getDay()] || 'ראשון'}`;
  }
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dayIndex = date.getUTCDay();
  return `יום ${HEBREW_DAYS[dayIndex]}`;
}

export function numberToHebrewDay(day: number): string {
  const days: Record<number, string> = {
    1: 'א׳',
    2: 'ב׳',
    3: 'ג׳',
    4: 'ד׳',
    5: 'ה׳',
    6: 'ו׳',
    7: 'ז׳',
    8: 'ח׳',
    9: 'ט׳',
    10: 'י׳',
    11: 'י״א',
    12: 'י״ב',
    13: 'י״ג',
    14: 'י״ד',
    15: 'ט״ו',
    16: 'ט״ז',
    17: 'י״ז',
    18: 'י״ח',
    19: 'י״ט',
    20: 'כ׳',
    21: 'כ״א',
    22: 'כ״ב',
    23: 'כ״ג',
    24: 'כ״ד',
    25: 'כ״ה',
    26: 'כ״ו',
    27: 'כ״ז',
    28: 'כ״ח',
    29: 'כ״ט',
    30: 'ל׳',
  };
  return days[day] || String(day);
}

export function numberToHebrewYear(year: number): string {
  // Known years for standard Jewish dates
  const knownYears: Record<number, string> = {
    5784: 'תשפ״ד',
    5785: 'תשפ״ה',
    5786: 'תשפ״ו',
    5787: 'תשפ״ז',
    5788: 'תשפ״ח',
    5789: 'תשפ״ט',
    5790: 'תש״צ',
    5791: 'תשצ״א',
    5792: 'תשצ״ב',
    5793: 'תשצ״ג',
    5794: 'תשצ״ד',
    5795: 'תשצ״ה',
    5796: 'תשצ״ו',
    5797: 'תשצ״ז',
    5798: 'תשצ״ח',
    5799: 'תשצ״ט',
    5800: 'ת״ת',
  };
  if (knownYears[year]) return knownYears[year];

  // Algorithmic Gematria for year (without thousands)
  let remainder = year % 1000;
  let res = '';

  // Hundreds
  while (remainder >= 400) { res += 'ת'; remainder -= 400; }
  if (remainder >= 300) { res += 'ש'; remainder -= 300; }
  if (remainder >= 200) { res += 'ר'; remainder -= 200; }
  if (remainder >= 100) { res += 'ק'; remainder -= 100; }

  // Special cases for 15, 16
  if (remainder === 15) {
    res += 'טו';
    remainder = 0;
  } else if (remainder === 16) {
    res += 'טז';
    remainder = 0;
  } else {
    // Tens
    const tensMap: Record<number, string> = {
      90: 'צ', 80: 'פ', 70: 'ע', 60: 'ס', 50: 'נ', 40: 'מ', 30: 'ל', 20: 'כ', 10: 'י',
    };
    const tens = Math.floor(remainder / 10) * 10;
    if (tens > 0 && tensMap[tens]) {
      res += tensMap[tens];
      remainder -= tens;
    }

    // Units
    const unitsMap: Record<number, string> = {
      9: 'ט', 8: 'ח', 7: 'ז', 6: 'ו', 5: 'ה', 4: 'ד', 3: 'ג', 2: 'ב', 1: 'א',
    };
    if (remainder > 0 && unitsMap[remainder]) {
      res += unitsMap[remainder];
    }
  }

  if (res.length > 1) {
    return res.slice(0, -1) + '״' + res.slice(-1);
  } else if (res.length === 1) {
    return res + '׳';
  }
  return String(year);
}

export function cleanHebrewMonth(monthStr: string): string {
  let m = monthStr.trim();

  // Strip prefix 'ב' if present (e.g. בכסלו -> כסלו, בתשרי -> תשרי, במרחשוון -> מרחשון)
  if (m.startsWith('ב') && m.length > 2) {
    m = m.substring(1);
  }

  // Normalize common Yeshivish month spellings
  if (m === 'מרחשוון' || m === 'חשוון' || m === 'מרחשון') return 'מרחשון';
  if (m === 'סיוון' || m === 'סיון') return 'סיון';
  return m;
}

// Convert Gregorian date (YYYY-MM-DD) to Hebrew date string formatted in traditional letters (e.g. "י״ג כסלו תשפ״ז")
export function approximateHebrewDate(gregorianDateStr: string): string {
  if (!gregorianDateStr) return '';
  const [y, m, d] = gregorianDateStr.split('-').map(Number);
  if (!y || !m || !d) return '';

  // Use midday to avoid any UTC timezone boundary shifts
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  try {
    const formatter = new Intl.DateTimeFormat('he-u-ca-hebrew', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: ISRAEL_TIME_ZONE,
    });

    const parts = formatter.formatToParts(date);
    let dayNum = 0;
    let monthName = '';
    let yearNum = 0;

    for (const part of parts) {
      if (part.type === 'day') {
        const parsed = parseInt(part.value, 10);
        if (!isNaN(parsed)) dayNum = parsed;
      } else if (part.type === 'month') {
        monthName = part.value;
      } else if (part.type === 'year') {
        const parsed = parseInt(part.value, 10);
        if (!isNaN(parsed)) yearNum = parsed;
      }
    }

    if (dayNum > 0 && monthName && yearNum > 0) {
      const hebDay = numberToHebrewDay(dayNum);
      const hebMonth = cleanHebrewMonth(monthName);
      const hebYear = numberToHebrewYear(yearNum);
      return `${hebDay} ${hebMonth} ${hebYear}`;
    }

    // Fallback if parts didn't return numeric day/year
    const formatted = formatter.format(date);
    // Replace any remaining English/Arabic digits if present
    return formatted;
  } catch (e) {
    return gregorianDateStr;
  }
}

// Ensure Hebrew date string doesn't contain Arabic numbers; if it does, recompute
export function sanitizeHebrewDateDisplay(dateHebrew: string, dateGregorian?: string): string {
  if (!dateHebrew) return dateGregorian ? approximateHebrewDate(dateGregorian) : '';
  // Check if string contains digits 0-9
  if (/\d/.test(dateHebrew) && dateGregorian) {
    return approximateHebrewDate(dateGregorian);
  }
  return dateHebrew;
}

// Format Gregorian date nicely in Hebrew
export function formatGregorianDateHe(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return date.toLocaleDateString('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: ISRAEL_TIME_ZONE,
  });
}

// Date status: Is the wedding today? How many days are left?
export function getWeddingTimingStatus(dateGregorian: string) {
  const [year, month, day] = dateGregorian.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = getIsraelIsoDate().split('-').map(Number);
  const today = Date.UTC(todayYear, todayMonth - 1, todayDay);
  const eventDay = Date.UTC(year, month - 1, day);
  const diffDays = Math.round((eventDay - today) / 86_400_000);

  return {
    isPast: diffDays < 0,
    isToday: diffDays === 0,
    diffDays,
  };
}

// Generate Google Calendar Link
export function createGoogleCalendarUrl(wedding: Wedding): string {
  const startDateStr = wedding.dateGregorian.replace(/-/g, '');
  const endDate = new Date(`${wedding.dateGregorian}T12:00:00`);
  endDate.setDate(endDate.getDate() + 1);
  const endDateStr = `${endDate.getFullYear()}${String(endDate.getMonth() + 1).padStart(2, '0')}${String(endDate.getDate()).padStart(2, '0')}`;

  const title = encodeURIComponent(`שמחת נישואי ${wedding.groomName} ני״ו עב"ג ${wedding.brideName} תחי׳ - רנה של תורה`);
  const details = encodeURIComponent(
    `קול ששון וקול שמחה!\nחתונה של החתן המופלג ${wedding.groomName} ני״ו (${wedding.groupNames?.join(', ') || 'לא שויך לקבוצה'}) עב"ג ${wedding.brideName} תחי׳.\nאולם: ${formatWeddingLocation(wedding)}.\n${wedding.groomPhone ? `טלפון החתן: ${wedding.groomPhone}\n` : ''}${wedding.musicians ? `בעלי המנגנים: ${wedding.musicians}\n` : ''}`
  );
  const location = encodeURIComponent(
    [formatWeddingLocation(wedding), wedding.address].filter(Boolean).join(', ')
  );

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startDateStr}/${endDateStr}&details=${details}&location=${location}`;
}

// Generate ICS File Download for any Calendar app (Outlook, Apple Calendar)
export function downloadIcsFile(wedding: Wedding): void {
  const startDateStr = wedding.dateGregorian.replace(/-/g, '');
  const endDate = new Date(`${wedding.dateGregorian}T12:00:00`);
  endDate.setDate(endDate.getDate() + 1);
  const endDateStr = `${endDate.getFullYear()}${String(endDate.getMonth() + 1).padStart(2, '0')}${String(endDate.getDate()).padStart(2, '0')}`;

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rina Shel Torah Simchas//HE',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `SUMMARY:שמחת נישואי ${wedding.groomName} ני״ו עב"ג ${wedding.brideName} תחי׳ - רנה של תורה`,
    `DESCRIPTION:קול ששון וקול שמחה! חתונת החתן המופלג ${wedding.groomName} ני״ו (${wedding.groupNames?.join(', ') || 'לא שויך לקבוצה'}) עב"ג ${wedding.brideName} תחי׳. אולם: ${formatWeddingLocation(wedding)}.`,
    `LOCATION:${[formatWeddingLocation(wedding), wedding.address].filter(Boolean).join(', ')}`,
    `DTSTART;VALUE=DATE:${startDateStr}`,
    `DTEND;VALUE=DATE:${endDateStr}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `חתונה-${wedding.groomName.replace(/\s+/g, '_')}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Format father name with title prefix (בן / בת) and always append שליט״א
export function formatFatherDisplay(
  name: string | undefined,
  prefix: 'בן' | 'בת',
  customTitle?: string,
  honorific?: string
): string {
  if (!name || !name.trim()) return '';
  let clean = name.trim();

  // Strip existing 'בן ' or 'בת ' if already present
  if (clean.startsWith('בן ') || clean.startsWith('בת ')) {
    clean = clean.substring(3).trim();
  }

  // Determine title to use (default: הר״ר)
  const title = (customTitle && customTitle.trim()) ? customTitle.trim() : 'הר״ר';

  // Common titles to strip from raw name if user typed them in
  const prefixPatterns = [
    /^הר״ר\s+/,
    /^הר"ר\s+/,
    /^הרה״ג\s+ר׳\s+/,
    /^הרה״ג\s+ר\'\s+/,
    /^הרה״ג\s+/,
    /^הרה״ח\s+ר׳\s+/,
    /^הרה״ח\s+/,
    /^ר׳\s+/,
    /^ר\'\s+/,
    /^הרב\s+/,
  ];
  for (const pat of prefixPatterns) {
    clean = clean.replace(pat, '');
  }

  // Strip existing שליט״א suffix if present so we can standardize
  clean = clean.replace(/\s*(שליט״א|שליט"א|שליט'א)\s*$/g, '').trim();

  const suffix = honorific === undefined ? 'שליט״א' : honorific.trim();
  if (suffix && clean.endsWith(suffix)) {
    clean = clean.slice(0, -suffix.length).trim();
  }
  return `${prefix} ${title} ${clean}${suffix ? ` ${suffix}` : ''}`;
}

// Clean bride title so תחי׳ is never duplicated above and below the name
export function formatBrideTitle(title?: string): string {
  if (!title) return 'הכלה המהוללה';
  const clean = title.replace(/\s*(תחי[׳'״"]*|שתחי[׳'״"]*)\s*$/g, '').trim();
  return clean || 'הכלה המהוללה';
}
