import React, { useEffect, useState } from 'react';
import { CheckCircle, Download, Headphones, Loader2, Phone, RefreshCw, Save, ShieldCheck, TestTube2, Volume2 } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { auth, functions, weddingAudioPreviewEndpoint, yemotAudioEndpoint } from '../lib/firebase';
import { useWeddings } from '../context/WeddingsContext';
import { formatWeddingLocation } from '../utils/hebrewDate';

interface Subscriber {
  id: string;
  phone: string;
  status: 'pending' | 'active' | 'unsubscribed';
  createdAt: string | null;
}

interface TelephonySettings {
  lineNumber?: string;
  callTime?: string;
  detailsExtension?: string;
  sendEnabled?: boolean;
}

interface TelephonyStatus {
  settings: TelephonySettings;
  tokenConfigured: boolean;
  subscribers: Subscriber[];
}

interface YemotAudioFile {
  name: string;
  path: string;
  fileType: string;
  size: number | null;
  duration: number | null;
  modifiedAt: string | null;
}

interface YemotAudioLibrary {
  folder: string;
  files: YemotAudioFile[];
}

interface WeddingRecordingGroup {
  date: string;
  weddings: ReturnType<typeof useWeddings>['weddings'];
}

function getTelephonyErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') return fallback;
  const details = error as { code?: unknown; message?: unknown };
  const code = typeof details.code === 'string' ? details.code : '';
  const message = typeof details.message === 'string' ? details.message : '';

  if (code === 'functions/invalid-argument' || code === 'functions/failed-precondition') {
    return message || fallback;
  }
  if (code === 'functions/permission-denied') {
    return 'אין לחשבון המחובר הרשאת מנהל לבצע פעולה זו.';
  }
  if (code === 'functions/unavailable' || code === 'functions/not-found') {
    return `${fallback} Cloud Functions אינן זמינות או שעדיין לא נפרסו.`;
  }
  return `${fallback}${code ? ` (קוד שגיאה: ${code})` : ''}`;
}

function weddingPreviewNarration(weddings: WeddingRecordingGroup['weddings']): string {
  const clean = (value: string | undefined) => String(value || '').replace(/\s+/g, ' ').trim();
  return weddings.map((wedding, index) => {
    const parts = [
      `${index === 0 ? 'פרטי השמחה' : 'חתונה נוספת באותו יום'}: חתונת ${clean(wedding.groomTitle)} ${clean(wedding.groomName)}`,
      wedding.groomParents ? `בן ${clean(wedding.groomParents)}` : '',
      `עם ${clean(wedding.brideTitle)} ${clean(wedding.brideName)}`,
      wedding.brideParents ? `בת ${clean(wedding.brideParents)}` : '',
      `ביום ${clean(wedding.dayOfWeekHebrew)} ${clean(wedding.dateHebrew)}`,
      wedding.receptionTime ? `קבלת פנים בשעה ${clean(wedding.receptionTime)}` : '',
      `באולם ${clean(formatWeddingLocation(wedding))}`,
      wedding.address ? `בכתובת ${clean(wedding.address)}` : '',
    ];
    return `${parts.filter(Boolean).join('. ')}.`;
  }).join(' ');
}

function speakWeddingPreview(text: string): void {
  if (!('speechSynthesis' in window)) {
    throw new Error('הדפדפן אינו תומך בהשמעת דיבור. נסה להשתמש בדפדפן עדכני.');
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'he-IL';
  utterance.rate = 0.95;
  const hebrewVoice = window.speechSynthesis.getVoices()
    .find((voice) => voice.lang.toLowerCase().startsWith('he'));
  if (hebrewVoice) utterance.voice = hebrewVoice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

export const TelephonyManager: React.FC = () => {
  const { weddings } = useWeddings();
  const [settings, setSettings] = useState<TelephonySettings>({
    lineNumber: '',
    callTime: '10:00',
    detailsExtension: '',
    sendEnabled: false,
  });
  const [apiToken, setApiToken] = useState('');
  const [tokenConfigured, setTokenConfigured] = useState(false);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [updatingSubscriberId, setUpdatingSubscriberId] = useState<string | null>(null);
  const [audioFiles, setAudioFiles] = useState<YemotAudioFile[]>([]);
  const [audioFolder, setAudioFolder] = useState('');
  const [isRefreshingAudio, setIsRefreshingAudio] = useState(false);
  const [generatingWeddingId, setGeneratingWeddingId] = useState<string | null>(null);
  const [previewingWeddingId, setPreviewingWeddingId] = useState<string | null>(null);
  const [loadingAudioPath, setLoadingAudioPath] = useState<string | null>(null);
  const [currentAudio, setCurrentAudio] = useState<{ key: string; name: string; url: string } | null>(null);
  const [currentSpeech, setCurrentSpeech] = useState<{ name: string; text: string } | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadStatus = async () => {
    const call = httpsCallable<void, TelephonyStatus>(functions, 'getTelephonySettings');
    const result = await call();
    setSettings({
      lineNumber: result.data.settings.lineNumber || '',
      callTime: result.data.settings.callTime || '10:00',
      detailsExtension: result.data.settings.detailsExtension || '',
      sendEnabled: result.data.settings.sendEnabled === true,
    });
    setTokenConfigured(result.data.tokenConfigured);
    setSubscribers(result.data.subscribers);
    return result.data.tokenConfigured;
  };

  const refreshAudioFiles = async () => {
    setIsRefreshingAudio(true);
    try {
      const call = httpsCallable<void, YemotAudioLibrary>(functions, 'getYemotAudioFiles');
      const result = await call();
      setAudioFolder(result.data.folder);
      setAudioFiles(result.data.files);
    } catch (error) {
      console.error('Failed to list Yemot audio files:', error);
      setMessage({ type: 'error', text: 'טעינת קובצי השמע מהשלוחה נכשלה. בדוק את קוד ה-API ואת הגדרת השלוחה.' });
    } finally {
      setIsRefreshingAudio(false);
    }
  };

  useEffect(() => {
    loadStatus()
      .then((hasToken) => hasToken ? refreshAudioFiles() : undefined)
      .catch((error) => {
        console.error('Failed to load phone notification settings:', error);
        setMessage({ type: 'error', text: 'טעינת הגדרות הקו נכשלה. בדוק הרשאות ופריסת Cloud Functions.' });
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => () => {
    if (currentAudio) URL.revokeObjectURL(currentAudio.url);
  }, [currentAudio]);

  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      const call = httpsCallable<
        TelephonySettings & { apiToken: string },
        { ok: boolean; tokenConfigured: boolean }
      >(functions, 'saveTelephonySettings');
      const result = await call({ ...settings, apiToken });
      setTokenConfigured(result.data.tokenConfigured);
      setApiToken('');
      setMessage({ type: 'success', text: 'הגדרות הקו נשמרו. קוד ה-API מאוחסן ב-Secret Manager ולא מוצג באתר.' });
      try {
        const hasToken = await loadStatus();
        if (hasToken) await refreshAudioFiles();
      } catch (refreshError) {
        console.error('Settings saved, but refreshing telephony status failed:', refreshError);
        setMessage({
          type: 'error',
          text: 'ההגדרות נשמרו, אך טעינת הנתונים מחדש נכשלה. רענן את המסך ובדוק ש-Cloud Functions פרוסות.',
        });
      }
    } catch (error) {
      console.error('Failed to save phone notification settings:', error);
      setMessage({
        type: 'error',
        text: getTelephonyErrorMessage(error, 'שמירת ההגדרות נכשלה.'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const testConnection = async () => {
    setIsTesting(true);
    setMessage(null);
    try {
      const call = httpsCallable<void, { ok: boolean; message: string }>(functions, 'testYemotConnection');
      const result = await call();
      setMessage({ type: 'success', text: result.data.message });
    } catch (error) {
      console.error('Read-only Yemot API test failed:', error);
      setMessage({
        type: 'error',
        text: 'בדיקת החיבור נכשלה. לא בוצעה שיחה ולא נשלח צינתוק; בדוק את קוד ה-API והרשאות החשבון.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const setSubscriberStatus = async (subscriber: Subscriber, active: boolean) => {
    setUpdatingSubscriberId(subscriber.id);
    setMessage(null);
    try {
      const call = httpsCallable<
        { subscriberId: string; active: boolean },
        { ok: boolean }
      >(functions, 'setPhoneSubscriberStatus');
      await call({ subscriberId: subscriber.id, active });
      await loadStatus();
      setMessage({
        type: 'success',
        text: active ? 'המספר הופעל לקבלת צינתוקים.' : 'המספר הושהה ולא יקבל צינתוקים.',
      });
    } catch (error) {
      console.error('Failed to update phone subscriber:', error);
      setMessage({ type: 'error', text: 'עדכון סטטוס ההרשמה נכשל.' });
    } finally {
      setUpdatingSubscriberId(null);
    }
  };

  const downloadSubscribers = () => {
    const csv = [
      'phone,status,registeredAt',
      ...subscribers.map((subscriber) =>
        [subscriber.phone, subscriber.status, subscriber.createdAt || '']
          .map((value) => `"${value.replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'phone-notification-subscribers.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const generateWeddingAudio = async (weddingIds: string[], groupKey: string) => {
    setGeneratingWeddingId(groupKey);
    setMessage(null);
    try {
      const call = httpsCallable<
        { weddingIds: string[] },
        { ok: boolean; path: string; filename: string; bytes: number; message: string }
      >(functions, 'generateWeddingRecording');
      const result = await call({ weddingIds });
      setMessage({ type: 'success', text: result.data.message });
      await refreshAudioFiles();
    } catch (error) {
      console.error('Failed to generate wedding recording:', error);
      setMessage({
        type: 'error',
        text: 'יצירת ההקלטה או העלאתה נכשלה. בדוק שה-Text-to-Speech API פעיל, שהשלוחה קיימת ושקוד ה-API תקין.',
      });
    } finally {
      setGeneratingWeddingId(null);
    }
  };

  const previewWeddingAudio = async (
    weddingIds: string[],
    weddingName: string,
    groupWeddings: WeddingRecordingGroup['weddings'],
    groupKey: string,
  ) => {
    setPreviewingWeddingId(groupKey);
    setMessage(null);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    try {
      if (!auth.currentUser) throw new Error('אין חיבור לחשבון כדי לבקש תצוגת קול מהשרת.');
      const idToken = await auth.currentUser.getIdToken();
      const url = new URL(weddingAudioPreviewEndpoint);
      url.searchParams.set('weddingIds', weddingIds.join(','));
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!response.ok) {
        const errorBody = await response.json() as { error?: string };
        throw new Error(errorBody?.error || `Preview request failed with HTTP ${response.status}`);
      }
      const audioUrl = URL.createObjectURL(await response.blob());
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setCurrentSpeech(null);
      setCurrentAudio({
        key: `preview:${groupKey}`,
        name: `תצוגה — ${weddingName}`,
        url: audioUrl,
      });
    } catch (error) {
      console.warn('Cloud wedding recording preview is unavailable; using browser speech:', error);
      try {
        const text = weddingPreviewNarration(groupWeddings);
        speakWeddingPreview(text);
        setCurrentAudio(null);
        setCurrentSpeech({ name: weddingName, text });
        setMessage({
          type: 'success',
          text: 'התצוגה מושמעת בקול העברי הזמין בדפדפן. היא אינה דורשת קוד API של ימות המשיח; הקול עשוי להיות שונה מהקובץ שייווצר בשרת.',
        });
      } catch (speechError) {
        setMessage({
          type: 'error',
          text: `יצירת תצוגת ההאזנה נכשלה: ${speechError instanceof Error ? speechError.message : 'יש לבדוק את הגדרות הקול בדפדפן.'}`,
        });
      }
    } finally {
      setPreviewingWeddingId(null);
    }
  };

  const playBrowserWeddingPreview = (
    groupWeddings: WeddingRecordingGroup['weddings'],
    weddingName: string,
  ) => {
    try {
      const text = weddingPreviewNarration(groupWeddings);
      speakWeddingPreview(text);
      setCurrentAudio(null);
      setCurrentSpeech({ name: weddingName, text });
      setMessage({
        type: 'success',
        text: 'ההשמעה המקומית הופעלה בקול העברי הזמין בדפדפן. אין צורך בקוד API או בקו; ייתכן שהקול שונה מקובץ ההקלטה.',
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'לא ניתן להשמיע דיבור בדפדפן זה.',
      });
    }
  };

  const playAudioFile = async (file: YemotAudioFile) => {
    if (!auth.currentUser || loadingAudioPath) return;
    setLoadingAudioPath(file.path);
    setMessage(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const url = new URL(yemotAudioEndpoint);
      url.searchParams.set('path', file.path);
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!response.ok) {
        throw new Error(`Audio request failed with HTTP ${response.status}`);
      }
      const audioUrl = URL.createObjectURL(await response.blob());
      setCurrentSpeech(null);
      setCurrentAudio({ key: file.path, name: file.name, url: audioUrl });
    } catch (error) {
      console.error('Failed to play Yemot audio file:', error);
      setMessage({ type: 'error', text: `לא ניתן להשמיע את הקובץ ${file.name}. בדוק הרשאות API וחיבור לקו.` });
    } finally {
      setLoadingAudioPath(null);
    }
  };

  const israelToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const upcomingWeddings = weddings
    .filter((wedding) => wedding.dateGregorian >= israelToday)
    .sort((left, right) => left.dateGregorian.localeCompare(right.dateGregorian));
  const weddingsByDay = new Map<string, WeddingRecordingGroup['weddings']>();
  upcomingWeddings.forEach((wedding) => {
    const group = weddingsByDay.get(wedding.dateGregorian) || [];
    group.push(wedding);
    weddingsByDay.set(wedding.dateGregorian, group);
  });
  const upcomingWeddingGroups = Array.from(weddingsByDay, ([date, dayWeddings]) => ({
    date,
    weddings: dayWeddings,
  }));

  return (
    <div className="max-w-4xl space-y-6" dir="rtl">
      <div className="bg-white dark:bg-[#141210] p-5 sm:p-7 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 flex items-center justify-center">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">ניהול הקו והצינתוקים</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
              המפתח נשמר בשרת בלבד. בדיקת החיבור היא לקריאה בלבד ואינה מפעילה שיחה או צינתוק.
            </p>
          </div>
        </div>

        {message && (
          <div
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`mb-4 p-3 rounded-xl text-sm ${
              message.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {isLoading ? (
          <div className="py-8 flex justify-center text-amber-700"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : (
          <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
            <label className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              מספר קו ימות המשיח
              <input
                type="tel"
                inputMode="tel"
                value={settings.lineNumber || ''}
                onChange={(event) => setSettings({ ...settings, lineNumber: event.target.value })}
                required
                className="mt-1.5 w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5"
              />
            </label>
            <label className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              שעת צינתוק (שעון ישראל)
              <input
                type="time"
                value={settings.callTime || ''}
                onChange={(event) => setSettings({ ...settings, callTime: event.target.value })}
                required
                className="mt-1.5 w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5"
              />
            </label>
            <label className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              שלוחה לשמיעת פרטי החתונה
              <input
                inputMode="numeric"
                value={settings.detailsExtension || ''}
                onChange={(event) => setSettings({ ...settings, detailsExtension: event.target.value })}
                required
                className="mt-1.5 w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5"
              />
            </label>
            <label className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              קוד API חדש (ריק = להשאיר את הקוד השמור)
              <input
                type="password"
                autoComplete="new-password"
                value={apiToken}
                onChange={(event) => setApiToken(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5"
              />
              <span className="block mt-1 text-xs text-stone-500">
                מצב הקוד: {tokenConfigured ? 'קיים ושמור באופן מאובטח' : 'טרם הוגדר'}
              </span>
            </label>

            <label className="sm:col-span-2 flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-950 dark:text-amber-100">
              <input
                type="checkbox"
                checked={settings.sendEnabled === true}
                onChange={(event) => setSettings({ ...settings, sendEnabled: event.target.checked })}
                className="mt-1 accent-amber-700"
              />
              <span>
                הפעלת שליחה אוטומטית. הצינתוק יישלח פעם אחת ביום החתונה בשעה שנבחרה, למספרים שנרשמו באתר.
                לפני הפעלה, יש לוודא שהודעת הצינתוק והפניה לשלוחה הוגדרו בקו ימות המשיח.
              </span>
            </label>

            <div className="sm:col-span-2 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-bold disabled:opacity-60"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                שמירת הגדרות
              </button>
              <button
                type="button"
                onClick={testConnection}
                disabled={isTesting || !tokenConfigured}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 disabled:opacity-50"
              >
                {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <TestTube2 className="w-4 h-4" />}
                בדיקת API לקריאה בלבד
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 p-3 rounded-xl bg-stone-50 dark:bg-stone-900 text-xs text-stone-600 dark:text-stone-400 flex gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span>
            מספרי הנרשמים נשמרים ברשימה פרטית באתר ונשלחים ישירות ל-API בעת הצינתוק; הם אינם מתווספים לרשימת תפוצה
            פנימית בחשבון ימות המשיח. הצינתוק אינו מופעל עד שתסמן הפעלה ותשמור. הודעת הקו והשלוחה חייבות להיות
            מוקלטות ומוגדרות בנפרד במערכת ימות המשיח.
          </span>
        </div>
      </div>

      <div className="bg-white dark:bg-[#141210] p-5 sm:p-7 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 flex items-center justify-center">
            <Volume2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">הקלטות לחתונות</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
              השמעה בדפדפן פועלת בלי קו או קוד API, באמצעות הקול שמותקן במכשיר. תצוגת קול מהשרת והעלאה לימות המשיח
              דורשות שירות Text-to-Speech פעיל; העלאה דורשת גם קוד API ושלוחה, והשירות עשוי להיות כרוך בחיוב.
            </p>
          </div>
        </div>

        {upcomingWeddings.length === 0 ? (
          <p className="text-sm text-stone-500">אין חתונות עתידיות בלוח שניתן להקליט.</p>
        ) : (
          <div className="max-h-72 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-sm text-right">
              <thead className="sticky top-0 bg-stone-50 dark:bg-stone-900 text-stone-600 dark:text-stone-300">
                <tr><th className="p-3">חתונה</th><th className="p-3">תאריך</th><th className="p-3">פעולות</th></tr>
              </thead>
              <tbody>
                {upcomingWeddingGroups.map((group) => {
                  const groupKey = group.date;
                  const weddingIds = group.weddings.map((wedding) => wedding.id);
                  const weddingNames = group.weddings.map((wedding) => `${wedding.groomName} ו${wedding.brideName}`).join(' | ');
                  return (
                  <tr key={group.date} className="border-t border-stone-100 dark:border-stone-800">
                    <td className="p-3">{weddingNames}</td>
                    <td className="p-3">{group.weddings[0].dateHebrew}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-x-3 gap-y-2">
                        <button
                          type="button"
                          onClick={() => previewWeddingAudio(weddingIds, weddingNames, group.weddings, groupKey)}
                          disabled={previewingWeddingId !== null || generatingWeddingId !== null}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 underline disabled:opacity-50"
                        >
                          {previewingWeddingId === groupKey
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <Headphones className="w-4 h-4" />}
                          האזנה לתצוגה ללא קוד קו
                        </button>
                        <button
                          type="button"
                          onClick={() => playBrowserWeddingPreview(group.weddings, weddingNames)}
                          disabled={previewingWeddingId !== null || generatingWeddingId !== null}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800 dark:text-sky-300 underline disabled:opacity-50"
                        >
                          <Headphones className="w-4 h-4" />
                          השמעה בדפדפן ללא API
                        </button>
                        <button
                          type="button"
                          onClick={() => generateWeddingAudio(weddingIds, groupKey)}
                          disabled={!tokenConfigured || !settings.detailsExtension || generatingWeddingId !== null || previewingWeddingId !== null}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 underline disabled:opacity-50"
                        >
                          {generatingWeddingId === groupKey
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <Volume2 className="w-4 h-4" />}
                          {group.weddings.length > 1 ? 'יצירה והעלאת הקלטה משותפת' : 'יצירה והעלאה'}
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-stone-500">
          הקבצים נשמרים בתיקיית השלוחה {settings.detailsExtension || '—'} בשם ייחודי ואינם מחליפים קובץ קיים.
          העלאת הקובץ אינה משנה את ניתוב הקו; יש להגדיר בימות המשיח שהשלוחה תשמיע קבצים מתיקייה זו.
        </p>
      </div>

      <div className="bg-white dark:bg-[#141210] p-5 sm:p-7 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">האזנה לקובצי השמע בקו</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              כל קובצי השמע שבתיקיית השלוחה המוגדרת{audioFolder ? ` (${audioFolder})` : ''}.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshAudioFiles}
            disabled={isRefreshingAudio || !tokenConfigured}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-semibold disabled:opacity-50"
          >
            {isRefreshingAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            רענון הקלטות
          </button>
        </div>
        {!tokenConfigured ? (
          <p className="text-sm text-stone-500">יש לשמור תחילה קוד API תקין כדי לטעון ולהשמיע קבצים מהקו.</p>
        ) : audioFiles.length === 0 ? (
          <p className="text-sm text-stone-500">לא נמצאו קובצי שמע בתיקיית השלוחה.</p>
        ) : (
          <div className="space-y-3">
            <div className="max-h-72 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-sm text-right">
                <thead className="sticky top-0 bg-stone-50 dark:bg-stone-900 text-stone-600 dark:text-stone-300">
                  <tr><th className="p-3">קובץ</th><th className="p-3">גודל</th><th className="p-3">האזנה</th></tr>
                </thead>
                <tbody>
                  {audioFiles.map((file) => (
                    <tr key={file.path} className="border-t border-stone-100 dark:border-stone-800">
                      <td className="p-3 break-all" dir="ltr">{file.name}</td>
                      <td className="p-3">{file.size === null ? '—' : `${Math.ceil(file.size / 1024)} KB`}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => playAudioFile(file)}
                          disabled={loadingAudioPath !== null}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 underline disabled:opacity-50"
                        >
                          {loadingAudioPath === file.path
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <Headphones className="w-4 h-4" />}
                          האזנה
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {currentAudio && (
              <audio
                key={currentAudio.key}
                controls
                autoPlay
                src={currentAudio.url}
                className="w-full"
                aria-label={`האזנה לקובץ ${currentAudio.name}`}
              />
            )}
            {currentSpeech && (
              <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
                <span className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  תצוגת דיבור בדפדפן: {currentSpeech.name}
                </span>
                <button
                  type="button"
                  onClick={() => speakWeddingPreview(currentSpeech.text)}
                  className="text-xs font-bold text-emerald-800 dark:text-emerald-300 underline"
                >
                  השמעה חוזרת
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.speechSynthesis.cancel();
                    setCurrentSpeech(null);
                  }}
                  className="text-xs font-bold text-stone-700 dark:text-stone-300 underline"
                >
                  עצירה
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-[#141210] p-5 sm:p-7 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">נרשמים לצינתוקים</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {subscribers.filter((subscriber) => subscriber.status === 'active').length} פעילים •{' '}
              {subscribers.filter((subscriber) => subscriber.status === 'pending').length} הרשמות ישנות שממתינות לטיפול
            </p>
          </div>
          <button
            type="button"
            onClick={downloadSubscribers}
            disabled={subscribers.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-semibold disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            הורדת רשימה כ-CSV
          </button>
        </div>
        {subscribers.length === 0 ? (
          <p className="text-sm text-stone-500">עדיין אין נרשמים.</p>
        ) : (
          <div className="max-h-72 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-sm text-right">
              <thead className="sticky top-0 bg-stone-50 dark:bg-stone-900 text-stone-600 dark:text-stone-300">
                <tr><th className="p-3">טלפון</th><th className="p-3">סטטוס</th><th className="p-3">תאריך הרשמה</th><th className="p-3">פעולות</th></tr>
              </thead>
              <tbody>
                {subscribers.map((subscriber) => (
                  <tr key={subscriber.id} className="border-t border-stone-100 dark:border-stone-800">
                    <td className="p-3" dir="ltr">{subscriber.phone}</td>
                    <td className="p-3">
                      {subscriber.status === 'active' ? 'פעיל' : subscriber.status === 'pending' ? 'ממתין לאישור' : 'הוסר'}
                    </td>
                    <td className="p-3">{subscriber.createdAt ? new Date(subscriber.createdAt).toLocaleDateString('he-IL') : '—'}</td>
                    <td className="p-3">
                      {subscriber.status !== 'unsubscribed' && (
                        <button
                          type="button"
                          disabled={updatingSubscriberId === subscriber.id}
                          onClick={() => setSubscriberStatus(subscriber, subscriber.status !== 'active')}
                          className={`text-xs font-bold underline disabled:opacity-50 ${
                            subscriber.status === 'active'
                              ? 'text-red-700 dark:text-red-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {updatingSubscriberId === subscriber.id
                            ? 'מעדכן…'
                            : subscriber.status === 'active'
                              ? 'השהיה'
                              : 'הפעלה'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3 flex items-start gap-2 text-xs text-stone-500">
          <CheckCircle className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>ההרשמה כוללת הסכמה מפורשת; בקשת הסרה מבטלת את קבלת הצינתוקים.</span>
        </div>
      </div>
    </div>
  );
};
