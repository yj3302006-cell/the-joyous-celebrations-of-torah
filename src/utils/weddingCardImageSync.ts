import { auth } from '../lib/firebase';
import type { Wedding, WeddingGroup, WeddingLabel } from '../types/wedding';
import { callWeddingEmailScript, GOOGLE_APPS_SCRIPT_URL } from './weddingEmailNotifications';

export async function syncWeddingCardImage(
  wedding: Wedding,
  labels: WeddingLabel[] = [],
  groups: WeddingGroup[] = []
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('נדרשת התחברות כדי לשמור תמונת כרטיסייה.');

  const idToken = await user.getIdToken();
  const { renderPlacardToCanvas } = await import('./cardDownloader');
  const canvas = await renderPlacardToCanvas(wedding, undefined, labels, groups);
  const pngData = canvas.toDataURL('image/png');
  const revision = crypto.randomUUID();
  if (pngData.length > 8_000_000) {
    throw new Error('קובץ תמונת הכרטיסייה גדול מדי להעלאה.');
  }

  await fetch(GOOGLE_APPS_SCRIPT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify({
      action: 'storeWeddingCardImage',
      weddingId: wedding.id,
      idToken,
      pngData,
      revision,
    }),
  });

  const result = await callWeddingEmailScript('weddingCardImageStatus', {
    weddingId: wedding.id,
    idToken,
    revision,
  });
  if (!result.ok || !result.hasCardImage) {
    throw new Error(result.error || 'שמירת תמונת הכרטיסייה נכשלה.');
  }
}
