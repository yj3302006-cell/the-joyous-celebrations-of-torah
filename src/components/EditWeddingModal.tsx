import React, { useState, useEffect } from 'react';
import { Wedding } from '../types/wedding';
import { useWeddings } from '../context/WeddingsContext';
import {
  approximateHebrewDate,
  getHebrewDayOfWeek,
  formatGregorianDateHe,
} from '../utils/hebrewDate';
import { DEFAULT_GROOM_YESHIVA } from '../types/wedding';
import { syncWeddingCardImage } from '../utils/weddingCardImageSync';
import { WeddingDecorativeLabels } from './WeddingDecorativeLabels';
import { HebrewDatePicker } from './HebrewDatePicker';
import {
  X,
  Check,
  Save,
  Crown,
  Calendar,
  MapPin,
  Music,
  Phone,
  Sparkles,
  Loader2,
} from 'lucide-react';

interface EditWeddingModalProps {
  wedding: Wedding;
  onClose: () => void;
  onSaved?: () => void;
}

export const EditWeddingModal: React.FC<EditWeddingModalProps> = ({
  wedding,
  onClose,
  onSaved,
}) => {
  const { updateWedding, halls, weddingGroups, weddingLabels } = useWeddings();

  // Groom fields
  const [groomTitle, setGroomTitle] = useState(wedding.groomTitle || 'החתן המופלג');
  const [groomName, setGroomName] = useState(wedding.groomName);
  const [groupIds, setGroupIds] = useState<string[]>(wedding.groupIds || []);
  const [weddingLabelIds, setWeddingLabelIds] = useState<string[]>(wedding.weddingLabelIds || []);
  const [groomYeshiva, setGroomYeshiva] = useState(wedding.groomYeshiva || DEFAULT_GROOM_YESHIVA);
  const [groomParentsTitle, setGroomParentsTitle] = useState(
    wedding.groomParentsTitle || 'הר״ר'
  );
  const [groomParentsHonorific, setGroomParentsHonorific] = useState(
    wedding.groomParentsHonorific ?? 'שליט״א'
  );
  const [groomParents, setGroomParents] = useState(wedding.groomParents || '');
  const [groomCity, setGroomCity] = useState(wedding.groomCity || '');
  const [groomPhone, setGroomPhone] = useState(wedding.groomPhone || '');

  // Bride fields
  const [brideTitle, setBrideTitle] = useState(wedding.brideTitle || 'הכלה המהוללה תחי׳');
  const [brideName, setBrideName] = useState(wedding.brideName);
  const [brideParentsTitle, setBrideParentsTitle] = useState(
    wedding.brideParentsTitle || 'הר״ר'
  );
  const [brideParentsHonorific, setBrideParentsHonorific] = useState(
    wedding.brideParentsHonorific ?? 'שליט״א'
  );
  const [brideParents, setBrideParents] = useState(wedding.brideParents || '');
  const [brideSeminar, setBrideSeminar] = useState(wedding.brideSeminar || '');
  const [brideCity, setBrideCity] = useState(wedding.brideCity || '');

  // Date and Time fields
  const [dateGregorian, setDateGregorian] = useState(wedding.dateGregorian);
  const [dateHebrew, setDateHebrew] = useState(wedding.dateHebrew);
  const [dayOfWeekHebrew, setDayOfWeekHebrew] = useState(wedding.dayOfWeekHebrew);

  // Hall and Location fields
  const [hallName, setHallName] = useState(wedding.hallName);
  const [city, setCity] = useState(wedding.city);
  const [address, setAddress] = useState(wedding.address || '');

  // Additional
  const [musicians, setMusicians] = useState(wedding.musicians || '');
  const [notes, setNotes] = useState(wedding.notes || '');

  // Status
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveStep, setSaveStep] = useState('שומר את פרטי החתונה...');

  // Auto-recalculate Hebrew date and day of week when Gregorian date changes
  const handleDateChange = (newDateGregorian: string) => {
    setDateGregorian(newDateGregorian);
    if (newDateGregorian) {
      setDayOfWeekHebrew(getHebrewDayOfWeek(newDateGregorian));
      const calculatedHebrew = approximateHebrewDate(newDateGregorian);
      if (calculatedHebrew) {
        setDateHebrew(calculatedHebrew);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMessage('');

    if (!groomName.trim() || !brideName.trim()) {
      setErrorMessage('נא למלא לפחות: שם החתן ושם הכלה.');
      return;
    }

    setIsSaving(true);
    setSaveStep('שומר את פרטי החתונה...');

    const updatedHallName = hallName.trim();
    const query = updatedHallName && updatedHallName !== 'לא עודכן'
      ? encodeURIComponent(`${updatedHallName} ${city}`)
      : '';

    const normalizeParent = (
      name: string,
      honorific: string,
      previousHonorific: string | undefined
    ): string => {
      let clean = name.trim();
      if (!clean) return '';
      clean = clean.replace(/^(בן|בת)\s+/, '');
      clean = clean.replace(/^(הר״ר|הר"ר|הרה״ג ר׳|הרה״ג ר\'|הרה״ג|הרה״ח ר׳|הרה״ח|ר׳|ר\'|הרב)\s+/, '');
      clean = clean.replace(/\s*(שליט״א|שליט"א|שליט'א)\s*$/g, '').trim();
      const suffix = honorific.trim();
      const previousSuffix = previousHonorific?.trim();
      if (previousSuffix && clean.endsWith(previousSuffix)) {
        clean = clean.slice(0, -previousSuffix.length).trim();
      }
      if (suffix && clean.endsWith(suffix)) {
        clean = clean.slice(0, -suffix.length).trim();
      }
      return `${clean}${suffix ? ` ${suffix}` : ''}`;
    };

    const updated: Wedding = {
      ...wedding,
      groupIds,
      weddingLabelIds,
      groupNames: weddingGroups
        .filter((group) => groupIds.includes(group.id))
        .map((group) => group.name),
      groomTitle: groomTitle.trim() || 'החתן המופלג',
      groomName: groomName.trim(),
      groomYeshiva: groomYeshiva.trim() || DEFAULT_GROOM_YESHIVA,
      groomParentsTitle: groomParentsTitle.trim() || 'הר״ר',
      groomParentsHonorific: groomParentsHonorific.trim(),
      groomParents: groomParents
        ? normalizeParent(groomParents, groomParentsHonorific, wedding.groomParentsHonorific)
        : '',
      groomCity: groomCity.trim(),
      groomPhone: groomPhone.trim(),

      brideTitle: brideTitle.trim() || 'הכלה המהוללה תחי׳',
      brideName: brideName.trim(),
      brideParentsTitle: brideParentsTitle.trim() || 'הר״ר',
      brideParentsHonorific: brideParentsHonorific.trim(),
      brideParents: brideParents
        ? normalizeParent(brideParents, brideParentsHonorific, wedding.brideParentsHonorific)
        : '',
      brideSeminar: brideSeminar.trim(),
      brideCity: brideCity.trim(),

      dateGregorian,
      dateHebrew: dateHebrew.trim() || approximateHebrewDate(dateGregorian),
      dayOfWeekHebrew: dayOfWeekHebrew || getHebrewDayOfWeek(dateGregorian),

      hallName: updatedHallName || 'לא עודכן',
      city: city.trim(),
      address: address.trim(),

      wazeUrl: query ? `https://waze.com/ul?q=${query}` : undefined,
      mapsUrl: query ? `https://maps.google.com/?q=${query}` : undefined,

      musicians: musicians.trim(),
      notes: notes.trim(),
    };

    try {
      updateWedding(updated);
      setSaveStep('יוצר ומסנכרן את תמונת הכרטיסייה...');
      try {
        await syncWeddingCardImage(updated, weddingLabels, weddingGroups);
      } catch (error) {
        console.error('Could not sync wedding card image:', error);
        alert('פרטי החתונה נשמרו, אך תמונת הכרטיסייה לא סונכרנה למייל. אפשר לנסות שוב במסך ״ניהול מיילים״.');
      }
      setSavedSuccess(true);

      if (onSaved) onSaved();
    } finally {
      setIsSaving(false);
    }

    setTimeout(() => {
      onClose();
    }, 1200);
  };

  const requestClose = () => {
    if (!isSaving) onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSaving, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
      dir="rtl"
      onClick={requestClose}
    >
      {isSaving && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-wedding-saving-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          dir="rtl"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-2xl dark:border-stone-700 dark:bg-stone-900">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-amber-700 dark:text-amber-400" />
            <h2 id="edit-wedding-saving-title" className="mt-4 text-lg font-bold text-stone-900 dark:text-stone-100">
              שומר את החתונה
            </h2>
            <p role="status" aria-live="polite" className="mt-2 text-sm text-stone-600 dark:text-stone-300">
              {saveStep}
            </p>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              נא להמתין ולא לסגור את החלון. הפעולה עשויה להימשך מעט.
            </p>
          </div>
        </div>
      )}
      <div
        className="relative bg-white dark:bg-[#141210] w-full max-w-3xl rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden text-right my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {savedSuccess && (
          <div
            role="status"
            aria-live="polite"
            className="absolute left-1/2 top-3 z-[60] -translate-x-1/2 notice-pop-in"
          >
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-3.5 text-emerald-800 shadow-2xl ring-1 ring-emerald-400/20">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md">
                <Check className="h-5 w-5" strokeWidth={3} />
              </span>
              <span className="text-sm font-bold">פרטי החתונה נשמרו בהצלחה</span>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 text-white p-5 sm:p-6 relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-serif text-amber-300 tracking-wider block">
                דף ניהול • ישיבת רנה של תורה
              </span>
              <h2 className="text-xl sm:text-2xl font-bold font-serif text-white">
                עריכת פרטי חתונה
              </h2>
            </div>
          </div>

          <button
            onClick={requestClose}
            disabled={isSaving}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="סגור חלון"
          >
            <X className="w-5 h-5" />
          </button>
        </div>


        {errorMessage && (
          <div className="bg-red-50 border-b border-red-200 p-4 text-red-800 text-xs font-semibold">
            {errorMessage}
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Section 1: פרטי החתן */}
          <section className="bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
              <Crown className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-bold font-serif text-stone-900">
                פרטי החתן
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר החתן
                </label>
                <input
                  type="text"
                  value={groomTitle}
                  onChange={(e) => setGroomTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                  placeholder="החתן המופלג"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  שם החתן <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={groomName}
                  onChange={(e) => setGroomName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <fieldset className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  קבוצות שיוך
                </label>
                <div className="grid gap-2 rounded-lg border border-stone-200 p-3 sm:grid-cols-2">
                  {weddingGroups.length ? weddingGroups.map((group) => (
                    <label key={group.id} className="flex items-center gap-2 text-xs text-stone-700">
                      <input
                        type="checkbox"
                        checked={groupIds.includes(group.id)}
                        onChange={(event) => setGroupIds((selected) => event.target.checked
                          ? [...selected, group.id]
                          : selected.filter((id) => id !== group.id))}
                        className="accent-amber-700"
                      />
                      {group.name}
                    </label>
                  )) : (
                    <span className="text-xs text-stone-500">עדיין לא הוגדרו קבוצות בניהול.</span>
                  )}
                </div>
              </fieldset>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-amber-700" />
                  <span>טלפון החתן</span>
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={groomPhone}
                  onChange={(e) => setGroomPhone(e.target.value)}
                  placeholder="050-1234567"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white text-right"
                />
              </div>
            </div>

            <fieldset>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                תוויות נוי (ללא השפעה על סינון או דיוור)
              </label>
              <div className="grid gap-2 rounded-lg border border-stone-200 p-3 sm:grid-cols-2">
                {weddingLabels.length ? weddingLabels.map((label) => (
                  <label key={label.id} className="flex items-center gap-2 text-xs text-stone-700">
                    <input
                      type="checkbox"
                      checked={weddingLabelIds.includes(label.id)}
                      onChange={(event) => setWeddingLabelIds((selected) => event.target.checked
                        ? [...selected, label.id]
                        : selected.filter((id) => id !== label.id))}
                      className="accent-amber-700"
                    />
                    <span
                      className="rounded-full border px-2 py-0.5 font-semibold"
                      style={{
                        color: label.textColor,
                        backgroundColor: label.backgroundColor,
                        borderColor: label.borderColor,
                      }}
                    >
                      {label.name}
                    </span>
                  </label>
                )) : (
                  <span className="text-xs text-stone-500">לא הוגדרו תוויות נוי בניהול.</span>
                )}
              </div>
            </fieldset>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                שם הישיבה
              </label>
              <input
                type="text"
                value={groomYeshiva}
                onChange={(e) => setGroomYeshiva(e.target.value)}
                placeholder={DEFAULT_GROOM_YESHIVA}
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר הורי החתן
                </label>
                <input
                  type="text"
                  value={groomParentsTitle}
                  onChange={(e) => setGroomParentsTitle(e.target.value)}
                  placeholder="הר״ר"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  הורי החתן (שם אבי החתן)
                </label>
                <input
                  type="text"
                  value={groomParents}
                  onChange={(e) => setGroomParents(e.target.value)}
                  placeholder="יוסף חיים לוין"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר לאחר שם אבי החתן
                </label>
                <input
                  type="text"
                  value={groomParentsHonorific}
                  onChange={(e) => setGroomParentsHonorific(e.target.value)}
                  placeholder="שליט״א"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  עיר מגורי החתן / הורים
                </label>
                <input
                  type="text"
                  value={groomCity}
                  onChange={(e) => setGroomCity(e.target.value)}
                  placeholder="בני ברק, ירושלים..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-500 font-sans">
              ניתן לשנות את התואר שיופיע לאחר שם האב; ברירת המחדל היא ״שליט״א״.
            </p>
          </section>

          {/* Section 2: פרטי הכלה */}
          <section className="bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
              <Sparkles className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-bold font-serif text-stone-900">
                פרטי הכלה
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר הכלה
                </label>
                <input
                  type="text"
                  value={brideTitle}
                  onChange={(e) => setBrideTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                  placeholder="הכלה המהוללה תחי׳"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  שם הכלה <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={brideName}
                  onChange={(e) => setBrideName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר הורי הכלה
                </label>
                <input
                  type="text"
                  value={brideParentsTitle}
                  onChange={(e) => setBrideParentsTitle(e.target.value)}
                  placeholder="הר״ר"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  הורי הכלה (שם אבי הכלה)
                </label>
                <input
                  type="text"
                  value={brideParents}
                  onChange={(e) => setBrideParents(e.target.value)}
                  placeholder="אברהם ישעיהו כהן"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר לאחר שם אבי הכלה
                </label>
                <input
                  type="text"
                  value={brideParentsHonorific}
                  onChange={(e) => setBrideParentsHonorific(e.target.value)}
                  placeholder="שליט״א"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  סמינר הכלה
                </label>
                <input
                  type="text"
                  value={brideSeminar}
                  onChange={(e) => setBrideSeminar(e.target.value)}
                  placeholder="הסמינר החדש, סמינר וולף..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  עיר מגורי הורי הכלה
                </label>
                <input
                  type="text"
                  value={brideCity}
                  onChange={(e) => setBrideCity(e.target.value)}
                  placeholder="ירושלים, מודיעין עילית..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-500 font-sans">
              ניתן לשנות את התואר שיופיע לאחר שם האב; ברירת המחדל היא ״שליט״א״.
            </p>
          </section>

          {/* Section 3: תאריך וזמנים */}
          <section className="bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
              <Calendar className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-bold font-serif text-stone-900">
                מועד השמחה
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <HebrewDatePicker
                dateGregorian={dateGregorian}
                onChange={handleDateChange}
              />
              <div className="space-y-3">
                <div>
                  <span className="block text-xs font-semibold text-stone-700 mb-1">תאריך לועזי מחושב</span>
                  <div className="px-3 py-2 text-xs rounded-lg border border-stone-200 bg-white text-stone-700">
                    {formatGregorianDateHe(dateGregorian)}
                  </div>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-stone-700 mb-1">יום בשבוע</span>
                  <div className="px-3 py-2 text-xs rounded-lg border border-stone-200 bg-white text-stone-700">
                    {dayOfWeekHebrew}
                  </div>
                </div>
              </div>
            </div>

          </section>

          {/* Section 4: אולם ומיקום */}
          <section className="bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
              <MapPin className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-bold font-serif text-stone-900">
                אולם ומיקום
              </h3>
            </div>

            {/* Quick selector chips */}
            <div className="space-y-1.5">
              <span className="text-xs text-stone-500">בחירה מהירה מאולמות מוכרים:</span>
              <div className="flex flex-wrap gap-1.5">
                {halls.map((h) => (
                  <button
                    type="button"
                    key={h.id || h.name}
                    onClick={() => {
                      setHallName(h.name);
                      setCity(h.city);
                      setAddress(h.address);
                    }}
                    className="text-xs px-2.5 py-1 rounded-full bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"
                  >
                    {h.name} ({h.city})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  שם האולם (לא חובה)
                </label>
                <input
                  type="text"
                  value={hallName}
                  onChange={(e) => setHallName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  עיר האולם (לא חובה)
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  כתובת האולם
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="רחוב ומספר"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                />
              </div>
            </div>
          </section>

          {/* Section 5: בעלי מנגנים והערות */}
          <section className="bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
              <Music className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-bold font-serif text-stone-900">
                בעלי מנגנים והערות
              </h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                בעלי המנגנים (תזמורת / זמר / קלידן)
              </label>
              <input
                type="text"
                value={musicians}
                onChange={(e) => setMusicians(e.target.value)}
                placeholder="תזמורת מאיר אדלר & הזמר זאנוויל ויינברגר"
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                הערות מיוחדות / שבע ברכות
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="פרטי הסעות, שבע ברכות בישיבה וכו'"
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white resize-none"
              />
            </div>
          </section>

          {/* Bottom Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-200">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              ביטול
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="w-4 h-4 text-amber-200" />}
              <span>{isSaving ? 'שומר ומסנכרן...' : 'שמור שינויים'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
