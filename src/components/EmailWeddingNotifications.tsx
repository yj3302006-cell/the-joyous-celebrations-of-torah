import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle, Loader2, Mail, UserRoundX, X } from 'lucide-react';
import { useWeddings } from '../context/WeddingsContext';
import { callWeddingEmailScript } from '../utils/weddingEmailNotifications';

const STORAGE_KEY = 'rina_shel_torah_email_notifications';

interface SavedSubscription {
  name: string;
  email: string;
  categories: string[];
  deliveryDay: 'same_day' | 'day_before' | 'two_days_before';
  deliveryHour: string;
  unsubscribeToken: string;
  confirmationEmailSent?: boolean;
}

interface EmailWeddingNotificationsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EmailWeddingNotifications: React.FC<EmailWeddingNotificationsProps> = ({
  isOpen,
  onClose,
}) => {
  const { weddingGroups } = useWeddings();
  const [savedSubscription, setSavedSubscription] = useState<SavedSubscription | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [deliveryDay, setDeliveryDay] = useState<'same_day' | 'day_before' | 'two_days_before'>('same_day');
  const [deliveryHour, setDeliveryHour] = useState('12');
  const [consent, setConsent] = useState(false);
  const [isEditingSubscription, setIsEditingSubscription] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Partial<SavedSubscription> & { shiur?: string };
      const savedCategories = Array.isArray(parsed.categories)
        ? parsed.categories.filter((category): category is string => typeof category === 'string')
        : parsed.shiur
          ? [parsed.shiur]
          : [];
      if (parsed.email && parsed.unsubscribeToken) {
        const savedDeliveryDay = parsed.deliveryDay === 'two_days_before'
          ? 'two_days_before'
          : parsed.deliveryDay === 'day_before'
            ? 'day_before'
            : 'same_day';
        const savedDeliveryHour = typeof parsed.deliveryHour === 'string'
          && /^(?:[01]\d|2[0-3])$/.test(parsed.deliveryHour)
          ? parsed.deliveryHour
          : '12';
        setSavedSubscription({
          name: parsed.name || '',
          email: parsed.email,
          categories: savedCategories,
          deliveryDay: savedDeliveryDay,
          deliveryHour: savedDeliveryHour,
          unsubscribeToken: parsed.unsubscribeToken,
          confirmationEmailSent:
            typeof parsed.confirmationEmailSent === 'boolean'
              ? parsed.confirmationEmailSent
              : undefined,
        });
      }
    } catch (error) {
      console.error('Failed to read email wedding notification subscription:', error);
    }
  }, []);

  useEffect(() => {
    if (!weddingGroups.length) return;
    const resolveGroupId = (value: string) => weddingGroups.find((group) =>
      group.id === value || group.name === value || group.legacyNames.includes(value)
    )?.id;
    const resolveCategories = (values: string[]) => [...new Set(values
      .map(resolveGroupId)
      .filter((groupId): groupId is string => Boolean(groupId)))];
    if (savedSubscription) {
      const nextCategories = resolveCategories(savedSubscription.categories);
      if (nextCategories.join('|') !== savedSubscription.categories.join('|')) {
        const updated = { ...savedSubscription, categories: nextCategories };
        setSavedSubscription(updated);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch (error) {
          console.error('Failed to update saved email subscription groups:', error);
        }
      }
    }
    const nextCategories = resolveCategories(categories);
    if (nextCategories.join('|') !== categories.join('|')) setCategories(nextCategories);
  }, [weddingGroups, savedSubscription, categories]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, onClose]);

  const subscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!categories.length) {
      setMessage({ type: 'error', text: 'יש לבחור לפחות קבוצה אחת לקבלת עדכונים.' });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedName = name.trim();
      const result = await callWeddingEmailScript('subscribe', {
        name: normalizedName,
        email: normalizedEmail,
        categories: JSON.stringify(categories),
        deliveryDay,
        deliveryHour,
        consent: String(consent),
        ...(isEditingSubscription && savedSubscription
          ? { unsubscribeToken: savedSubscription.unsubscribeToken }
          : {}),
      });
      if (typeof result.unsubscribeToken !== 'string'
        || (result.ok !== true && result.registered !== true)) {
        setMessage({
          type: 'error',
          text: result.error === 'already_registered'
            ? 'כתובת הדוא״ל כבר רשומה. אפשר להסיר את ההרשמה מהמכשיר שבו נרשמת או דרך הקישור שבמייל.'
            : 'לא הצלחנו להשלים את ההרשמה. בדוק את הפרטים ונסה שוב.',
        });
        return;
      }
      const confirmationEmailSent = result.confirmationEmailSent === true;
      const subscription = {
        name: normalizedName,
        email: normalizedEmail,
        categories,
        deliveryDay,
        deliveryHour,
        unsubscribeToken: result.unsubscribeToken,
        confirmationEmailSent,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(subscription));
      setSavedSubscription(subscription);
      setIsEditingSubscription(false);
      setMessage(confirmationEmailSent
        ? {
          type: 'success',
          text: 'Gmail אישר שליחת מייל אישור עם פרטי ההרשמה לכתובת שהוזנה.',
        }
        : {
          type: 'error',
          text: 'ההרשמה נשמרה, אך מייל האישור לא נשלח. אפשר ללחוץ על „עדכון פרטי הרשמה” ולשמור שוב כדי לנסות מחדש.',
        });
    } catch (error) {
      console.error('Wedding email subscription failed:', error);
      setMessage({
        type: 'error',
        text: 'לא ניתן לאמת אם ההרשמה נשמרה או אם מייל האישור נשלח. בדוק את תיבת הדואר לפני ניסיון נוסף.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const unsubscribe = async () => {
    if (!savedSubscription || isSubmitting) return;
    setIsSubmitting(true);
    setMessage(null);
    try {
      const result = await callWeddingEmailScript('unsubscribe', {
        email: savedSubscription.email,
        unsubscribeToken: savedSubscription.unsubscribeToken,
      });
      if (!result.ok && result.error !== 'not_found') {
        throw new Error(result.error || 'Unsubscribe failed');
      }
      localStorage.removeItem(STORAGE_KEY);
      setSavedSubscription(null);
      setIsEditingSubscription(false);
      setMessage({
        type: 'success',
        text: result.ok ? 'ההרשמה לקבלת עדכוני חתונות במייל הוסרה.' : 'ההרשמה כבר אינה פעילה.',
      });
    } catch (error) {
      console.error('Wedding email unsubscription failed:', error);
      setMessage({ type: 'error', text: 'לא הצלחנו להסיר את ההרשמה. אפשר להשתמש בקישור ההסרה שבמייל.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-wedding-notifications-title"
        className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#141210] border border-amber-200 dark:border-amber-900/60 rounded-3xl p-5 sm:p-7 shadow-2xl"
        dir="rtl"
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 shrink-0 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 id="email-wedding-notifications-title" className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
              {isEditingSubscription ? 'עדכון פרטי ההרשמה' : savedSubscription ? 'אישור פרטי ההרשמה' : 'קבלת כרטיסיות חתונה במייל'}
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
              בחר/י אם לקבל את הכרטיסיות ביום החתונה, יום קודם או יומיים קודם, ובאיזו שעה (שעון ישראל). השליחה מתבצעת בסמוך לשעה שנבחרה.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירת חלון ההרשמה"
            className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {message && (
          <div
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 p-3 rounded-xl text-sm font-medium flex items-start gap-2 ${
              message.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
            }`}
          >
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message.text}</span>
          </div>
        )}

        {savedSubscription && !isEditingSubscription ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
              <p className="mb-3 font-bold">ההרשמה נקלטה. אלה הפרטים שנשמרו:</p>
              <dl className="space-y-2">
                <div><dt className="inline font-semibold">שם: </dt><dd className="inline">{savedSubscription.name || 'לא נמסר בהרשמה הקודמת'}</dd></div>
                <div><dt className="inline font-semibold">דוא״ל: </dt><dd className="inline" dir="ltr">{savedSubscription.email}</dd></div>
                <div>
                  <dt className="font-semibold">קבוצות:</dt>
                  <dd>{savedSubscription.categories.length
                    ? savedSubscription.categories.map((categoryId) =>
                        weddingGroups.find((group) => group.id === categoryId)?.name || categoryId
                      ).join(', ')
                    : 'לא ידוע'}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">מועד שליחה: </dt>
                  <dd className="inline">
                    {savedSubscription.deliveryDay === 'two_days_before'
                      ? 'יומיים לפני החתונה'
                      : savedSubscription.deliveryDay === 'day_before'
                        ? 'יום לפני החתונה'
                        : 'ביום החתונה'},
                    {' '}{savedSubscription.deliveryHour}:00 (שעון ישראל)
                  </dd>
                </div>
              </dl>
            </div>
            <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
              {savedSubscription.confirmationEmailSent === true
                ? 'Gmail אישר שליחת מייל עם פרטי ההרשמה לכתובת שהוזנה. בדוק גם בתיקיית הספאם.'
                : savedSubscription.confirmationEmailSent === false
                  ? 'ההרשמה נשמרה, אך מייל האישור לא נשלח. אפשר ללחוץ על „עדכון פרטי הרשמה” ולשמור שוב כדי לנסות מחדש.'
                  : 'לא ידוע אם נשלח מייל אישור בהרשמה הקודמת. עדכון ושמירה של הפרטים ינסו לשלוח אישור עם הפרטים העדכניים.'}
              {savedSubscription.confirmationEmailSent === true && (
                <>
                  <br />
                  כדי לצמצם הגעה לספאם, אפשר להוסיף את כתובת השולח simchaupdates.net@gmail.com לאנשי הקשר.
                </>
              )}
            </p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setName(savedSubscription.name);
                  setEmail(savedSubscription.email);
                  setCategories(savedSubscription.categories);
                  setDeliveryDay(savedSubscription.deliveryDay);
                  setDeliveryHour(savedSubscription.deliveryHour);
                  setConsent(true);
                  setIsEditingSubscription(true);
                  setMessage(null);
                }}
                className="rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
              >
                עדכון פרטי הרשמה
              </button>
              <button
                type="button"
                onClick={unsubscribe}
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-60"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserRoundX className="w-4 h-4" />}
                הסרת ההרשמה
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-amber-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-900"
              >
                אישור וסגירה
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={subscribe} className="mt-5 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">שם מלא</span>
              <input
                type="text"
                required
                maxLength={120}
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">כתובת דוא״ל</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100"
                dir="ltr"
              />
            </label>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                קבוצות לקבלת עדכונים (אפשר לבחור כמה)
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {weddingGroups.map((group) => (
                  <label
                    key={group.id}
                    className="flex items-start gap-2 rounded-xl border border-stone-200 p-3 text-sm text-stone-700 dark:border-stone-700 dark:text-stone-300"
                  >
                    <input
                      type="checkbox"
                      checked={categories.includes(group.id)}
                      onChange={(event) => {
                        setCategories((selected) => event.target.checked
                          ? [...selected, group.id]
                          : selected.filter((item) => item !== group.id))}
                      }
                      className="mt-1 accent-amber-700"
                    />
                    <span>{group.name}</span>
                  </label>
                ))}
              </div>
              {!weddingGroups.length && (
                <p className="text-sm text-stone-500">עדיין לא הוגדרו קבוצות לקבלת עדכונים.</p>
              )}
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                מתי לקבל את הכרטיסיות? (שעון ישראל)
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm text-stone-700 dark:border-stone-700 dark:text-stone-300">
                  <input
                    type="radio"
                    name="deliveryDay"
                    value="same_day"
                    checked={deliveryDay === 'same_day'}
                    onChange={() => setDeliveryDay('same_day')}
                    className="accent-amber-700"
                  />
                  ביום החתונה
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm text-stone-700 dark:border-stone-700 dark:text-stone-300">
                  <input
                    type="radio"
                    name="deliveryDay"
                    value="day_before"
                    checked={deliveryDay === 'day_before'}
                    onChange={() => setDeliveryDay('day_before')}
                    className="accent-amber-700"
                  />
                  יום לפני החתונה
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm text-stone-700 dark:border-stone-700 dark:text-stone-300">
                  <input
                    type="radio"
                    name="deliveryDay"
                    value="two_days_before"
                    checked={deliveryDay === 'two_days_before'}
                    onChange={() => setDeliveryDay('two_days_before')}
                    className="accent-amber-700"
                  />
                  יומיים לפני החתונה
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-sm text-stone-700 dark:text-stone-300">שעת שליחה</span>
                <select
                  value={deliveryHour}
                  onChange={(event) => setDeliveryHour(event.target.value)}
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100"
                >
                  {Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')).map((hour) => (
                    <option key={hour} value={hour}>{hour}:00</option>
                  ))}
                </select>
              </label>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                הסקריפט בודק כל חמש דקות, לכן המייל עשוי להישלח כמה דקות אחרי השעה שנבחרה. אם מועד השליחה שנבחר כבר עבר, המייל יישלח בהרצה הקרובה, עד יום החתונה.
              </p>
            </fieldset>

            <label className="flex items-start gap-2 text-sm text-stone-600 dark:text-stone-400">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-1 accent-amber-700"
              />
              <span>אני מסכים/ה לקבל מייל ביום החתונה, יום קודם או יומיים קודם, בשעה שבחרתי, עבור הקטגוריות שבחרתי. אפשר להסיר את ההרשמה בכל עת.</span>
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-800 px-5 py-3 text-sm font-bold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
              {isEditingSubscription ? 'שמירת עדכון ההרשמה' : 'הרשמה לעדכונים במייל'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
