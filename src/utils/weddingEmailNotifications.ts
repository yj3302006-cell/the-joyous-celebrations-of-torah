import { auth } from '../lib/firebase';

export const GOOGLE_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwbZSG77_dpIXO6S-sG8MPW-TtfIr4HZAg3VS1CurKiRafRVKEnbr4VyVk31vb-vglx_Q/exec';

export interface WeddingEmailScriptResponse {
  ok: boolean;
  sent?: boolean;
  sentCount?: number;
  failedCount?: number;
  recipientCount?: number;
  alreadySent?: boolean;
  registered?: boolean;
  confirmationEmailSent?: boolean;
  updated?: boolean;
  hasCardImage?: boolean;
  deliveryDay?: 'same_day' | 'day_before' | 'two_days_before';
  deliveryHour?: string;
  error?: string;
  unsubscribeToken?: string;
  subscribers?: Array<{
    name: string;
    email: string;
    groupIds?: string[];
    shiurim?: string[];
    status: string;
    registeredAt: string;
    deliveryDay: 'same_day' | 'day_before' | 'two_days_before';
    deliveryHour: string;
  }>;
}

export function callWeddingEmailScript(
  action: 'subscribe' | 'unsubscribe' | 'listEmailSubscribers' | 'sendFeedbackReply' | 'sendTestWeddingEmail' | 'sendTestMonthlyCalendarEmail' | 'sendAdminInvitation' | 'weddingCardImageStatus' | 'deleteWeddingCardImage',
  parameters: Record<string, string>
): Promise<WeddingEmailScriptResponse> {
  return new Promise((resolve, reject) => {
    const callbackName = `weddingEmailCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement('script');
    let timeoutId: number;

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      script.remove();
      Reflect.deleteProperty(window, callbackName);
    };

    Object.defineProperty(window, callbackName, {
      configurable: true,
      value: (result: WeddingEmailScriptResponse) => {
        cleanup();
        resolve(result);
      },
    });

    const query = new URLSearchParams({
      ...parameters,
      action,
      callback: callbackName,
      nonce: `${Date.now()}-${Math.random()}`,
    });
    script.src = `${GOOGLE_APPS_SCRIPT_URL}?${query.toString()}`;
    script.async = true;
    const timeoutMs = action === 'subscribe' ? 120000 : 15000;
    script.onerror = () => {
      cleanup();
      reject(new Error('Google Apps Script request failed.'));
    };
    timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error('Google Apps Script request timed out.'));
    }, timeoutMs);
    document.head.appendChild(script);
  });
}

export function sendManualEmailToSubscribers(
  parameters: Record<string, string>
): Promise<WeddingEmailScriptResponse> {
  return postWeddingEmailScript('sendManualEmailToSubscribers', parameters, 320000);
}

export function sendTestMonthlyCalendarEmail(
  parameters: Record<string, string>
): Promise<WeddingEmailScriptResponse> {
  return postWeddingEmailScript('sendTestMonthlyCalendarEmail', parameters, 240000);
}

function postWeddingEmailScript(
  action: 'sendManualEmailToSubscribers' | 'sendTestMonthlyCalendarEmail',
  parameters: Record<string, string>,
  timeoutMs: number
): Promise<WeddingEmailScriptResponse> {
  return new Promise((resolve, reject) => {
    const callbackId = crypto.randomUUID();
    const frame = document.createElement('iframe');
    const form = document.createElement('form');
    let timeoutId: number;

    frame.name = `weddingEmailPost_${callbackId}`;
    frame.hidden = true;
    form.method = 'POST';
    form.action = GOOGLE_APPS_SCRIPT_URL;
    form.target = frame.name;
    form.hidden = true;

    Object.entries({
      ...parameters,
      action,
      callbackId,
    }).forEach(([name, value]) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.appendChild(input);
    });

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('message', onMessage);
      form.remove();
      frame.remove();
    };

    const onMessage = (event: MessageEvent<{
      type?: string;
      callbackId?: string;
      result?: WeddingEmailScriptResponse;
    }>) => {
      if (!isAppsScriptResponseOrigin(event.origin)
        || event.data?.type !== 'wedding-email-broadcast'
        || event.data.callbackId !== callbackId
        || !event.data.result) {
        return;
      }
      cleanup();
      resolve(event.data.result);
    };

    timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error('Google Apps Script request timed out.'));
    }, timeoutMs);
    window.addEventListener('message', onMessage);
    document.body.append(frame, form);
    form.submit();
  });
}

function isAppsScriptResponseOrigin(origin: string): boolean {
  return origin === 'https://script.google.com'
    || origin === 'https://script.googleusercontent.com'
    || /^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/i.test(origin);
}

export async function deleteWeddingCardImage(weddingId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('נדרשת התחברות כדי למחוק תמונת כרטיסייה.');
  const result = await callWeddingEmailScript('deleteWeddingCardImage', {
    weddingId,
    idToken: await user.getIdToken(),
  });
  if (!result.ok) throw new Error(result.error || 'מחיקת תמונת הכרטיסייה נכשלה.');
}