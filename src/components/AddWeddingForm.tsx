import React, { useState, useEffect } from 'react';
import { useWeddings } from '../context/WeddingsContext';
import { approximateHebrewDate, getHebrewDayOfWeek, formatGregorianDateHe, formatFatherDisplay } from '../utils/hebrewDate';
import { HebrewDatePicker } from './HebrewDatePicker';
import {
  Calendar,
  MapPin,
  Sparkles,
  Check,
  Crown,
  Loader2,
  Phone,
  Music,
} from 'lucide-react';

import { HallPreset } from '../data/initialHalls';
import { DEFAULT_GROOM_YESHIVA } from '../types/wedding';
import { syncWeddingCardImage } from '../utils/weddingCardImageSync';
import { getWeddingCardFrame } from '../utils/weddingGroupFrame';
import { WeddingDecorativeLabels } from './WeddingDecorativeLabels';

export const AddWeddingForm: React.FC<{ onSuccess?: () => void }> = ({ onSuccess }) => {
  const { addWedding, setActiveTab, halls, weddingGroups, weddingLabels } = useWeddings();

  // Form State
  const [groomTitle, setGroomTitle] = useState('החתן המופלג');
  const [groomName, setGroomName] = useState('');
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [weddingLabelIds, setWeddingLabelIds] = useState<string[]>([]);
  const [groomYeshiva, setGroomYeshiva] = useState(DEFAULT_GROOM_YESHIVA);
  const [groomParentsTitle, setGroomParentsTitle] = useState('הר״ר');
  const [groomParentsHonorific, setGroomParentsHonorific] = useState('שליט״א');
  const [groomParents, setGroomParents] = useState('');
  const [groomCity, setGroomCity] = useState('');
  const [groomPhone, setGroomPhone] = useState('');

  const [brideTitle, setBrideTitle] = useState('הכלה המהוללה תחי׳');
  const [brideName, setBrideName] = useState('');
  const [brideParentsTitle, setBrideParentsTitle] = useState('הר״ר');
  const [brideParentsHonorific, setBrideParentsHonorific] = useState('שליט״א');
  const [brideParents, setBrideParents] = useState('');
  const [brideSeminar, setBrideSeminar] = useState('');
  const [brideCity, setBrideCity] = useState('');

  // Default date to next week
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  const defaultDateStr = `${nextWeek.getFullYear()}-${String(nextWeek.getMonth() + 1).padStart(2, '0')}-${String(nextWeek.getDate()).padStart(2, '0')}`;

  const [dateGregorian, setDateGregorian] = useState(defaultDateStr);
  const [dateHebrew, setDateHebrew] = useState('');
  const [dayOfWeekHebrew, setDayOfWeekHebrew] = useState('');

  const [hallName, setHallName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  const [musicians, setMusicians] = useState('');
  const [notes, setNotes] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSavedWedding, setHasSavedWedding] = useState(false);
  const [saveStep, setSaveStep] = useState('שומר את פרטי החתונה...');
  const previewFrame = getWeddingCardFrame(
    groupIds,
    weddingGroups,
    [],
    weddingLabelIds,
    weddingLabels
  );

  // Auto-calc Hebrew Date and Day of Week when Gregorian date changes
  useEffect(() => {
    if (dateGregorian) {
      setDayOfWeekHebrew(getHebrewDayOfWeek(dateGregorian));
      const approx = approximateHebrewDate(dateGregorian);
      if (approx) {
        setDateHebrew(approx);
      }
    }
  }, [dateGregorian]);

  // Fast Hall preset selection
  const handleSelectHallPreset = (hall: HallPreset) => {
    setHallName(hall.name);
    setCity(hall.city);
    setAddress(hall.address);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!groomName.trim() || !brideName.trim()) {
      alert('נא למלא לפחות: שם החתן ושם הכלה.');
      return;
    }
    if (weddingGroups.length && !groupIds.length) {
      alert('נא לבחור לפחות קבוצה אחת לשיוך החתונה.');
      return;
    }

    setIsSaving(true);
    setHasSavedWedding(false);
    setSaveStep('שומר את פרטי החתונה...');

    const normalizeParent = (name: string, honorific: string): string => {
      let clean = name.trim();
      if (!clean) return '';
      clean = clean.replace(/^(בן|בת)\s+/, '');
      clean = clean.replace(/^(הר״ר|הר"ר|הרה״ג ר׳|הרה״ג ר\'|הרה״ג|הרה״ח ר׳|הרה״ח|ר׳|ר\'|הרב)\s+/, '');
      clean = clean.replace(/\s*(שליט״א|שליט"א|שליט'א)\s*$/g, '').trim();
      const suffix = honorific.trim();
      if (suffix && clean.endsWith(suffix)) {
        clean = clean.slice(0, -suffix.length).trim();
      }
      return `${clean}${suffix ? ` ${suffix}` : ''}`;
    };

    const updatedHallName = hallName.trim();
    const query = updatedHallName ? encodeURIComponent(`${updatedHallName} ${city}`) : '';
    const wazeUrl = query ? `https://waze.com/ul?q=${query}` : undefined;
    const mapsUrl = query ? `https://maps.google.com/?q=${query}` : undefined;

    try {
      const newWedding = await addWedding({
        groomTitle: groomTitle.trim() || 'החתן המופלג',
        groomName: groomName.trim(),
        groomShiur: '',
        groupIds,
        weddingLabelIds,
        groomYeshiva: groomYeshiva.trim() || DEFAULT_GROOM_YESHIVA,
        groomParentsTitle: groomParentsTitle.trim() || 'הר״ר',
        groomParentsHonorific: groomParentsHonorific.trim(),
        groomParents: groomParents ? normalizeParent(groomParents, groomParentsHonorific) : '',
        groomCity: groomCity.trim(),
        groomPhone: groomPhone.trim(),

        brideTitle: brideTitle.trim() || 'הכלה המהוללה תחי׳',
        brideName: brideName.trim(),
        brideParentsTitle: brideParentsTitle.trim() || 'הר״ר',
        brideParentsHonorific: brideParentsHonorific.trim(),
        brideParents: brideParents ? normalizeParent(brideParents, brideParentsHonorific) : '',
        brideSeminar: brideSeminar.trim(),
        brideCity: brideCity.trim(),

        dateGregorian,
        dateHebrew: dateHebrew || approximateHebrewDate(dateGregorian),
        dayOfWeekHebrew: dayOfWeekHebrew || getHebrewDayOfWeek(dateGregorian),

        receptionTime: '',
        hallName: updatedHallName || 'לא עודכן',
        city: city.trim(),
        address: address.trim(),

        musicians: musicians.trim(),

        wazeUrl,
        mapsUrl,

        notes: notes.trim(),
      });

      setHasSavedWedding(true);
      setSaveStep('יוצר ומסנכרן את תמונת הכרטיסייה...');
      try {
        await syncWeddingCardImage(newWedding, weddingLabels, weddingGroups);
      } catch (error) {
        console.error('Could not sync wedding card image:', error);
        alert('החתונה נשמרה, אך תמונת הכרטיסייה לא סונכרנה למייל. אפשר לנסות שוב במסך ״ניהול מיילים״.');
      }

      setSubmittedSuccess(true);
    } catch (error) {
      console.error('Could not save wedding:', error);
      alert('שמירת החתונה נכשלה. החתונה לא נשמרה; נא לבדוק את החיבור או הרשאות מנהל ולנסות שוב.');
      return;
    } finally {
      setIsSaving(false);
    }

    if (onSuccess) {
      onSuccess();
    } else {
      setTimeout(() => {
        setActiveTab('list');
      }, 1500);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {isSaving && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-wedding-saving-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          dir="rtl"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-2xl dark:border-stone-700 dark:bg-stone-900">
            {hasSavedWedding ? (
              <Check className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-amber-700 dark:text-amber-400" />
            )}
            <h2 id="add-wedding-saving-title" className="mt-4 text-lg font-bold text-stone-900 dark:text-stone-100">
              {hasSavedWedding ? 'נשמר' : 'שומר...'}
            </h2>
            <p role="status" aria-live="polite" className="mt-2 text-sm text-stone-600 dark:text-stone-300">
              {saveStep}
            </p>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              נא להמתין ולא לסגור את הדף. הפעולה עשויה להימשך מעט.
            </p>
          </div>
        </div>
      )}
      {submittedSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-24 left-1/2 z-[80] -translate-x-1/2 notice-pop-in"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-3.5 text-emerald-800 shadow-2xl ring-1 ring-emerald-400/20">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md">
              <Check className="h-5 w-5" strokeWidth={3} />
            </span>
            <span className="text-sm font-bold">נשמר</span>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 text-amber-800 text-xs font-semibold mb-1">
          <Sparkles className="w-4 h-4" />
          <span>ישיבת רנה של תורה - כרמיאל • לוח השמחות</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-serif text-stone-900">
          הוספת חתונה חדשה ללוח
        </h2>
        <p className="text-stone-600 text-xs sm:text-sm mt-1">
          מלאו את פרטי החתן, הכלה, מועד השמחה, טלפון החתן ובעלי המנגנים.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Container */}
        <form onSubmit={handleSubmit} className="lg:col-span-2 space-y-8">
          {/* 1. פרטי החתן */}
          <section className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
              <Crown className="w-5 h-5 text-amber-700" />
              <h3 className="text-base font-bold font-serif text-stone-900">
                פרטי החתן
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר
                </label>
                <input
                  type="text"
                  value={groomTitle}
                  onChange={(e) => setGroomTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="החתן המופלג"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  שם החתן המלא <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={groomName}
                  onChange={(e) => setGroomName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 font-semibold"
                  placeholder="לדוגמה: ישראל מאיר לוין"
                />
              </div>
            </div>

            {/* Groups & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <fieldset className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  קבוצות שיוך{weddingGroups.length ? ' *' : ''}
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

              {/* Groom Phone (Requirement) */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-amber-700" />
                  <span>מספר טלפון החתן</span>
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={groomPhone}
                  onChange={(e) => setGroomPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 text-right"
                  placeholder="052-1234567"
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
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                placeholder={DEFAULT_GROOM_YESHIVA}
              />
            </div>

            {/* Parents & City */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר הורי החתן
                </label>
                <input
                  type="text"
                  value={groomParentsTitle}
                  onChange={(e) => setGroomParentsTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 font-medium"
                  placeholder="הר״ר"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="לדוגמה: יוסף חיים לוין"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="שליט״א"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="לדוגמה: בני ברק / כרמיאל"
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-500 font-sans">
              ניתן לשנות את התואר שיופיע לאחר שם האב; ברירת המחדל היא ״שליט״א״.
            </p>
          </section>

          {/* 2. פרטי הכלה */}
          <section className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
              <Crown className="w-5 h-5 text-amber-700" />
              <h3 className="text-base font-bold font-serif text-stone-900">
                פרטי הכלה
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר
                </label>
                <input
                  type="text"
                  value={brideTitle}
                  onChange={(e) => setBrideTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 font-semibold"
                  placeholder="לדוגמה: רחל לאה כהן"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תואר הורי הכלה
                </label>
                <input
                  type="text"
                  value={brideParentsTitle}
                  onChange={(e) => setBrideParentsTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 font-medium"
                  placeholder="הר״ר"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="לדוגמה: אברהם ישעיהו כהן"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="שליט״א"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="לדוגמה: הסמינר החדש / סמינר וולף"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  עיר מגורי הכלה / הורים
                </label>
                <input
                  type="text"
                  value={brideCity}
                  onChange={(e) => setBrideCity(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="לדוגמה: ירושלים"
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-500 font-sans">
              ניתן לשנות את התואר שיופיע לאחר שם האב; ברירת המחדל היא ״שליט״א״.
            </p>
          </section>

          {/* 3. מועד החתונה */}
          <section className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
              <Calendar className="w-5 h-5 text-amber-700" />
              <h3 className="text-base font-bold font-serif text-stone-900">
                מועד החתונה וזמנים
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <HebrewDatePicker
                dateGregorian={dateGregorian}
                onChange={setDateGregorian}
              />
              <div className="space-y-3">
                <div>
                  <span className="block text-xs font-semibold text-stone-700 mb-1">תאריך לועזי מחושב</span>
                  <div className="px-3 py-2 text-xs rounded-lg border border-stone-200 bg-stone-50 text-stone-700">
                    {formatGregorianDateHe(dateGregorian)}
                  </div>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-stone-700 mb-1">יום בשבוע</span>
                  <div className="px-3 py-2 text-xs rounded-lg border border-stone-200 bg-stone-50 text-stone-700">
                    {dayOfWeekHebrew}
                  </div>
                </div>
              </div>
            </div>

          </section>

          {/* 4. אולם ומיקום */}
          <section className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-amber-700" />
                <h3 className="text-base font-bold font-serif text-stone-900">
                  מקום השמחה (אולם)
                </h3>
              </div>
              <span className="text-xs text-stone-500">בחירה מהירה מאולמות מוכרים:</span>
            </div>

            {/* Quick selector chips */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {halls.map((h) => (
                <button
                  type="button"
                  key={h.id || h.name}
                  onClick={() => handleSelectHallPreset(h)}
                  className="text-xs px-2.5 py-1 rounded-full bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"
                >
                  {h.name} ({h.city})
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  שם האולם (לא חובה)
                </label>
                <input
                  type="text"
                  value={hallName}
                  onChange={(e) => setHallName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 font-semibold"
                  placeholder="לדוגמה: אולמי וגשל"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  עיר (לא חובה)
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="בני ברק / ירושלים"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  כתובת
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                  placeholder="האדמו״ר מנדבורנה 1"
                />
              </div>
            </div>
          </section>

          {/* 5. בעלי המנגנים (Requirement) */}
          <section className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
              <Music className="w-5 h-5 text-amber-700" />
              <h3 className="text-base font-bold font-serif text-stone-900">
                בעלי המנגנים (תזמורת, זמר, קלידן)
              </h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                פירוט בעלי המנגנים
              </label>
              <input
                type="text"
                value={musicians}
                onChange={(e) => setMusicians(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                placeholder="לדוגמה: תזמורת מאיר אדלר & הזמר זאנוויל ויינברגר"
              />
              <p className="text-[11px] text-stone-500 mt-1">
                ניתן לציין את שמות התזמורת, הזמרים או הקלידן שינגנו בחתונה.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                הערות נוספות (שבע ברכות, דגשים מיוחדים)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600"
                placeholder="לדוגמה: שבע ברכות ראשון יתקיים בהיכל הישיבה בכרמיאל..."
              />
            </div>
          </section>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-700 via-amber-800 to-amber-900 hover:from-amber-800 hover:to-stone-900 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-300" />}
              <span>{isSaving ? 'שומר ומסנכרן תמונה...' : 'פרסם חתונה בלוח שמחות הישיבה'}</span>
            </button>
          </div>
        </form>

        {/* Live Preview Column */}
        <div className="lg:col-span-1 space-y-4">
          <div className="sticky top-28">
            <div className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <span>תצוגה מקדימה של מודעת השמחה</span>
            </div>

            <div
              className="bg-white p-6 rounded-2xl border-2 border-dashed shadow-md text-center space-y-3"
              style={previewFrame ? {
                borderColor: previewFrame.borderColor,
                borderStyle: 'solid',
                borderWidth: `${previewFrame.borderWidth}px`,
                boxSizing: 'border-box',
              } : {
                borderColor: '#fcd34d',
                borderStyle: 'dashed',
                borderWidth: '2px',
                boxSizing: 'border-box',
              }}
            >
              <div className="text-[11px] text-amber-800 font-serif font-semibold">
                בס״ד • ישיבת רנה של תורה - כרמיאל
              </div>
              <div className="text-xs text-stone-500 font-serif">
                קול ששון וקול שמחה
              </div>

              <div className="py-2.5 border-y border-stone-200 my-2 space-y-2">
                {/* Groom */}
                <div>
                  <div className="text-[11px] text-amber-900 font-serif font-bold">
                    שמחת נישואי {groomTitle || 'החתן המופלג'}
                  </div>
                  <div className="text-xl font-extrabold font-serif text-stone-900 leading-tight">
                    <div>{groomName || 'ישראל מאיר לוין'}</div>
                    <div className="text-xs font-semibold text-amber-800 pt-0.5">ני״ו</div>
                  </div>
                  <div className="text-xs font-semibold text-amber-800 font-sans mt-0.5">
                    {weddingGroups
                      .filter((group) => groupIds.includes(group.id))
                      .map((group) => group.name)
                      .join(', ') || 'לא שויך לקבוצה'}
                  </div>
                  <WeddingDecorativeLabels
                    labelIds={weddingLabelIds}
                    labels={weddingLabels}
                    groupIds={groupIds}
                    groups={weddingGroups}
                    className="mt-1"
                  />
                  <div className="text-[11px] text-amber-900 font-medium font-serif">
                    {groomYeshiva || DEFAULT_GROOM_YESHIVA}
                  </div>
                  {groomParents && (
                    <div className="text-xs text-stone-700 font-serif font-medium mt-0.5">
                      {formatFatherDisplay(groomParents, 'בן', groomParentsTitle, groomParentsHonorific)}
                    </div>
                  )}
                  {groomCity && (
                    <div className="text-[11px] text-stone-500">
                      {groomCity}
                    </div>
                  )}
                </div>

                <div className="text-xs font-serif text-amber-800 font-bold">
                  ✨ עב״ג ✨
                </div>

                {/* Bride */}
                <div>
                  <div className="text-[11px] text-stone-600 font-serif">
                    {brideTitle || 'עב״ג הכלה המהוללה'}
                  </div>
                  <div className="text-xl font-extrabold font-serif text-stone-900 leading-tight">
                    <div>{brideName || 'רחל לאה כהן'}</div>
                    <div className="text-xs font-semibold text-amber-800 pt-0.5">תחי׳</div>
                  </div>
                  {brideParents && (
                    <div className="text-xs text-stone-700 font-serif font-medium mt-0.5">
                      {formatFatherDisplay(brideParents, 'בת', brideParentsTitle, brideParentsHonorific)}
                    </div>
                  )}
                  {brideSeminar && (
                    <div className="text-[11px] text-amber-900 font-medium font-serif">
                      {brideSeminar}
                    </div>
                  )}
                  {brideCity && (
                    <div className="text-[11px] text-stone-500">
                      {brideCity}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-xs text-stone-700 space-y-1">
                <div className="font-semibold text-stone-900">
                  {dayOfWeekHebrew || 'יום שני'}, {dateHebrew || 'תאריך החתונה'}
                </div>
                <div className="text-[11px] text-stone-500">
                  ({formatGregorianDateHe(dateGregorian)})
                </div>
                <div className="font-medium pt-1">
                  {hallName.trim()
                    ? `באולמי ״${hallName.trim()}״${city.trim() ? `, ${city.trim()}` : ''}`
                    : 'מקום השמחה: לא עודכן'}
                </div>
              </div>

              {groomPhone && (
                <div className="pt-2 text-xs text-stone-800 border-t border-stone-100 flex items-center justify-center gap-1">
                  <Phone className="w-3 h-3 text-amber-700" />
                  <span>טלפון החתן: <strong>{groomPhone}</strong></span>
                </div>
              )}

              {musicians && (
                <div className="text-xs text-amber-900 flex items-center justify-center gap-1">
                  <Music className="w-3 h-3 text-amber-700" />
                  <span>בעלי המנגנים: <strong>{musicians}</strong></span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
