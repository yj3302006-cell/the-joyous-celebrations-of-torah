const crypto = require('node:crypto');
const { getAuth } = require('firebase-admin/auth');
const { SecretManagerServiceClient } = require('@google-cloud/secret-manager');
const { TextToSpeechClient } = require('@google-cloud/text-to-speech');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const logger = require('firebase-functions/logger');

initializeApp();

const db = getFirestore();
const secrets = new SecretManagerServiceClient();
const textToSpeech = new TextToSpeechClient();
const REGION = 'europe-west1';
const SECRET_ID = 'YEMOT_API_TOKEN';
const OWNER_EMAILS = new Set([
  'yj330330@gmail.com',
  'g0548533206@gmail.com',
  'yj3302006@gmail.com',
]);
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';
const SUBSCRIPTION_COLLECTION = 'phoneSubscribers';
const SETTINGS_PATH = 'systemConfig/telephony';

function normalizePhone(value) {
  const digits = String(value || '').replace(/[^\d]/g, '');
  if (digits.startsWith('972')) return `0${digits.slice(3)}`;
  if (digits.startsWith('5') && digits.length === 9) return `0${digits}`;
  return digits;
}

function phoneHash(phone) {
  return crypto.createHash('sha256').update(phone).digest('hex');
}

async function requireAdmin(request) {
  const email = request.auth?.token?.email?.toLowerCase();
  const uid = request.auth?.uid;
  if (!email || !uid) throw new HttpsError('unauthenticated', 'נדרשת התחברות מנהל.');
  if (OWNER_EMAILS.has(email)) return;

  const [uidAdmin, emailAdmin] = await Promise.all([
    db.doc(`admins/${uid}`).get(),
    db.doc(`admins/${email}`).get(),
  ]);
  const admin = emailAdmin.exists ? emailAdmin.data() : uidAdmin.exists ? uidAdmin.data() : null;
  if (admin?.role !== 'מנהל תוכן') {
    throw new HttpsError('permission-denied', 'אין הרשאת ניהול לפעולה זו.');
  }
}

function getSecretName() {
  return `projects/${process.env.GCLOUD_PROJECT}/secrets/${SECRET_ID}`;
}

function secretManagerPermissionError(error) {
  if (error.code === 7 || error.code === 'PERMISSION_DENIED') {
    return new HttpsError(
      'failed-precondition',
      'אין לפונקציית Firebase הרשאות Secret Manager. יש להעניק לחשבון השירות roles/secretmanager.secretVersionAdder ו-roles/secretmanager.secretAccessor, וכן הרשאת יצירת סוד (או ליצור מראש את YEMOT_API_TOKEN), ולהפעיל את Secret Manager API.'
    );
  }
  return error;
}

async function storeYemotToken(token) {
  const secretName = getSecretName();
  try {
    await secrets.createSecret({
      parent: `projects/${process.env.GCLOUD_PROJECT}`,
      secretId: SECRET_ID,
      secret: { replication: { automatic: {} } },
    });
  } catch (error) {
    if (error.code !== 6) throw secretManagerPermissionError(error);
  }

  try {
    await secrets.addSecretVersion({
      parent: secretName,
      payload: { data: Buffer.from(token, 'utf8') },
    });
  } catch (error) {
    throw secretManagerPermissionError(error);
  }
}

async function getYemotToken() {
  const [version] = await secrets.accessSecretVersion({
    name: `${getSecretName()}/versions/latest`,
  });
  const token = version.payload?.data?.toString('utf8');
  if (!token) throw new Error('Yemot API token is empty');
  return token;
}

async function yemotRequest(method, parameters) {
  const url = new URL(`https://www.call2all.co.il/ym/api/${method}`);
  const { token, ...queryParameters } = parameters;
  for (const [key, value] of Object.entries(queryParameters)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    headers: token ? { authorization: String(token) } : {},
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Yemot API returned HTTP ${response.status}`);

  const result = await response.json();
  if (result.responseStatus && result.responseStatus !== 'OK') {
    throw new Error(`Yemot API returned ${result.responseStatus}`);
  }
  return result;
}

function getWeddingRecordingFolder(extension) {
  if (!/^[0-9*#]{1,12}$/.test(String(extension || ''))) {
    throw new HttpsError('failed-precondition', 'יש להגדיר שלוחה תקינה לפני יצירת הקלטות.');
  }
  return `ivr2:/${extension}/`;
}

function normalizeIvrPath(path) {
  return String(path || '').replace(/^ivr2:(?!\/)/i, 'ivr2:/');
}

function getAudioFilesFromDirectory(directory) {
  const entries = [
    ...(Array.isArray(directory.files) ? directory.files : []),
    ...(Array.isArray(directory.messages) ? directory.messages : []),
  ];
  const audioExtensions = /\.(mp3|wav|ogg|gsm|alaw|ulaw)$/i;

  const audioFiles = entries
    .filter((entry) => typeof entry.name === 'string' && audioExtensions.test(entry.name))
    .map((entry) => ({
      name: entry.name,
      path: normalizeIvrPath(
        typeof entry.what === 'string' && entry.what
          ? entry.what
          : `${directory.thisPath || ''}${entry.name}`
      ),
      fileType: entry.fileType || '',
      size: Number.isFinite(Number(entry.size)) ? Number(entry.size) : null,
      duration: Number.isFinite(Number(entry.duration)) ? Number(entry.duration) : null,
      modifiedAt: entry.mtime || null,
    }));
  return [...new Map(audioFiles.map((file) => [file.path, file])).values()];
}

function weddingNarration(wedding) {
  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();
  const parts = [
    `פרטי השמחה: חתונת ${clean(wedding.groomTitle)} ${clean(wedding.groomName)}`,
    wedding.groomParents ? `בן ${clean(wedding.groomParents)}` : '',
    `עם ${clean(wedding.brideTitle)} ${clean(wedding.brideName)}`,
    wedding.brideParents ? `בת ${clean(wedding.brideParents)}` : '',
    `ביום ${clean(wedding.dayOfWeekHebrew)} ${clean(wedding.dateHebrew)}`,
    wedding.receptionTime ? `קבלת פנים בשעה ${clean(wedding.receptionTime)}` : '',
    `באולם ${clean(wedding.hallName)}, ${clean(wedding.city)}`,
    wedding.address ? `בכתובת ${clean(wedding.address)}` : '',
  ];
  return parts.filter(Boolean).join('. ') + '.';
}

function normalizeWeddingIds(value) {
  const ids = Array.isArray(value) ? value : [value];
  const uniqueIds = [...new Set(ids.map((id) => String(id || '')))];
  if (
    uniqueIds.length === 0 ||
    uniqueIds.length > 10 ||
    uniqueIds.some((id) => !/^[A-Za-z0-9_-]{1,128}$/.test(id))
  ) {
    throw new HttpsError('invalid-argument', 'מזהי החתונות אינם תקינים.');
  }
  return uniqueIds;
}

async function getWeddingRecordingData(weddingIds) {
  const snapshots = await db.getAll(...weddingIds.map((id) => db.doc(`weddings/${id}`)));
  if (snapshots.some((snapshot) => !snapshot.exists)) {
    throw new HttpsError('not-found', 'אחת החתונות שנבחרו לא נמצאה בלוח.');
  }

  const weddings = snapshots.map((snapshot) => snapshot.data());
  if (new Set(weddings.map((wedding) => String(wedding.dateGregorian || ''))).size > 1) {
    throw new HttpsError('invalid-argument', 'אפשר לאחד הקלטה רק לחתונות שמתקיימות באותו יום.');
  }

  const narrations = weddings.map(weddingNarration);
  const narration = narrations
    .map((text, index) => index === 0 ? text : `חתונה נוספת באותו יום: ${text.replace(/^פרטי השמחה:\s*/, '')}`)
    .join(' ');
  return { weddings, narration };
}

async function uploadYemotAudio({ token, path, filename, audio }) {
  const url = new URL('https://www.call2all.co.il/ym/api/UploadFile');

  const form = new FormData();
  form.append('token', token);
  form.append('path', path);
  form.append('file', new Blob([audio], { type: 'audio/wav' }), filename);
  const response = await fetch(url, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`Yemot audio upload returned HTTP ${response.status}`);

  const result = await response.json();
  if (result.responseStatus !== 'OK') {
    throw new Error(`Yemot audio upload returned ${result.responseStatus || 'an invalid response'}`);
  }
  return result;
}

async function getYemotAudioFiles(token, folder) {
  const allFiles = [];
  const filesLimit = 100;
  for (let filesFrom = 0; filesFrom <= 10000; filesFrom += filesLimit) {
    const directory = await yemotRequest('GetIVR2Dir', {
      token,
      path: folder,
      filesFrom,
      filesLimit,
    });
    const entryCount = [
      ...(Array.isArray(directory.files) ? directory.files : []),
      ...(Array.isArray(directory.messages) ? directory.messages : []),
    ].length;
    allFiles.push(...getAudioFilesFromDirectory(directory));
    if (entryCount < filesLimit) {
      return [...new Map(allFiles.map((file) => [file.path, file])).values()];
    }
  }
  throw new Error('Yemot audio directory exceeds the supported listing limit');
}

function getAudioContentType(filename) {
  const extension = filename.split('.').pop()?.toLowerCase();
  if (extension === 'mp3') return 'audio/mpeg';
  if (extension === 'ogg') return 'audio/ogg';
  if (extension === 'gsm') return 'audio/gsm';
  return 'audio/wav';
}

function israelDateTime(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ISRAEL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

exports.getTelephonySettings = onCall({ region: REGION }, async (request) => {
  await requireAdmin(request);
  const settingsSnapshot = await db.doc(SETTINGS_PATH).get();
  const subscriberSnapshot = await db.collection(SUBSCRIPTION_COLLECTION).get();

  return {
    settings: settingsSnapshot.exists ? settingsSnapshot.data() : {},
    tokenConfigured: settingsSnapshot.data()?.tokenConfigured === true,
    subscribers: subscriberSnapshot.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        phone: data.phone,
        status: data.status || (data.active ? 'active' : 'pending'),
        createdAt: data.createdAt?.toDate?.().toISOString() || null,
      };
    }),
  };
});

exports.saveTelephonySettings = onCall({ region: REGION }, async (request) => {
  await requireAdmin(request);
  const { lineNumber, callTime, detailsExtension, sendEnabled, apiToken } = request.data || {};
  const normalizedLine = normalizePhone(lineNumber);
  if (!/^0\d{8,9}$/.test(normalizedLine)) {
    throw new HttpsError('invalid-argument', 'יש להזין מספר קו ישראלי תקין.');
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(callTime || ''))) {
    throw new HttpsError('invalid-argument', 'יש לבחור שעה תקינה לצינתוק.');
  }
  const extension = String(detailsExtension || '').trim();
  if (!/^[0-9*#]{1,12}$/.test(extension)) {
    throw new HttpsError('invalid-argument', 'יש להזין מספר שלוחה תקין.');
  }

  const token = String(apiToken || '').trim();
  if (sendEnabled === true && token) {
    throw new HttpsError(
      'failed-precondition',
      'יש לשמור את קוד ה-API ולבדוק את החיבור לפני הפעלת הצינתוקים.'
    );
  }
  if (token) {
    if (token.length < 20 || token.length > 4096) {
      throw new HttpsError('invalid-argument', 'קוד ה-API אינו בפורמט תקין.');
    }
    await storeYemotToken(token);
  }

  const existingSettings = await db.doc(SETTINGS_PATH).get();
  const existingData = existingSettings.data() || {};
  const secretConfigured = sendEnabled === true
    ? (token ? true : await getSecretConfigured())
    : true;
  const verifiedAt = existingData.connectionVerifiedAt?.toDate?.().getTime() || 0;
  if (sendEnabled === true && (
    !secretConfigured ||
    Boolean(token) ||
    Date.now() - verifiedAt > 24 * 60 * 60 * 1000
  )) {
    throw new HttpsError(
      'failed-precondition',
      'לפני הפעלת צינתוקים יש לשמור את קוד ה-API ולבצע בדיקת חיבור מוצלחת ב-24 השעות האחרונות.'
    );
  }

  let tokenConfigured = existingData.tokenConfigured === true;
  if (token) {
    tokenConfigured = true;
  } else if (sendEnabled === true) {
    tokenConfigured = await getSecretConfigured();
  }

  await db.doc(SETTINGS_PATH).set({
    lineNumber: normalizedLine,
    callTime,
    detailsExtension: extension,
    sendEnabled: sendEnabled === true,
    tokenConfigured,
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  return { ok: true, tokenConfigured };
});

async function getSecretConfigured() {
  try {
    await secrets.accessSecretVersion({ name: `${getSecretName()}/versions/latest` });
    return true;
  } catch (error) {
    if (error.code === 5) return false;
    throw secretManagerPermissionError(error);
  }
}

exports.testYemotConnection = onCall({ region: REGION }, async (request) => {
  await requireAdmin(request);
  try {
    const token = await getYemotToken();
    await yemotRequest('GetIVR2DirStats', { token, path: '/' });
    await db.doc(SETTINGS_PATH).set({
      connectionVerifiedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return { ok: true, message: 'החיבור ל-API של ימות המשיח תקין.' };
  } catch (error) {
    logger.warn('Yemot read-only connection test failed', { code: error.code || 'unknown' });
    if (error.code === 7 || error.code === 'PERMISSION_DENIED') {
      throw secretManagerPermissionError(error);
    }
    throw new HttpsError(
      'failed-precondition',
      'בדיקת החיבור נכשלה. בדוק את קוד ה-API והרשאות החשבון; לא בוצעה שיחה ולא נשלח צינתוק.'
    );
  }
});

exports.generateWeddingRecording = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: '512MiB',
  secrets: [SECRET_ID],
}, async (request) => {
  await requireAdmin(request);
  const weddingIds = normalizeWeddingIds(request.data?.weddingIds || request.data?.weddingId);

  const [{ weddings, narration }, settingsSnapshot] = await Promise.all([
    getWeddingRecordingData(weddingIds),
    db.doc(SETTINGS_PATH).get(),
  ]);
  const folder = getWeddingRecordingFolder(settingsSnapshot.data()?.detailsExtension);
  if (narration.length > 4500) {
    throw new HttpsError('invalid-argument', 'פרטי החתונה ארוכים מדי ליצירת הקלטה.');
  }

  try {
    const audio = await synthesizeWeddingAudio(narration);

    const token = await getYemotToken();
    const weddingKey = crypto.createHash('sha256').update([...weddingIds].sort().join('|')).digest('hex').slice(0, 10);
    const contentKey = crypto.createHash('sha256').update(narration).digest('hex').slice(0, 8);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(weddings[0].dateGregorian || ''))
      ? weddings[0].dateGregorian
      : 'undated';
    const revision = crypto.randomBytes(4).toString('hex');
    const filename = `site-wedding-${date}-${weddingKey}-${contentKey}-${revision}.wav`;
    const path = `${folder}${filename}`;
    await uploadYemotAudio({ token, path, filename, audio });
    logger.info('Wedding audio generated and uploaded', {
      weddingIds,
      path,
      bytes: audio.length,
    });
    return {
      ok: true,
      path,
      filename,
      bytes: audio.length,
      message: `ההקלטה נוצרה והועלתה לקו: ${filename}`,
    };
  } catch (error) {
    logger.error('Wedding audio generation or upload failed', {
      weddingIds,
      errorCode: error.code || 'unknown',
    });
    throw new HttpsError(
      'failed-precondition',
      'יצירת ההקלטה או העלאתה לימות המשיח נכשלה. בדוק שה-Text-to-Speech API פעיל, שלשרת יש הרשאות, ושהשלוחה קיימת.'
    );
  }
});

async function synthesizeWeddingAudio(narration) {
  const [synthesis] = await textToSpeech.synthesizeSpeech({
    input: { text: narration },
    voice: { languageCode: 'he-IL', ssmlGender: 'MALE' },
    audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 8000, speakingRate: 0.95 },
  });
  const audio = Buffer.from(synthesis.audioContent || []);
  if (audio.length === 0) throw new Error('Text-to-speech returned empty audio');
  return audio;
}

exports.previewWeddingRecording = onRequest({
  region: REGION,
  timeoutSeconds: 120,
  memory: '512MiB',
  cors: true,
}, async (request, response) => {
  if (request.method !== 'GET') {
    response.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const authorization = String(request.headers.authorization || '');
    const idToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!idToken) {
      response.status(401).json({ error: 'Authentication required' });
      return;
    }
    const identity = await getAuth().verifyIdToken(idToken);
    await requireAdmin({
      auth: { uid: identity.uid, token: { email: identity.email } },
    });

    const queryWeddingIds = String(request.query.weddingIds || request.query.weddingId || '')
      .split(',')
      .filter(Boolean);
    const weddingIds = normalizeWeddingIds(queryWeddingIds);
    const { narration } = await getWeddingRecordingData(weddingIds);
    if (narration.length > 4500) {
      response.status(400).json({ error: 'Wedding details are too long for a recording' });
      return;
    }

    const audio = await synthesizeWeddingAudio(narration);
    response.set('Content-Type', 'audio/wav');
    response.set('Content-Length', String(audio.length));
    response.set('Cache-Control', 'private, no-store, max-age=0');
    response.status(200).send(audio);
  } catch (error) {
    const status = error.code === 'permission-denied'
      ? 403
      : error.code === 'unauthenticated' || error.code === 16
        ? 401
        : error.code === 'not-found'
          ? 404
          : error.code === 'invalid-argument' || error.code === 'failed-precondition'
            ? 400
            : 503;
    logger.error('Wedding recording preview failed', { errorCode: error.code || 'unknown' });
    response.status(status).json({
      error: status === 503
        ? 'Text-to-Speech is unavailable. Enable the API and grant the function service account access.'
        : error.message,
    });
  }
});

exports.getYemotAudioFiles = onCall({
  region: REGION,
  secrets: [SECRET_ID],
}, async (request) => {
  await requireAdmin(request);
  const settingsSnapshot = await db.doc(SETTINGS_PATH).get();
  const folder = getWeddingRecordingFolder(settingsSnapshot.data()?.detailsExtension);
  try {
    const token = await getYemotToken();
    const files = await getYemotAudioFiles(token, folder);
    return { folder, files };
  } catch (error) {
    logger.error('Failed to list Yemot audio files', { errorCode: error.code || 'unknown' });
    throw new HttpsError('failed-precondition', 'לא ניתן לטעון הקלטות מהשלוחה. בדוק את קוד ה-API ואת הגדרת השלוחה.');
  }
});

exports.streamYemotAudioFile = onRequest({
  region: REGION,
  secrets: [SECRET_ID],
  cors: [
    'https://torah-infused-weddings.web.app',
    'https://torah-infused-weddings.firebaseapp.com',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ],
}, async (request, response) => {
  if (request.method !== 'GET') {
    response.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const authorization = String(request.headers.authorization || '');
    const idToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!idToken) {
      response.status(401).json({ error: 'Authentication required' });
      return;
    }
    const identity = await getAuth().verifyIdToken(idToken);
    await requireAdmin({
      auth: { uid: identity.uid, token: { email: identity.email } },
    });

    const requestedPath = normalizeIvrPath(request.query.path);
    if (!/^ivr2:[0-9*#]{1,12}\/[^/\\]+\.(mp3|wav|ogg|gsm|alaw|ulaw)$/i.test(requestedPath)) {
      response.status(400).json({ error: 'Invalid audio path' });
      return;
    }
    const settingsSnapshot = await db.doc(SETTINGS_PATH).get();
    const folder = getWeddingRecordingFolder(settingsSnapshot.data()?.detailsExtension);
    if (!requestedPath.startsWith(folder)) {
      response.status(403).json({ error: 'Audio is outside the configured extension' });
      return;
    }

    const token = await getYemotToken();
    const fileInfo = await yemotRequest('GetFile', { token, what: requestedPath });
    const filename = fileInfo.file?.name || requestedPath.split('/').pop();

    const url = new URL('https://www.call2all.co.il/ym/api/DownloadFile');
    url.searchParams.set('path', requestedPath);
    const audioResponse = await fetch(url, {
      headers: { authorization: token },
      signal: AbortSignal.timeout(60000),
    });
    if (!audioResponse.ok) {
      throw new Error(`Yemot audio download returned HTTP ${audioResponse.status}`);
    }
    if (audioResponse.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Yemot returned an error instead of audio');
    }
    const audio = Buffer.from(await audioResponse.arrayBuffer());
    response.set('Content-Type', getAudioContentType(filename));
    response.set('Content-Length', String(audio.length));
    response.set('Cache-Control', 'private, no-store, max-age=0');
    response.status(200).send(audio);
  } catch (error) {
    const status = error.code === 'permission-denied'
      ? 403
      : error.code === 'unauthenticated' || error.code === 16
        ? 401
        : 500;
    logger.error('Failed to stream Yemot audio file', { errorCode: error.code || 'unknown' });
    response.status(status).json({ error: status === 500 ? 'Unable to retrieve audio file' : error.message });
  }
});

exports.subscribePhone = onCall({ region: REGION }, async (request) => {
  const phone = normalizePhone(request.data?.phone);
  if (!/^05\d{8}$/.test(phone)) {
    throw new HttpsError('invalid-argument', 'יש להזין מספר נייד ישראלי תקין.');
  }
  if (request.data?.consent !== true) {
    throw new HttpsError('failed-precondition', 'נדרשת הסכמה לקבלת צינתוקים.');
  }

  const ip = request.rawRequest.ip || 'unknown';
  const ipId = phoneHash(ip);
  const rateRef = db.doc(`subscriptionRateLimits/${ipId}`);
  await db.runTransaction(async (transaction) => {
    const rateSnapshot = await transaction.get(rateRef);
    const now = Date.now();
    const current = rateSnapshot.data();
    const resetAt = current?.resetAt?.toMillis?.() || 0;
    const count = resetAt > now ? Number(current.count || 0) : 0;
    if (count >= 5) {
      throw new HttpsError('resource-exhausted', 'בוצעו יותר מדי הרשמות מהחיבור הזה. נסה שוב מאוחר יותר.');
    }
    transaction.set(rateRef, {
      count: count + 1,
      resetAt: Timestamp.fromMillis(resetAt > now ? resetAt : now + 60 * 60 * 1000),
    });
  });

  const id = phoneHash(phone);
  const unsubscribeToken = crypto.randomBytes(24).toString('base64url');
  const subscriberRef = db.doc(`${SUBSCRIPTION_COLLECTION}/${id}`);
  const created = await db.runTransaction(async (transaction) => {
    const current = await transaction.get(subscriberRef);
    if (current.exists && current.data()?.status !== 'unsubscribed') return false;
    transaction.set(subscriberRef, {
      phone,
      active: true,
      status: 'active',
      consentAt: FieldValue.serverTimestamp(),
      createdAt: current.data()?.createdAt || FieldValue.serverTimestamp(),
      consentVersion: '2026-10-19',
      unsubscribeTokenHash: phoneHash(unsubscribeToken),
    });
    return true;
  });
  if (!created) {
    throw new HttpsError('already-exists', 'המספר כבר רשום לקבלת צינתוקים.');
  }
  return { ok: true, unsubscribeToken };
});

exports.unsubscribePhone = onCall({ region: REGION }, async (request) => {
  const phone = normalizePhone(request.data?.phone);
  const token = String(request.data?.unsubscribeToken || '');
  if (!/^05\d{8}$/.test(phone) || token.length < 20 || token.length > 200) {
    throw new HttpsError('invalid-argument', 'פרטי ההסרה אינם תקינים.');
  }

  const subscriberRef = db.doc(`${SUBSCRIPTION_COLLECTION}/${phoneHash(phone)}`);
  const snapshot = await subscriberRef.get();
  const savedHash = snapshot.data()?.unsubscribeTokenHash;
  if (!snapshot.exists || snapshot.data()?.status === 'unsubscribed' || !savedHash) {
    throw new HttpsError('not-found', 'לא נמצאה הרשמה פעילה למספר זה.');
  }
  const receivedHash = phoneHash(token);
  if (!crypto.timingSafeEqual(Buffer.from(savedHash), Buffer.from(receivedHash))) {
    throw new HttpsError('permission-denied', 'קוד ההסרה שגוי.');
  }
  await subscriberRef.update({
    active: false,
    status: 'unsubscribed',
    unsubscribedAt: FieldValue.serverTimestamp(),
    unsubscribeTokenHash: FieldValue.delete(),
  });
  return { ok: true };
});

exports.setPhoneSubscriberStatus = onCall({ region: REGION }, async (request) => {
  await requireAdmin(request);
  const { subscriberId, active } = request.data || {};
  if (!/^[a-f0-9]{64}$/.test(String(subscriberId || '')) || typeof active !== 'boolean') {
    throw new HttpsError('invalid-argument', 'פרטי עדכון המנוי אינם תקינים.');
  }
  const subscriberRef = db.doc(`${SUBSCRIPTION_COLLECTION}/${subscriberId}`);
  const subscriberSnapshot = await subscriberRef.get();
  if (!subscriberSnapshot.exists || subscriberSnapshot.data()?.status === 'unsubscribed') {
    throw new HttpsError('not-found', 'לא נמצא מנוי שניתן לעדכן.');
  }
  await subscriberRef.update({
    active,
    status: active ? 'active' : 'pending',
    reviewedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

exports.sendWeddingChintuk = onSchedule({
  schedule: 'every 1 minutes',
  timeZone: ISRAEL_TIME_ZONE,
  region: REGION,
}, async () => {
  const now = israelDateTime(new Date());
  const settingsSnapshot = await db.doc(SETTINGS_PATH).get();
  const settings = settingsSnapshot.data();
  if (!settings?.sendEnabled || settings.callTime !== now.time) return;

  const [weddingsSnapshot, subscribersSnapshot] = await Promise.all([
    db.collection('weddings').where('dateGregorian', '==', now.date).get(),
    db.collection(SUBSCRIPTION_COLLECTION).where('active', '==', true).get(),
  ]);
  if (weddingsSnapshot.empty || subscribersSnapshot.empty) return;

  const token = await getYemotToken();
  const phones = [...new Set(subscribersSnapshot.docs.map((document) => document.data().phone))];
  for (const weddingDocument of weddingsSnapshot.docs) {
    const runRef = db.doc(`chintukRuns/${now.date}_${weddingDocument.id}`);
    const started = await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(runRef);
      if (existing.exists) return false;
      transaction.create(runRef, {
        weddingId: weddingDocument.id,
        date: now.date,
        status: 'sending',
        startedAt: FieldValue.serverTimestamp(),
        subscriberCount: phones.length,
      });

      return true;
    });
    if (!started) continue;

    try {
      for (let offset = 0; offset < phones.length; offset += 30) {
        const batch = phones.slice(offset, offset + 30);
        await yemotRequest('RunTzintuk', {
          token,
          phones: batch.join(':'),
          callerId: settings.lineNumber,
        });
      }
      await runRef.update({
        status: 'sent',
        completedAt: FieldValue.serverTimestamp(),
      });
    } catch (error) {
      logger.error('Scheduled Yemot chintuk failed', {
        weddingId: weddingDocument.id,
        date: now.date,
        code: error.code || 'unknown',
      });
      await runRef.update({
        status: 'failed',
        failedAt: FieldValue.serverTimestamp(),
      });
    }
  }
});

