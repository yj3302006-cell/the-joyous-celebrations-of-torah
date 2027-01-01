import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  FileText,
  X,
  Mail,
  Printer,
  Calendar,
  Lock,
  HeartHandshake,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

export type LegalModalType = 'privacy' | 'terms';

interface LegalModalProps {
  initialType?: LegalModalType;
  isOpen: boolean;
  onClose: () => void;
  onOpenFeedback?: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  initialType = 'privacy',
  isOpen,
  onClose,
  onOpenFeedback,
}) => {
  const [activeTab, setActiveTab] = useState<LegalModalType>(initialType);

  useEffect(() => {
    setActiveTab(initialType);
  }, [initialType]);

  // Keep the page behind the legal dialog from scrolling.
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className="relative bg-white dark:bg-[#141210] w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 flex flex-col overflow-hidden text-stone-800 dark:text-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header with Navigation Tabs and Close Button */}
        <div className="sticky top-0 z-20 bg-stone-900 text-stone-100 px-5 sm:px-8 py-4 border-b border-amber-900/40 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
              {activeTab === 'privacy' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2
                id="legal-modal-title"
                className="text-lg sm:text-xl font-serif font-bold text-amber-100"
              >
                {activeTab === 'privacy' ? 'מדיניות פרטיות ואבטחת מידע' : 'תנאי שימוש באתר'}
              </h2>
              <p className="text-xs text-stone-400 font-serif">
                לוח השמחות והחתונות • ישיבת רנה של תורה - כרמיאל
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Switch Tabs */}
            <div className="flex items-center bg-stone-800/90 rounded-xl p-1 border border-stone-700">
              <button
                type="button"
                onClick={() => setActiveTab('privacy')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'privacy'
                    ? 'bg-amber-600 text-white font-bold shadow-xs'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                מדיניות פרטיות
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('terms')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'terms'
                    ? 'bg-amber-600 text-white font-bold shadow-xs'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                תנאי שימוש
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              title="הדפסת המסמך"
              className="p-2 rounded-xl text-stone-300 hover:text-amber-300 hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="סגירה"
              aria-label="סגירה"
              className="p-2 rounded-xl text-stone-300 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6 text-sm leading-relaxed font-sans">
          {activeTab === 'privacy' ? (
            /* =================== PRIVACY POLICY =================== */
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  עודכן לאחרונה: 19 בנובמבר 2026
                </div>
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  1. מבוא ומטרת האתר
                </h3>
                <p>
                  אתר זה (״לוח שמחות וחתונות - ישיבת רנה של תורה כרמיאל״) הוקם לתועלת תלמידי ובוגרי הישיבה, על מנת לרכז את מועדי השמחות, פרטי החתונות, מעמדי הסיומים והאירועים התורניים בישיבה, וכדי לאפשר לציבור להשתתף באירועי הישיבה.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  2. איזה מידע נאסף ומוצג באתר?
                </h3>
                <ul className="list-disc list-inside space-y-1.5 pr-2">
                  <li>
                    <strong>פרטי שמחות פומביים:</strong> שמות החתן והכלה, שמות ותארי ההורים, קבוצות שיוך, סמינר/מוסד, מיקום האולם, עיר, כתובת – כפי שנמסרו מרצון ע״י התלמידים/הבוגרים.
                  </li>
                  <li>
                    <strong>אימות מנהלים באמצעות Google Sign-In בלבד:</strong> הכניסה לאזור הניהול מתבצעת אך ורק דרך אימות Google מאובטח. המערכת מקבלת מ-Google אך ורק את כתובת הדוא״ל, השם המוצג, מזהה המשתמש (UID) ותמונת הפרופיל של המנהל לצורך אימות הרשאות. אין כל שמירה של סיסמאות או קודים סודיים באתר.
                  </li>
                  <li>
                    <strong>פניות ומשובים:</strong> בעת שליחת הודעה או עדכון דרך טופס המשוב באתר, נשמרים פרטי ההודעה, השם וכתובת הדוא״ל החובה שמסר השולח; מספר טלפון הוא אופציונלי. הפרטים משמשים למענה ולעדכון פרטי השמחה.
                  </li>
                  <li>
                    <strong>מענה לפניות:</strong> מנהלי תוכן מורשים יכולים להשיב לפנייה בדוא״ל. התשובה נשלחת לכתובת שהפונה מסר ונשמרת ברשומת הפנייה לצורך תיעוד.
                  </li>
                  <li>
                    <strong>הרשמה לצינתוקים:</strong> הרשמה חדשה אינה זמינה כרגע. מספר טלפון שנרשם בעבר נשמר בהתאם להסכמה שניתנה וניתן להסירו דרך חלונית ההרשמה או באמצעות פנייה למנהלים. מספרי הטלפון זמינים למנהלי המערכת בלבד.
                  </li>
                  <li>
                    <strong>עדכוני חתונות במייל:</strong> השם, כתובת הדוא״ל, הקטגוריות והעדפת יום ושעת השליחה נשמרים בגיליון Google Sheets פרטי כל עוד ההרשמה פעילה; מנהלים מורשים יכולים לצפות ברשימה, להוריד את כתובות הדוא״ל לקובץ ולשלוח לכל הנרשמים הפעילים הודעה ידנית שאינה מסוננת לפי קטגוריה. לאחר הרשמה או עדכון פרטים נשלח לכתובת שנמסרה מייל אישור הכולל את פרטי ההרשמה וקישור להסרה. בעת הסרה שורת ההרשמה נמחקת. הסרה מחלונית האתר גם מסירה את פרטי ההרשמה ואסימון ההסרה מהדפדפן; הסרה בקישור שבמייל אינה יכולה לנקות נתונים מקומיים בדפדפן. לא נשמר יומן קבוע של נמענים או תוכן מיילים; סמני מסירה זמניים נשמרים ב-Script Properties ונמחקים לאחר שחלון המסירה הרלוונטי חלף. קובצי PNG של הכרטיסיות נשמרים בתיקיית Google Drive פרטית של חשבון המערכת, מתעדכנים עם עריכת חתונה ומועברים לאשפה בעת מחיקת חתונה; הם נמחקים לצמיתות רק לאחר שכל המנויים המתאימים לאותה חתונה קיבלו את המייל. הכרטיסייה באתר נשארת זמינה. Google Apps Script עשוי לשמור פרטי הרצות ותקלות בלשונית Executions לפי מדיניות הפלטפורמה. ההרשמה נעשית בהסכמה, וניתן להסיר אותה בכל עת באמצעות הקישור שבמייל או מחלונית ההרשמה.
                  </li>
                  <li>
                    <strong>הקלטות טלפוניות:</strong> בעת יצירת הקלטה בשרת או בקשת תצוגת קול מהשרת, פרטי החתונה הציבוריים מועברים ל-Google Cloud Text-to-Speech להפקת קול. השמעה מקומית בדפדפן משתמשת בקול המותקן במכשיר ואינה שולחת את פרטי החתונה לשירות זה. קובץ השמע מועלה לתיקיית השלוחה בימות המשיח רק בעת בחירה ביצירה והעלאה. מנהלי המערכת יכולים להאזין לקובצי השמע שבתיקייה דרך ממשק הניהול.
                  </li>
                  <li>
                    <strong>העדפות ופרטי הרשמה מקומיים:</strong> האתר שומר בהתקן המקומי (LocalStorage) הגדרות תצוגה כגון מצב לילה ונגישות, ובמכשיר שבו בוצעה הרשמה למייל גם את פרטי ההרשמה ואסימון ההסרה. המידע המקומי אינו משמש למעקב אחר פעילות.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  3. אופן השימוש במידע
                </h3>
                <p>
                  המידע משמש אך ורק למטרות הבאות:
                </p>
                <ul className="list-disc list-inside space-y-1 pr-2">
                  <li>הצגת לוח שמחות עדכני ומדויק באתר ובממשק לוח השנה העברי.</li>
                  <li>הפקת כרטיסי ברכה ושלטי שמחה מעוצבים להדפסה ולשליחה.</li>
                  <li>יצירת קישורי ניווט לאולמות (Waze, Google Maps, Moovit) והוספה ליומן האישי (Google Calendar).</li>
                  <li>יצירת קשר עם החתן במקרה הצורך לבירור פרטים.</li>
                  <li>שליחת צינתוק על חתונה ביום קיומה למי שנרשם לכך והסכים במפורש.</li>
                  <li>שליחת כרטיסיות חתונה בדוא״ל ביום החתונה, יום קודם או יומיים קודם, בשעה שבחרו הנרשמים לקבוצות המתאימות.</li>
                  <li>שליחת הודעה ידנית בדוא״ל לכל הנרשמים הפעילים, ללא תלות בקטגוריות שבחרו.</li>
                  <li>שליחת דוגמת מייל למנהל המחובר בלבד לצורך בדיקת תבנית וכרטיסיית חתונה.</li>
                </ul>
                <p className="font-semibold text-amber-900 dark:text-amber-300">
                  המידע באתר אינו נמכר או מושכר. מספרי טלפון של נרשמים מועברים לימות המשיח לצורך הצינתוק שהמשתמש הסכים לקבל. פרטי מנויי המייל והעדפות המשלוח נשמרים בגיליון פרטי רק בזמן שההרשמה פעילה; שורת ההרשמה נמחקת בעת הסרה. אין יומן דיוור קבוע; סמני מסירה זמניים נשמרים ב-Script Properties ונמחקים לאחר שחלון המסירה הרלוונטי חלף. האתר יוצר את תמונת הכרטיסייה בקוד ההורדה ושומר עותק בתיקיית Google Drive פרטית של חשבון המערכת לצורך צירופה למייל; אין שימוש ב-Firebase Storage או בשירות רינדור תמונות בתשלום. דוגמת בדיקה נשלחת למנהל המחובר בלבד. תשובות לפניות נשלחות באמצעות Gmail לכתובת שמסר הפונה, וכוללות את תוכן הפנייה המקורית כדי להציג את ההקשר; התשובה נשמרת ברשומת הפנייה. פרטי חתונה מועברים ל-Google Cloud Text-to-Speech רק בעת יצירת הקלטה בשרת או בקשת תצוגת קול מהשרת. ההשמעה המקומית בדפדפן אינה שולחת את פרטי החתונה לשירות חיצוני, והקלטה מועברת לימות המשיח רק בעת בחירה בהעלאה.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  4. אבטחת מידע ותשתיות ענן
                </h3>
                <p>
                  מאגר הנתונים של האתר מאוחסן על גבי שרתי Google Cloud / Firebase Firestore בעלי תקני אבטחה בינלאומיים מחמירים. כל התקשורת עם האתר מוצפנת בפרוטוקול HTTPS/SSL. הגישה לשינוי, מחיקה או עריכת נתונים מוגנת ברמת כללי אבטחה של Firestore (Security Rules) ומורשית אך ורק לחשבונות Google המורשים כמנהלי האתר.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  5. הזכות לעיון, תיקון או מחיקת פרטים מיידית
                </h3>
                <p>
                  פרטיותכם ושמחתכם חשובים לנו ביותר. כל בעל שמחה, חתן, כלה או בן משפחה שפרטיהם מופיעים באתר, זכאים בכל עת לפנות ולבקש:
                </p>
                <ul className="list-disc list-inside space-y-1 pr-2">
                  <li>תיקון פרטים שגויים או חסרים (כגון שמות, תארים, שעות, אולם).</li>
                  <li>הסרת מספרי טלפון או פרטים מזהים מסוימים.</li>
                  <li>מחיקה מלאה ומיידית של כרטיסיית השמחה מלוח האירועים.</li>
                </ul>
                <p className="mt-2">
                  פניות אלו מטופלות בעדיפות עליונה ובמהירות האפשרית. ניתן לפנות בדוא״ל המערכת:{' '}
                  <a
                    href="mailto:simchaupdates.net@gmail.com"
                    className="font-mono font-bold text-amber-800 dark:text-amber-400 underline"
                  >
                    simchaupdates.net@gmail.com
                  </a>{' '}
                  או באמצעות כפתור המשוב באתר.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  6. שינויים במדיניות הפרטיות
                </h3>
                <p>
                  הנהלת האתר שומרת לעצמה את הזכות לעדכן מסמך זה מעת לעת בהתאם לשינויים טכנולוגיים או משפטיים. השינויים ייכנסו לתוקף מיד עם פרסומם בדף זה.
                </p>
              </div>
            </div>
          ) : (
            /* =================== TERMS OF USE =================== */
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  עודכן לאחרונה: 17 בנובמבר 2026
                </div>
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  1. הסכמה לתנאים ומטרת השירות
                </h3>
                <p>
                  ברוכים הבאים ללוח השמחות של ישיבת רנה של תורה - כרמיאל. האתר מספק פלטפורמה קהילתית ייעודית לתלמידי הישיבה ובוגריה, לריכוז מועדי שמחות הנישואין ואירועים תורניים. הגלישה והשימוש באתר כפופים להוראות מסמך זה.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  2. אחריות ודיוק המידע (אי-אחריות לשינויי הרגע האחרון)
                </h3>
                <p>
                  פרטי השמחות באתר מועלים בהתבסס על מידע שנמסר להנהלת האתר, ע״י תלמידי/בוגרי הישיבה.
                </p>
                <ul className="list-disc list-inside space-y-1.5 pr-2">
                  <li>
                    הנהלת האתר משקיעה מאמצים רבים להבטיח את אמינות ודיוק הנתונים (תאריכים עבריים ולועזיים ומיקומי אולמות).
                  </li>
                  <li>
                    עם זאת, ייתכנו שינויים של הרגע האחרון (במיקום וכדומה) או שגיאות סופר שאינן בשליטת הנהלת האתר.
                  </li>
                  <li>
                    האתר אינו נושא באחריות על נזק ישיר או עקיף שייגרם כתוצאה מהסתמכות על מידע שגוי. בכל מקרה של ספק, מומלץ לוודא ישירות מול בעלי השמחה.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  3. שימוש מותר והתנהגות הולמת
                </h3>
                <p>המשתמש מתחייב:</p>
                <ul className="list-disc list-inside space-y-1 pr-2">
                  <li>לעשות שימוש באתר למטרות חוקיות, מכובדות ובהתאם לרוח הישיבה בלבד.</li>
                  <li>לא לשלוח באמצעות טופס המשוב הודעות הטרדה, לשון הרע, דברי בלע או ספאם.</li>
                  <li>לא לנסות לחדור לממשק הניהול או לעקוף מנגנוני אבטחה.</li>
                  <li>לא להעמיס על שרתי האתר בעזרת תוכנות אוטומטיות (Scraping/Bots).</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  4. זכויות יוצרים וקניין רוחני
                </h3>
                <p>
                  כל הזכויות בעיצוב האתר, הלוגואים, כרטיסי הברכה המעוצבים (Placards), לוחות המודעות והקוד – שמורות למפתחי האתר.
                </p>
                <p className="mt-1">
                  <strong>רישיון שימוש אישי/קהילתי:</strong> מותר להוריד, להדפיס ולשתף כרטיסי ברכה ושלטי שמחה של החתנים לתלייה בישיבה, בלוחות מודעות, או לשליחה לשם שמחה והשתתפות באירוע, ללא מטרות רווח מסחרי.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  5. זכויות הנהלת האתר
                </h3>
                <p>
                  הנהלת האתר רשאית, לפי שיקול דעתה הבלעדי:
                </p>
                <ul className="list-disc list-inside space-y-1 pr-2">
                  <li>לערוך, לסגנן או להסיר כל תוכן או פרטי אירוע.</li>
                  <li>לחסום גישה למשתמשים הפועלים בניגוד לתנאי השימוש.</li>
                  <li>להשבית את האתר זמנית לצורכי תחזוקה, שדרוג ושיפור השירות.</li>
                  <li>להשבית את האתר והורדתו לאלתר.</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  6. דין חל ויישוב חילוקי דעות
                </h3>
                <p>
                  על תנאים אלו ועל כל הנובע מהשימוש באתר יחולו דיני תורתנו הקדושה ולהבדיל חוקי מדינת ישראל. כל מחלוקת תתברר בבית דין רבני תורני אורתדוקסי ובהתאם לכללי תורתנו הקדושה.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Bar with Contact Actions */}
        <div className="sticky bottom-0 bg-stone-100 dark:bg-[#181614] px-5 sm:px-8 py-3.5 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
            <Mail className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>לבירורים ופניות הנהלה:</span>
            <a
              href="mailto:simchaupdates.net@gmail.com"
              className="font-mono font-bold text-stone-900 dark:text-stone-200 hover:text-amber-600 dark:hover:text-amber-400 underline"
            >
              simchaupdates.net@gmail.com
            </a>
          </div>

          <div className="flex items-center gap-3">
            {onOpenFeedback && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFeedback();
                }}
                className="text-amber-700 dark:text-amber-400 hover:underline font-semibold cursor-pointer"
              >
                שליחת הודעה באתר
              </button>
            )}

          </div>
        </div>
      </div>
    </div>
  );
};
