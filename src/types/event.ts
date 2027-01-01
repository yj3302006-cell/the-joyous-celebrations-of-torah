export interface GeneralEvent {
  id: string;
  title: string; // e.g., "שמחת בית השואבה המרכזית"
  category:
    | 'שמחות בבית רבותינו שליט״א'
    | 'שמחת בית השואבה'
    | 'מסיבת חנוכה'
    | 'משתה פורים'
    | 'מעמד סיום מסכת'
    | 'שבת התאחדות'
    | 'כנס בוגרים'
    | 'אחר';
  dateGregorian: string; // YYYY-MM-DD
  dateHebrew: string; // e.g., "ט״ו תשרי תשפ״ז"
  dayOfWeekHebrew: string; // e.g., "יום שלישי"
  time: string; // e.g., "21:00"
  location: string; // e.g., "היכל הישיבה - כרמיאל"
  address?: string;
  musicians?: string; // בעלי המנגנים / תזמורת
  description?: string; // פרטים נוספים, שעות הסעות וכו'
  mapsUrl?: string;
  wazeUrl?: string;
  createdAt: string;
}
