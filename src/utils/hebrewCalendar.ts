import { numberToHebrewDay, numberToHebrewYear } from './hebrewDate';

export interface CalendarDayInfo {
  dateIso: string; // YYYY-MM-DD
  hebrewDay: number; // 1..30
  hebrewDayStr: string; // א׳, י״ג, כ״ז...
  dayOfWeek: number; // 0 = Sunday (ראשון), 6 = Saturday (שבת)
  gregorianDay: number;
  gregorianMonth: number;
  gregorianYear: number;
  isFriday: boolean;
  isShabbat: boolean;
  isToday: boolean;
}

export interface HebrewMonthData {
  key: string; // e.g. "5787-מרחשון"
  year: number; // 5787
  yearHebrew: string; // תשפ״ז
  month: string; // מרחשון
  title: string; // מרחשון תשפ״ז
  gregorianRange: string; // e.g. אוקטובר - נובמבר 2026
  days: CalendarDayInfo[];
  firstDayOfWeek: number; // 0..6 for padding leading cells
}

export function getHebrewDateInfo(date: Date): { day: number; month: string; year: number } {
  try {
    const formatter = new Intl.DateTimeFormat('he-u-ca-hebrew', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    let day = 1;
    let month = '';
    let year = 5787;

    for (const p of parts) {
      if (p.type === 'day') {
        const val = parseInt(p.value, 10);
        if (!isNaN(val)) day = val;
      }
      if (p.type === 'month') {
        let m = p.value.trim().replace(/^ב/, '');
        if (m === 'חשוון' || m === 'מרחשוון' || m === 'מרחשון') m = 'מרחשון';
        if (m === 'סיוון' || m === 'סיון') m = 'סיון';
        month = m;
      }
      if (p.type === 'year') {
        const val = parseInt(p.value, 10);
        if (!isNaN(val)) year = val;
      }
    }
    return { day, month, year };
  } catch (e) {
    return { day: 1, month: 'אלול', year: 5786 };
  }
}

export function getHanukkahDayNumber(dateIso: string): number | null {
  const date = new Date(`${dateIso}T12:00:00`);
  const { year } = getHebrewDateInfo(date);

  for (let dayNumber = 1; dayNumber <= 8; dayNumber++) {
    const hanukkahStart = new Date(date);
    hanukkahStart.setDate(date.getDate() - dayNumber + 1);
    const startInfo = getHebrewDateInfo(hanukkahStart);
    const startMonth = startInfo.month.replace(/[\s״׳"']/g, '');

    if (startInfo.year === year && startMonth === 'כסלו' && startInfo.day === 25) {
      return dayNumber;
    }
  }

  return null;
}

export function getHebrewHolidayName(dateIso: string): string | null {
  const date = new Date(`${dateIso}T12:00:00`);
  const { day, month, year } = getHebrewDateInfo(date);
  const normalizedMonth = month.replace(/[\s״׳"']/g, '');

  if (normalizedMonth === 'תשרי') {
    if (day <= 2) return 'ראש השנה';
    if (day === 10) return 'יום הכיפורים';
    if (day === 15) return 'חג הסוכות';
    if (day >= 16 && day <= 21) return 'חול המועד סוכות';
    if (day === 22) return 'שמיני עצרת ושמחת תורה';
  }

  if (normalizedMonth === 'ניסן') {
    if (day === 15) return 'חג הפסח';
    if (day >= 16 && day <= 20) return 'חול המועד פסח';
    if (day === 21) return 'שביעי של פסח';
  }

  if (normalizedMonth === 'סיון' && day === 6) return 'חג השבועות';

  if (getHanukkahDayNumber(dateIso) !== null) return 'חנוכה';

  const isLeapHebrewYear = [0, 3, 6, 8, 11, 14, 17].includes(year % 19);
  if (normalizedMonth === 'אדרב' && day === 14) return 'פורים';
  if (normalizedMonth === 'אדרב' && day === 15) return 'שושן פורים';
  if (normalizedMonth === 'אדר' && !isLeapHebrewYear && day === 14) return 'פורים';
  if (normalizedMonth === 'אדר' && !isLeapHebrewYear && day === 15) return 'שושן פורים';

  return null;
}

export function isHebrewHoliday(dateIso: string): boolean {
  return getHebrewHolidayName(dateIso) !== null;
}

export function getHebrewFastDayName(dateIso: string): string | null {
  const date = new Date(`${dateIso}T12:00:00`);
  const { day, month, year } = getHebrewDateInfo(date);
  const normalizedMonth = month.replace(/[\s״׳"']/g, '');
  const weekday = date.getDay();
  const isLeapHebrewYear = [0, 3, 6, 8, 11, 14, 17].includes(year % 19);
  const nextDate = new Date(date);
  nextDate.setDate(date.getDate() + 1);
  const nextInfo = getHebrewDateInfo(nextDate);
  const twoDaysLater = new Date(date);
  twoDaysLater.setDate(date.getDate() + 2);
  const twoDaysLaterInfo = getHebrewDateInfo(twoDaysLater);
  const previousDate = new Date(date);
  previousDate.setDate(date.getDate() - 1);
  const previousInfo = getHebrewDateInfo(previousDate);

  if (
    (normalizedMonth === 'תשרי' && day === 3 && weekday !== 6) ||
    (normalizedMonth === 'תשרי' && day === 4 && weekday === 0 && previousInfo.day === 3)
  ) {
    return 'צום גדליה';
  }

  if (normalizedMonth === 'טבת' && day === 10) return 'עשרה בטבת';

  const adarMonth = isLeapHebrewYear ? 'אדרב' : 'אדר';
  if (
    normalizedMonth === adarMonth &&
    ((day === 13 && weekday !== 6) ||
    (day === 11 && weekday === 4 && nextInfo.day === 12 && twoDaysLaterInfo.day === 13))
  ) {
    return 'תענית אסתר';
  }

  if (
    (normalizedMonth === 'תמוז' && day === 17 && weekday !== 6) ||
    (normalizedMonth === 'תמוז' && day === 18 && weekday === 0 && previousInfo.day === 17)
  ) {
    return 'שבעה עשר בתמוז';
  }

  if (
    (normalizedMonth === 'אב' && day === 9 && weekday !== 6) ||
    (normalizedMonth === 'אב' && day === 10 && weekday === 0 && previousInfo.day === 9)
  ) {
    return 'תשעה באב';
  }

  if (
    (normalizedMonth === 'ניסן' && day === 14 && weekday !== 5 && weekday !== 6) ||
    (normalizedMonth === 'ניסן' && day === 13 && weekday === 4 && nextInfo.day === 14) ||
    (normalizedMonth === 'ניסן' && day === 12 && weekday === 4 &&
      twoDaysLaterInfo.day === 14)
  ) {
    return 'תענית בכורות';
  }

  if (normalizedMonth === 'תשרי' && day === 10) return 'יום הכיפורים — צום מלא';

  return null;
}

export interface GregorianDateInHebrewYear {
  dateGregorian: string;
  day: number;
  month: string;
}

export function getGregorianDatesInHebrewYear(year: number): GregorianDateInHebrewYear[] {
  const gregorianYear = year - 3761;
  const date = new Date(gregorianYear, 7, 1, 12, 0, 0);
  const end = new Date(gregorianYear + 1, 11, 31, 12, 0, 0);
  const dates: GregorianDateInHebrewYear[] = [];

  while (date <= end) {
    const info = getHebrewDateInfo(date);
    if (info.year === year) {
      dates.push({
        dateGregorian: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
        day: info.day,
        month: info.month,
      });
    }
    date.setDate(date.getDate() + 1);
  }

  return dates;
}

// Keep the original calendar history and at least five additional years past its former end.
export function generateHebrewMonths(): HebrewMonthData[] {
  const monthsMap: Record<string, HebrewMonthData> = {};
  const monthKeysOrder: string[] = [];

  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;

  // Start from Aug 1, 2026 (Menachem Av 5786) to cover all initial weddings
  const start = new Date(2026, 7, 1, 12, 0, 0);
  const formerEnd = new Date(start);
  formerEnd.setDate(formerEnd.getDate() + 520 - 1);
  formerEnd.setFullYear(formerEnd.getFullYear() + 5);

  const rollingEnd = new Date(today);
  rollingEnd.setHours(12, 0, 0, 0);
  rollingEnd.setFullYear(rollingEnd.getFullYear() + 5);
  const end = rollingEnd > formerEnd ? rollingEnd : formerEnd;
  const endHebrewYear = getHebrewDateInfo(end).year;
  let daysToEndOfHebrewYear = 0;
  while (
    getHebrewDateInfo(end).year === endHebrewYear &&
    daysToEndOfHebrewYear < 385
  ) {
    end.setDate(end.getDate() + 1);
    daysToEndOfHebrewYear++;
  }
  if (getHebrewDateInfo(end).year === endHebrewYear) {
    throw new Error(`Could not find the end of Hebrew year ${endHebrewYear}.`);
  }
  end.setDate(end.getDate() - 1);

  const cur = new Date(start);
  while (cur <= end) {
    const info = getHebrewDateInfo(cur);
    const key = `${info.year}-${info.month}`;

    if (!monthsMap[key]) {
      const yearHebrew = numberToHebrewYear(info.year);
      monthsMap[key] = {
        key,
        year: info.year,
        yearHebrew,
        month: info.month,
        title: `${info.month} ${yearHebrew}`,
        gregorianRange: '',
        days: [],
        firstDayOfWeek: cur.getDay(),
      };
      monthKeysOrder.push(key);
    }

    const iso = cur.toISOString().slice(0, 10);
    const dow = cur.getDay();

    monthsMap[key].days.push({
      dateIso: iso,
      hebrewDay: info.day,
      hebrewDayStr: numberToHebrewDay(info.day),
      dayOfWeek: dow,
      gregorianDay: cur.getDate(),
      gregorianMonth: cur.getMonth() + 1,
      gregorianYear: cur.getFullYear(),
      isFriday: dow === 5,
      isShabbat: dow === 6,
      isToday: iso === todayIso,
    });

    cur.setDate(cur.getDate() + 1);
  }

  // Format Gregorian range for each month
  const monthNamesHe = [
    'ינואר',
    'פברואר',
    'מרץ',
    'אפריל',
    'מאי',
    'יוני',
    'יולי',
    'אוגוסט',
    'ספטמבר',
    'אוקטובר',
    'נובמבר',
    'דצמבר',
  ];

  return monthKeysOrder.map((key) => {
    const m = monthsMap[key];
    if (m.days.length > 0) {
      const first = m.days[0];
      const last = m.days[m.days.length - 1];
      const m1 = monthNamesHe[first.gregorianMonth - 1];
      const m2 = monthNamesHe[last.gregorianMonth - 1];
      if (m1 === m2) {
        m.gregorianRange = `${m1} ${first.gregorianYear}`;
      } else {
        m.gregorianRange = `${m1} - ${m2} ${last.gregorianYear}`;
      }
      m.firstDayOfWeek = first.dayOfWeek;
    }
    return m;
  });
}
