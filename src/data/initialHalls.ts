export interface HallPreset {
  id: string;
  name: string;
  city: string;
  address: string;
  wazeUrl?: string;
  mapsUrl?: string;
  notes?: string;
}

export const INITIAL_HALLS: HallPreset[] = [
  {
    id: 'hall-1',
    name: 'אולמי וגשל',
    city: 'בני ברק',
    address: 'האדמו״ר מנדבורנה 1',
    wazeUrl: 'https://waze.com/ul?q=אולמי+וגשל+בני+ברק',
    mapsUrl: 'https://maps.google.com/?q=אולמי+וגשל+בני+ברק',
  },
  {
    id: 'hall-2',
    name: 'היכלי מלכות',
    city: 'בני ברק',
    address: 'שלמה המלך 19',
    wazeUrl: 'https://waze.com/ul?q=היכלי+מלכות+בני+ברק',
    mapsUrl: 'https://maps.google.com/?q=היכלי+מלכות+בני+ברק',
  },
  {
    id: 'hall-3',
    name: 'ארמונות חן',
    city: 'בני ברק',
    address: 'עזרא 48',
    wazeUrl: 'https://waze.com/ul?q=ארמונות+חן+בני+ברק',
    mapsUrl: 'https://maps.google.com/?q=ארמונות+חן+בני+ברק',
  },
  {
    id: 'hall-4',
    name: 'אולמי בית ישראל',
    city: 'ירושלים',
    address: 'עזר יולדות 3',
    wazeUrl: 'https://waze.com/ul?q=אולמי+בית+ישראל+ירושלים',
    mapsUrl: 'https://maps.google.com/?q=אולמי+בית+ישראל+ירושלים',
  },
  {
    id: 'hall-5',
    name: 'שירת ירושלים',
    city: 'ירושלים',
    address: 'כנפי נשרים 64',
    wazeUrl: 'https://waze.com/ul?q=שירת+ירושלים',
    mapsUrl: 'https://maps.google.com/?q=שירת+ירושלים',
  },
  {
    id: 'hall-6',
    name: 'אולמי תמיר',
    city: 'ירושלים',
    address: 'שרי ישראל 3',
    wazeUrl: 'https://waze.com/ul?q=אולמי+תמיר+ירושלים',
    mapsUrl: 'https://maps.google.com/?q=אולמי+תמיר+ירושלים',
  },
  {
    id: 'hall-7',
    name: 'היכלי הפאר',
    city: 'בני ברק',
    address: 'סלנט 14',
    wazeUrl: 'https://waze.com/ul?q=היכלי+הפאר+בני+ברק',
    mapsUrl: 'https://maps.google.com/?q=היכלי+הפאר+בני+ברק',
  },
  {
    id: 'hall-8',
    name: 'אחוזת וגשל',
    city: 'בני ברק',
    address: 'עזרא 45',
    wazeUrl: 'https://waze.com/ul?q=אחוזת+וגשל+בני+ברק',
    mapsUrl: 'https://maps.google.com/?q=אחוזת+וגשל+בני+ברק',
  },
  {
    id: 'hall-9',
    name: 'גני דל וינו',
    city: 'פתח תקווה',
    address: 'הרב פינטו 20',
    wazeUrl: 'https://waze.com/ul?q=גני+דל+וינו+פתח+תקוה',
    mapsUrl: 'https://maps.google.com/?q=גני+דל+וינו+פתח+תקוה',
  },
  {
    id: 'hall-10',
    name: 'כינור דוד',
    city: 'בית שמש',
    address: 'יגאל אלון 1',
    wazeUrl: 'https://waze.com/ul?q=כינור+דוד+בית+שמש',
    mapsUrl: 'https://maps.google.com/?q=כינור+דוד+בית+שמש',
  },
  {
    id: 'hall-11',
    name: 'ארמונות פרידמן',
    city: 'אשדוד',
    address: 'הבושם 7',
    wazeUrl: 'https://waze.com/ul?q=ארמונות+פרידמן+אשדוד',
    mapsUrl: 'https://maps.google.com/?q=ארמונות+פרידמן+אשדוד',
  },
  {
    id: 'hall-12',
    name: 'קונקורד',
    city: 'בני ברק',
    address: 'ברוך הירש 14',
    wazeUrl: 'https://waze.com/ul?q=אולמי+קונקורד+בני+ברק',
    mapsUrl: 'https://maps.google.com/?q=אולמי+קונקורד+בני+ברק',
  },
];
