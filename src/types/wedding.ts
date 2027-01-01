export interface Wedding {
  id: string;
  groupIds?: string[];
  groupNames?: string[];
  weddingLabelIds?: string[];
  groomYeshiva?: string;
  groomTitle: string; // e.g., "החתן המופלג"
  groomName: string; // e.g., "ישראל מאיר לוין"
  groomShiur: string; // Legacy classification retained for migration
  groomCycle?: string; // Legacy classification retained for migration
  groomParentsTitle?: string; // תואר הורי החתן (ברירת מחדל: הר״ר)
  groomParentsHonorific?: string; // תואר לאחר שם אבי החתן (ברירת מחדל: שליט״א)
  groomParents: string; // e.g., "הר״ר יוסף חיים לוין שליט״א"
  groomCity: string;
  groomPhone?: string; // מספר טלפון החתן

  brideTitle: string; // e.g., "הכלה המהוללה תחי'"
  brideName: string; // e.g., "רחל לאה כהן"
  brideParentsTitle?: string; // תואר הורי הכלה (ברירת מחדל: הר״ר)
  brideParentsHonorific?: string; // תואר לאחר שם אבי הכלה (ברירת מחדל: שליט״א)
  brideParents: string; // e.g., "הר״ר אברהם ישעיהו כהן שליט״א"
  brideSeminar?: string; // e.g., "הסמינר החדש", "סמינר וולף"
  brideCity: string;

  dateGregorian: string; // YYYY-MM-DD
  dateHebrew: string; // e.g. "כ\"ז אלול תשפ\"ו"
  dayOfWeekHebrew: string; // e.g. "יום שני"

  receptionTime: string; // "18:30"

  hallName: string; // "אולמי וגשל"
  city: string; // "בני ברק"
  address: string; // "האדמו\"ר מנדבורנה 1"

  musicians?: string; // בעלי המנגנים (תזמורת, זמר, קלידן)

  wazeUrl?: string;
  mapsUrl?: string;

  notes?: string;
  createdAt: string;
}

export interface WeddingGroup {
  id: string;
  name: string;
  legacyNames: string[];
  textColor: string;
  backgroundColor: string;
  borderColor: string;
  borderEnabled: boolean;
  borderWidth: number;
}

export const DEFAULT_WEDDING_GROUP_STYLE = {
  textColor: '#78350f',
  backgroundColor: '#fef3c7',
  borderColor: '#f59e0b',
  borderEnabled: true,
  borderWidth: 1,
};

export interface WeddingLabel {
  id: string;
  name: string;
  textColor: string;
  backgroundColor: string;
  borderColor: string;
  borderEnabled: boolean;
  borderWidth: number;
}

export const DEFAULT_GROOM_YESHIVA = 'ישיבת רנה של תורה - כרמיאל';
