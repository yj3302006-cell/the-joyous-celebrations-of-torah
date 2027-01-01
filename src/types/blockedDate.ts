export interface BlockedDate {
  id: string;
  dateGregorian: string; // YYYY-MM-DD
  dateHebrew: string; // e.g. "כ״ג מרחשון תשפ״ז"
  dayOfWeekHebrew?: string; // e.g. "יום ראשון"
  title: string;
  note?: string; // optional extra information / instructions
  displayMode?: 'alert' | 'message';
  showHolidayAlongside?: boolean;
  createdAt: string;
}
