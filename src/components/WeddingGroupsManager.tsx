import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw, Save, Tags, Trash2 } from 'lucide-react';
import { useWeddings } from '../context/WeddingsContext';
import {
  DEFAULT_WEDDING_GROUP_STYLE,
  WeddingGroup,
  WeddingLabel,
} from '../types/wedding';

export const WeddingGroupsManager: React.FC = () => {
  const {
    weddingGroups,
    setWeddingGroups,
    weddingLabels,
    setWeddingLabels,
    weddings,
    archivedWeddings,
  } = useWeddings();
  const [draftGroups, setDraftGroups] = useState<WeddingGroup[]>(weddingGroups);
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [draftLabels, setDraftLabels] = useState<WeddingLabel[]>(weddingLabels);
  const [newLabelName, setNewLabelName] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => setDraftGroups(weddingGroups), [weddingGroups]);
  useEffect(() => setDraftLabels(weddingLabels), [weddingLabels]);

  const allWeddings = useMemo(
    () => [...weddings, ...archivedWeddings],
    [weddings, archivedWeddings]
  );

  const addGroup = async () => {
    const name = newGroupName.trim();
    if (!name) return;
    if (draftGroups.some((group) => group.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setStatus({ type: 'error', text: 'כבר קיימת קבוצה בשם הזה.' });
      return;
    }
    const updatedGroups = [
      ...draftGroups,
      {
        id: `group-${crypto.randomUUID()}`,
        name,
        legacyNames: [],
        ...DEFAULT_WEDDING_GROUP_STYLE,
      },
    ];
    setIsSaving(true);
    setStatus(null);
    try {
      await setWeddingGroups(updatedGroups);
      setDraftGroups(updatedGroups);
      setNewGroupName('');
      setStatus({ type: 'success', text: 'הקבוצה נוספה ונשמרה.' });
    } catch (error) {
      console.error('Failed to save new wedding group:', error);
      setStatus({ type: 'error', text: 'שמירת הקבוצה נכשלה. הקבוצה לא נוספה; בדוק חיבור והרשאות ונסה שוב.' });
    } finally {
      setIsSaving(false);
    }
  };

  const saveGroups = async () => {
    const names = draftGroups.map((group) => group.name.trim().toLocaleLowerCase());
    if (draftGroups.some((group) => !group.name.trim()) || new Set(names).size !== names.length) {
      setStatus({ type: 'error', text: 'יש למלא שמות ייחודיים לכל הקבוצות.' });
      return;
    }
    setIsSaving(true);
    setStatus(null);
    try {
      await setWeddingGroups(draftGroups.map((group) => ({ ...group, name: group.name.trim() })));
      setEditingGroupId(null);
      setStatus({ type: 'success', text: 'הקבוצות נשמרו.' });
    } catch (error) {
      console.error('Failed to save wedding groups:', error);
      setStatus({ type: 'error', text: 'שמירת הקבוצות נכשלה. בדוק הרשאות וחיבור ונסה שוב.' });
    } finally {
      setIsSaving(false);
    }
  };

  const addLabel = () => {
    const name = newLabelName.trim();
    if (!name) return;
    if (draftLabels.some((label) => label.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setStatus({ type: 'error', text: 'כבר קיימת תווית בשם הזה.' });
      return;
    }
    setDraftLabels((current) => [
      ...current,
      {
        id: `label-${crypto.randomUUID()}`,
        name,
        textColor: '#78350f',
        backgroundColor: '#fef3c7',
        borderColor: '#f59e0b',
        borderEnabled: false,
        borderWidth: 1,
      },
    ]);
    setNewLabelName('');
    setStatus({ type: 'success', text: 'התווית נוספה לטיוטה. שמור את התוויות כדי לפרסם אותה באתר.' });
  };

  const saveLabels = async () => {
    const names = draftLabels.map((label) => label.name.trim().toLocaleLowerCase());
    if (draftLabels.some((label) => !label.name.trim()) || new Set(names).size !== names.length) {
      setStatus({ type: 'error', text: 'יש למלא שמות ייחודיים לכל התוויות.' });
      return;
    }
    setIsSaving(true);
    setStatus(null);
    try {
      await setWeddingLabels(draftLabels.map((label) => ({ ...label, name: label.name.trim() })));
      setStatus({ type: 'success', text: 'התוויות נשמרו.' });
    } catch (error) {
      console.error('Failed to save decorative wedding labels:', error);
      setStatus({ type: 'error', text: 'שמירת התוויות נכשלה. בדוק הרשאות וחיבור ונסה שוב.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6" dir="rtl">
      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
          <Tags className="h-5 w-5 text-amber-700 dark:text-amber-400" />
          ניהול קבוצות חתונות ודיוור
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
          הוסף קבוצות בשמות לבחירתך, כגון מחזור או ועד. אותה קבוצה משמשת לשיוך חתונות, לסינון באתר,
          להרשמה לעדכוני חתונות ולבחירת קהל לדיוור ידני.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          שינויי שמות, צבעים והגדרות מסגרת נשמרים באתר לאחר לחיצה על ״שמירת קבוצות״.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          אחרי שינוי שם, צבע או שיוך של קבוצה, סנכרן מחדש את תמונות הכרטיסיות בלשונית ״ניהול מיילים״ כדי לעדכן גם תמונות PNG שכבר נוצרו.
        </p>

        <div className="mt-6 space-y-3">
          {draftGroups.map((group) => {
            const assignedCount = allWeddings.filter((wedding) => wedding.groupIds?.includes(group.id)).length;
            return (
              <div key={group.id} className="rounded-xl border border-stone-200 p-3 dark:border-stone-700">
                <div className="flex items-center gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {editingGroupId === group.id ? (
                      <>
                        <input
                          type="text"
                          value={group.name}
                          maxLength={100}
                          onChange={(event) => setDraftGroups((current) => current.map((item) =>
                            item.id === group.id ? { ...item, name: event.target.value } : item
                          ))}
                          aria-label={`עריכת שם הקבוצה ${group.name}`}
                          autoFocus
                          className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingGroupId(null)}
                          disabled={isSaving}
                          className="shrink-0 rounded-lg px-2 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          סיום
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {group.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingGroupId(group.id)}
                          disabled={isSaving}
                          aria-label={`עריכת שם הקבוצה ${group.name}`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          עריכת שם
                        </button>
                      </>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-stone-500">{assignedCount} חתונות</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (assignedCount || isSaving) return;
                      if (window.confirm(`מחיקת ״${group.name}״ תפסיק התאמת מיילים לנרשמים שבחרו בקבוצה. להמשיך?`)) {
                        setDraftGroups((current) => current.filter((item) => item.id !== group.id));
                      }
                    }}
                    disabled={assignedCount > 0 || isSaving}
                    title={assignedCount ? 'אי אפשר למחוק קבוצה המשויכת לחתונות' : 'מחיקת קבוצה'}
                    className="rounded-lg p-2 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 grid gap-3 border-t border-stone-100 pt-3 dark:border-stone-800 sm:grid-cols-[repeat(3,minmax(7rem,1fr))_auto] sm:items-end">
                  {([
                    ['textColor', 'צבע הטקסט'],
                    ['backgroundColor', 'צבע הרקע'],
                    ['borderColor', 'צבע המסגרת'],
                  ] as const).map(([field, title]) => (
                    <label key={field} className="flex items-center justify-between gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                      {title}
                      <input
                        type="color"
                        value={group[field]}
                        aria-label={`${title} של הקבוצה ${group.name}`}
                        onChange={(event) => setDraftGroups((current) => current.map((item) =>
                          item.id === group.id ? { ...item, [field]: event.target.value } : item
                        ))}
                        disabled={isSaving}
                        className="h-9 w-12 cursor-pointer rounded border border-stone-300 bg-white p-1 disabled:cursor-not-allowed dark:border-stone-700 dark:bg-stone-950"
                      />
                    </label>
                  ))}
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <span
                      className="inline-flex max-w-full items-center justify-center rounded-full border px-2.5 py-1 text-center text-xs font-semibold"
                      style={{
                        color: group.textColor,
                        backgroundColor: group.backgroundColor,
                        borderColor: group.borderColor,
                        borderStyle: 'solid',
                        borderWidth: '1px',
                      }}
                    >
                      {group.name || 'תצוגה מקדימה'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftGroups((current) => current.map((item) =>
                        item.id === group.id ? { ...item, ...DEFAULT_WEDDING_GROUP_STYLE } : item
                      ))}
                      disabled={isSaving}
                      aria-label={`איפוס העיצוב של הקבוצה ${group.name}`}
                      title="איפוס עיצוב"
                      className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-800"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-stone-100 pt-3 dark:border-stone-800">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                    <input
                      type="checkbox"
                      checked={group.borderEnabled}
                      aria-label={`הצגת מסגרת מלאה לקבוצה ${group.name}`}
                      onChange={(event) => setDraftGroups((current) => current.map((item) =>
                        item.id === group.id ? { ...item, borderEnabled: event.target.checked } : item
                      ))}
                      disabled={isSaving}
                      className="accent-amber-700"
                    />
                    מסגרת מלאה לתיבת החתונה
                  </label>
                  <label className="inline-flex items-center gap-3 text-xs font-semibold text-stone-700 dark:text-stone-300">
                    עובי מסגרת התיבה
                    <input
                      type="range"
                      min="1"
                      max="6"
                      step="1"
                      value={group.borderWidth}
                      aria-label={`עובי המסגרת לקבוצה ${group.name}`}
                      onChange={(event) => setDraftGroups((current) => current.map((item) =>
                        item.id === group.id ? { ...item, borderWidth: Number(event.target.value) } : item
                      ))}
                      disabled={!group.borderEnabled || isSaving}
                      className="accent-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <span className="min-w-8 text-stone-500">{group.borderWidth}px</span>
                  </label>
                </div>
                <div className="mt-3 rounded-xl border border-dashed border-stone-300 p-3 dark:border-stone-700">
                  <p className="mb-2 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    תצוגת המסגרת על תיבת חתונה
                  </p>
                  <div
                    className="rounded-lg bg-stone-50 p-3 text-sm font-semibold text-stone-800 dark:bg-stone-900 dark:text-stone-200"
                    style={{
                      borderColor: group.borderColor,
                      borderStyle: 'solid',
                      borderWidth: group.borderEnabled ? `${group.borderWidth}px` : '0px',
                    }}
                  >
                    דוגמה לתיבת חתונה המשויכת לקבוצה ״{group.name}״
                  </div>
                </div>
              </div>
            );
          })}
          {!draftGroups.length && (
            <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600 dark:bg-stone-900 dark:text-stone-400">
              עדיין לא הוגדרו קבוצות. הוסף קבוצה כדי לאפשר שיוך חתונות והרשמה לדיוור.
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newGroupName}
            maxLength={100}
            onChange={(event) => setNewGroupName(event.target.value)}
            disabled={isSaving}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addGroup();
              }
            }}
            placeholder="שם קבוצה חדשה"
            className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
          <button
            type="button"
            onClick={() => void addGroup()}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
          >
            <Plus className="h-4 w-4" />
            הוספה
          </button>
          <button
            type="button"
            onClick={() => void saveGroups()}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-900 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            שמירת קבוצות
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
        <h4 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
          תוויות נוי לחתונות
        </h4>
        <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
          תוויות נוי הן טקסט שמוצג ליד תווית הקבוצה בכרטיס החתונה. הן אינן משפיעות על שיוך, סינון או דיוור.
          לכל תווית אפשר להגדיר צבעים, ואם מפעילים בה מסגרת מלאה היא קובעת את מסגרת כרטיס החתונה גם כשהחתונה משויכת לקבוצה אחרת.
          כשמסומנות כמה תוויות עם מסגרת מלאה, המסגרת העבה ביותר נבחרת.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          לאחר שינוי עיצוב תווית, יש לסנכרן מחדש תמונות כרטיסיות שכבר נוצרו בלשונית ״ניהול מיילים״.
        </p>
        <div className="mt-5 space-y-3">
          {draftLabels.map((label) => (
            <div key={label.id} className="grid gap-3 rounded-xl border border-stone-200 p-3 dark:border-stone-700 sm:grid-cols-[minmax(8rem,1fr)_repeat(3,minmax(7rem,auto))_auto] sm:items-end">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                שם התווית
                <input
                  type="text"
                  value={label.name}
                  maxLength={60}
                  onChange={(event) => setDraftLabels((current) => current.map((item) =>
                    item.id === label.id ? { ...item, name: event.target.value } : item
                  ))}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                />
              </label>
              {([
                ['textColor', 'צבע הטקסט'],
                ['backgroundColor', 'צבע הרקע'],
                ['borderColor', 'צבע המסגרת'],
              ] as const).map(([field, title]) => (
                <label key={field} className="flex items-center justify-between gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {title}
                  <input
                    type="color"
                    value={label[field]}
                    aria-label={`${title} של ${label.name}`}
                    onChange={(event) => setDraftLabels((current) => current.map((item) =>
                      item.id === label.id ? { ...item, [field]: event.target.value } : item
                    ))}
                    className="h-9 w-12 cursor-pointer rounded border border-stone-300 bg-white p-1 dark:border-stone-700 dark:bg-stone-950"
                  />
                </label>
              ))}
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-stone-100 pt-3 dark:border-stone-800 sm:col-span-full">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={label.borderEnabled}
                    aria-label={`הצגת מסגרת מלאה מתווית הנוי ${label.name}`}
                    onChange={(event) => setDraftLabels((current) => current.map((item) =>
                      item.id === label.id ? { ...item, borderEnabled: event.target.checked } : item
                    ))}
                    disabled={isSaving}
                    className="accent-amber-700"
                  />
                  מסגרת מלאה לתיבת החתונה
                </label>
                <label className="inline-flex items-center gap-3 text-xs font-semibold text-stone-700 dark:text-stone-300">
                  עובי מסגרת התיבה
                  <input
                    type="range"
                    min="1"
                    max="6"
                    step="1"
                    value={label.borderWidth}
                    aria-label={`עובי המסגרת לתווית הנוי ${label.name}`}
                    onChange={(event) => setDraftLabels((current) => current.map((item) =>
                      item.id === label.id ? { ...item, borderWidth: Number(event.target.value) } : item
                    ))}
                    disabled={!label.borderEnabled || isSaving}
                    className="accent-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <span className="min-w-8 text-stone-500">{label.borderWidth}px</span>
                </label>
              </div>
              <div className="mt-3 rounded-xl border border-dashed border-stone-300 p-3 dark:border-stone-700 sm:col-span-full">
                <p className="mb-2 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  תצוגת מסגרת תווית הנוי
                </p>
                <div
                  className="rounded-lg bg-stone-50 p-3 text-sm font-semibold text-stone-800 dark:bg-stone-900 dark:text-stone-200"
                  style={{
                    borderColor: label.borderColor,
                    borderStyle: 'solid',
                    borderWidth: label.borderEnabled ? `${label.borderWidth}px` : '0px',
                  }}
                >
                  דוגמה לכרטיס חתונה עם תווית ״{label.name}״
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <span
                  className="inline-flex max-w-full items-center justify-center rounded-full border px-2.5 py-1 text-center text-xs font-semibold"
                  style={{
                    color: label.textColor,
                    backgroundColor: label.backgroundColor,
                    borderColor: label.borderColor,
                  }}
                >
                  {label.name || 'תצוגה מקדימה'}
                </span>
                <button
                  type="button"
                  onClick={() => setDraftLabels((current) => current.map((item) =>
                    item.id === label.id ? {
                      ...item,
                      textColor: '#78350f',
                      backgroundColor: '#fef3c7',
                      borderColor: '#f59e0b',
                      borderEnabled: false,
                      borderWidth: 1,
                    } : item
                  ))}
                  disabled={isSaving}
                  aria-label={`איפוס הצבעים של התווית ${label.name}`}
                  title="איפוס צבעים"
                  className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDraftLabels((current) => current.filter((item) => item.id !== label.id))}
                  disabled={isSaving}
                  aria-label={`מחיקת התווית ${label.name}`}
                  className="rounded-lg p-2 text-red-700 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          {!draftLabels.length && (
            <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600 dark:bg-stone-900 dark:text-stone-400">
              עדיין לא הוגדרו תוויות נוי.
            </p>
          )}
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newLabelName}
            maxLength={60}
            onChange={(event) => setNewLabelName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addLabel();
              }
            }}
            placeholder="שם תווית חדשה"
            className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
          <button
            type="button"
            onClick={addLabel}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
          >
            <Plus className="h-4 w-4" />
            הוספת תווית
          </button>
          <button
            type="button"
            onClick={() => void saveLabels()}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-900 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            שמירת תוויות
          </button>
        </div>
      </section>

      {status && (
        <p
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border p-3 text-sm ${
            status.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          {status.text}
        </p>
      )}
    </div>
  );
};
