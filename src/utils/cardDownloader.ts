import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  DEFAULT_GROOM_YESHIVA,
  DEFAULT_WEDDING_GROUP_STYLE,
  Wedding,
  WeddingGroup,
  WeddingLabel,
} from '../types/wedding';
import { formatGregorianDateHe, formatFatherDisplay, formatBrideTitle, formatWeddingLocation } from './hebrewDate';
import { getCelebrationGobletsMarkup } from './celebrationGoblets';
import { getWeddingCardFrame } from './weddingGroupFrame';

/**
 * Returns HTML markup for the wedding placard used by the download card actions.
 * Uses inline SVG icons corresponding to Calendar, MapPin, Phone, Music, and Sparkles.
 * and safe standard colors (#hex, rgba) to ensure pristine rendering without any oklch parsing errors.
 */
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
}

function getDecorativeLabelsMarkup(
  wedding: Wedding,
  labels: WeddingLabel[],
  groups: WeddingGroup[]
): string {
  const attachmentGroup = groups.find((group) =>
    (wedding.groupIds || []).includes(group.id)
    || (wedding.groupNames || []).includes(group.name)
    || group.legacyNames.some((legacyName) => (wedding.groupNames || []).includes(legacyName))
  );
  return (wedding.weddingLabelIds || [])
    .map((labelId) => labels.find((label) => label.id === labelId))
    .filter((label): label is WeddingLabel => Boolean(label))
    .map((label) => {
      const getColor = (value: string, fallback: string) =>
        /^#[\da-f]{6}$/i.test(value) ? value : fallback;
      const labelBorderColor = label.borderEnabled
        ? label.borderColor
        : attachmentGroup?.borderColor || label.borderColor;
      const labelBorderWidth = label.borderEnabled || attachmentGroup ? '2px' : '1px';
      return `<span style="box-sizing: border-box; display: inline-flex; min-height: 30px; max-width: 100%; align-items: center; justify-content: center; padding: 0 10px; border-radius: 9999px; background: ${getColor(label.backgroundColor, '#fef3c7')}; border: ${labelBorderWidth} solid ${getColor(labelBorderColor, '#f59e0b')}; color: ${getColor(label.textColor, '#78350f')}; font-size: 12px; font-weight: 700; line-height: 1.25; text-align: center; direction: rtl; overflow-wrap: anywhere;"><span style="display: block; text-align: center; line-height: 1;">${escapeHtml(label.name)}</span></span>`;
    })
    .join('');
}

function getWeddingGroupBadgesMarkup(wedding: Wedding, groups: WeddingGroup[]): string {
  const selectedGroups = (wedding.groupIds || [])
    .map((groupId) => groups.find((group) => group.id === groupId))
    .filter((group): group is WeddingGroup => Boolean(group));
  const badges = selectedGroups.length
    ? selectedGroups
    : (wedding.groupNames || []).map((name, index) => ({
        id: `${name}-${index}`,
        name,
        ...DEFAULT_WEDDING_GROUP_STYLE,
      }));
  const visibleBadges = badges.length
    ? badges
    : [{ id: 'unassigned', name: 'לא שויך לקבוצה', ...DEFAULT_WEDDING_GROUP_STYLE }];
  const getColor = (value: string, fallback: string) =>
    /^#[\da-f]{6}$/i.test(value) ? value : fallback;

  return visibleBadges.map((group) => (
    `<span style="box-sizing: border-box; display: inline-flex; min-height: 30px; max-width: 100%; align-items: center; justify-content: center; padding: 0 10px; border-radius: 9999px; background: ${getColor(group.backgroundColor, DEFAULT_WEDDING_GROUP_STYLE.backgroundColor)}; border: 1px solid ${getColor(group.borderColor, DEFAULT_WEDDING_GROUP_STYLE.borderColor)}; color: ${getColor(group.textColor, DEFAULT_WEDDING_GROUP_STYLE.textColor)}; font-size: 13px; font-weight: 600; line-height: 1.25; text-align: center; direction: rtl; overflow-wrap: anywhere;"><span style="display: block; text-align: center; line-height: 1;">${escapeHtml(group.name)}</span></span>`
  )).join('');
}

function getPlacardHtml(
  wedding: Wedding,
  labels: WeddingLabel[] = [],
  groups: WeddingGroup[] = []
): string {
  const groomFather = wedding.groomParents
    ? formatFatherDisplay(wedding.groomParents, 'בן', wedding.groomParentsTitle, wedding.groomParentsHonorific)
    : '';
  const brideFather = wedding.brideParents
    ? formatFatherDisplay(wedding.brideParents, 'בת', wedding.brideParentsTitle, wedding.brideParentsHonorific)
    : '';
  const brideTitle = formatBrideTitle(wedding.brideTitle);
  const weddingFrame = getWeddingCardFrame(
    wedding.groupIds,
    groups,
    wedding.groupNames,
    wedding.weddingLabelIds,
    labels
  );
  const frameBorder = weddingFrame
    ? `${weddingFrame.borderWidth}px solid ${/^#[\da-f]{6}$/i.test(weddingFrame.borderColor) ? weddingFrame.borderColor : DEFAULT_WEDDING_GROUP_STYLE.borderColor}`
    : '1px solid rgba(245, 158, 11, 0.4)';

  return `
    <div id="placard-card" dir="rtl" style="
      width: 820px;
      max-width: 820px;
      box-sizing: border-box;
      background: linear-gradient(135deg, #1c1917 0%, #451a03 50%, #1c1917 100%);
      color: #fffbeb;
      font-family: 'Assistant', 'Frank Ruhl Libre', system-ui, -apple-system, sans-serif;
      border-radius: 16px;
      border: ${frameBorder};
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
      position: relative;
      overflow: hidden;
      padding: 32px 36px;
    ">
      <!-- Decorative Arch Gradient & Top Gold Line -->
      <div style="position: absolute; top: 0; left: 0; right: 0; height: 4px; background: linear-gradient(90deg, #d97706, #fde68a, #d97706);"></div>
      <div style="position: absolute; inset: 0; background: radial-gradient(circle at top, rgba(245, 158, 11, 0.1), transparent 70%); pointer-events: none;"></div>

      <!-- Corner Filigrees (❦ and ❧) -->
      <div style="position: absolute; top: 12px; right: 16px; color: rgba(245, 158, 11, 0.25); font-size: 36px; font-family: 'Frank Ruhl Libre', serif; user-select: none; pointer-events: none;">❦</div>
      <div style="position: absolute; top: 12px; left: 16px; color: rgba(245, 158, 11, 0.25); font-size: 36px; font-family: 'Frank Ruhl Libre', serif; user-select: none; pointer-events: none;">❧</div>

      <!-- Top Badging & Status -->
      <div style="position: relative; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 1px solid rgba(245, 158, 11, 0.2); padding-bottom: 16px; margin-bottom: 24px;">
      <div style="min-width: 0; display: flex; align-items: center; gap: 8px;">
          <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: #fbbf24;"></span>
          <span style="color: #fbbf24; font-weight: 600; font-size: 12px; letter-spacing: 0.5px; text-transform: uppercase; display: flex; align-items: center; gap: 6px;">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>
            <span>ישיבת רנה של תורה - כרמיאל • מודעת שמחה</span>
          </span>
        </div>
        <div style="min-width: 0; color: rgba(253, 230, 138, 0.7); font-size: 12px; font-weight: 500; text-align: left; overflow-wrap: anywhere;">
          תאריך החתונה: ${wedding.dayOfWeekHebrew}, ${wedding.dateHebrew} (${formatGregorianDateHe(wedding.dateGregorian)})
        </div>
      </div>

      <!-- Traditional Yeshiva Header -->
      <div style="position: relative; margin: 24px 0;">
        <div style="text-align: center; color: #fbbf24; font-family: 'Frank Ruhl Libre', serif; font-size: 14px; letter-spacing: 2px; margin-bottom: 6px;">
          — קול ששון וקול שמחה • קול חתן וקול כלה —
        </div>
        <div style="text-align: center; font-size: 28px; font-family: 'Frank Ruhl Libre', serif; color: #fde68a; font-weight: 800; letter-spacing: 0.5px; margin-bottom: 16px;">
          שמחת נישואי
        </div>

        <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; gap: 16px; padding: 8px 0;">
          <!-- Groom Section (Right) -->
          <div style="min-width: 0; text-align: right; overflow-wrap: anywhere;">
            <div style="font-size: 16px; font-family: 'Frank Ruhl Libre', serif; color: #fcd34d; font-weight: 700; letter-spacing: 0.5px;">
              ${wedding.groomTitle || 'החתן המופלג'}
            </div>
            <div style="font-size: 36px; font-weight: 800; color: #ffffff; font-family: 'Frank Ruhl Libre', serif; line-height: 1.2; margin: 4px 0; overflow-wrap: anywhere;">
              ${wedding.groomName}
            </div>
            <div style="font-size: 16px; font-weight: 600; color: #fcd34d; font-family: 'Frank Ruhl Libre', serif; padding-top: 2px;">
              ני״ו
            </div>
            ${groomFather ? `
            <div style="font-size: 15px; color: #fef3c7; font-family: 'Frank Ruhl Libre', serif; padding-top: 4px; font-weight: 600;">
              ${groomFather}
            </div>` : ''}
            <div style="font-size: 12px; color: rgba(253, 230, 138, 0.9); font-weight: 500; font-family: 'Frank Ruhl Libre', serif; margin-top: 4px;">
              ${wedding.groomYeshiva || DEFAULT_GROOM_YESHIVA}
            </div>
          </div>

          <!-- Center עב״ג Badge -->
          <div style="min-width: 0; max-width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: 32px; padding-left: 4px; padding-right: 4px;">
            ${getCelebrationGobletsMarkup('card-goblets')}
            <span style="box-sizing: border-box; display: block; max-width: 100%; padding: 8px 16px; border-radius: 9999px; background: rgba(69, 26, 3, 0.85); border: 1px solid rgba(251, 191, 36, 0.4); color: #fcd34d; font-family: 'Frank Ruhl Libre', serif; font-size: 14px; font-weight: 700; line-height: 1.2; text-align: center; overflow-wrap: anywhere; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3); white-space: normal;">
              <span style="position: relative; top: -8px;">✨ עב״ג ✨</span>
            </span>
          </div>

          <!-- Bride Section (Left) -->
          <div style="min-width: 0; text-align: left; overflow-wrap: anywhere;">
            <div style="font-size: 16px; font-family: 'Frank Ruhl Libre', serif; color: #fcd34d; font-weight: 700; letter-spacing: 0.5px;">
              ${brideTitle}
            </div>
            <div style="font-size: 36px; font-weight: 800; color: #ffffff; font-family: 'Frank Ruhl Libre', serif; line-height: 1.2; margin: 4px 0; overflow-wrap: anywhere;">
              ${wedding.brideName}
            </div>
            <div style="font-size: 16px; font-weight: 600; color: #fcd34d; font-family: 'Frank Ruhl Libre', serif; padding-top: 2px;">
              תחי׳
            </div>
            ${brideFather ? `
            <div style="font-size: 15px; color: #fef3c7; font-family: 'Frank Ruhl Libre', serif; padding-top: 4px; font-weight: 600;">
              ${brideFather}
            </div>` : ''}
            ${wedding.brideSeminar ? `
            <div style="font-size: 12px; color: rgba(253, 230, 138, 0.9); font-weight: 500; font-family: 'Frank Ruhl Libre', serif; margin-top: 4px;">
              ${wedding.brideSeminar}
            </div>` : ''}
          </div>
        </div>

        <!-- Row with Groom City, Shiur, Bride City -->
        <div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, 1fr); align-items: center; gap: 8px; padding-top: 6px; margin-top: 4px; font-size: 13px;">
          <div style="min-width: 0; text-align: right; color: #d6d3d1; overflow-wrap: anywhere;">
            ${wedding.groomCity || '—'}
          </div>
          <div style="min-width: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; text-align: center;">
            ${getWeddingGroupBadgesMarkup(wedding, groups)}
            ${getDecorativeLabelsMarkup(wedding, labels, groups)}
          </div>
          <div style="min-width: 0; text-align: left; color: #d6d3d1; overflow-wrap: anywhere;">
            ${wedding.brideCity || '—'}
          </div>
        </div>
      </div>

      <!-- Wedding Details Grid (Date and Location) -->
      <div style="position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 24px auto; max-width: 720px; font-size: 14px;">
        <!-- Date Card -->
        <div style="min-width: 0; background: rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 16px; border: 1px solid rgba(245, 158, 11, 0.2); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center;">
          <div style="width: 40px; height: 40px; border-radius: 8px; background: rgba(245, 158, 11, 0.2); border: 1px solid rgba(251, 191, 36, 0.3); display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: #fcd34d;">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fcd34d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>
          </div>
          <div style="min-width: 0; overflow-wrap: anywhere;">
            <div style="font-size: 12px; color: rgba(252, 211, 77, 0.8); font-weight: 500;">מועד השמחה</div>
            <div style="font-size: 16px; font-weight: 700; color: #ffffff; font-family: 'Frank Ruhl Libre', serif;">
              ${wedding.dayOfWeekHebrew}, ${wedding.dateHebrew}
            </div>
            <div style="font-size: 12px; color: #d6d3d1;">
              ${formatGregorianDateHe(wedding.dateGregorian)}
            </div>
          </div>
        </div>

        <!-- Location Card -->
        <div style="min-width: 0; background: rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 16px; border: 1px solid rgba(245, 158, 11, 0.2); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center;">
          <div style="width: 40px; height: 40px; border-radius: 8px; background: rgba(245, 158, 11, 0.2); border: 1px solid rgba(251, 191, 36, 0.3); display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: #fcd34d;">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fcd34d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
          </div>
          <div style="min-width: 0; overflow-wrap: anywhere;">
            <div style="font-size: 12px; color: rgba(252, 211, 77, 0.8); font-weight: 500;">מקום השמחה</div>
            <div style="font-size: 16px; font-weight: 700; color: #ffffff; font-family: 'Frank Ruhl Libre', serif;">
              ${formatWeddingLocation(wedding)}
            </div>
            <div style="font-size: 12px; color: #d6d3d1;">
              ${wedding.address || ''}
            </div>
          </div>
        </div>
      </div>

      <!-- Extra Information: Phone Number of the Groom & Musicians (with Lucide SVGs) -->
      <div style="position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 24px; font-size: 14px;">
        <!-- Groom Phone Number -->
        <div style="min-width: 0; background: rgba(69, 26, 3, 0.4); border-radius: 12px; padding: 14px; border: 1px solid rgba(245, 158, 11, 0.3); display: flex; align-items: center; gap: 12px;">
          <div style="width: 32px; height: 32px; border-radius: 8px; background: rgba(245, 158, 11, 0.2); color: #fcd34d; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fcd34d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          </div>
          <div style="min-width: 0; overflow-wrap: anywhere;">
            <span style="font-size: 12px; color: rgba(252, 211, 77, 0.8); display: block; font-weight: 500;">מספר טלפון החתן:</span>
            <span style="font-size: 16px; font-weight: 700; color: #ffffff; font-family: monospace; letter-spacing: 0.5px; direction: ltr; display: inline-block;">
              ${wedding.groomPhone || 'לא עודכן'}
            </span>
          </div>
        </div>

        <!-- Musicians -->
        <div style="min-width: 0; background: rgba(69, 26, 3, 0.4); border-radius: 12px; padding: 14px; border: 1px solid rgba(245, 158, 11, 0.3); display: flex; align-items: center; gap: 12px;">
          <div style="width: 32px; height: 32px; border-radius: 8px; background: rgba(245, 158, 11, 0.2); color: #fcd34d; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fcd34d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
          </div>
          <div style="min-width: 0; overflow-wrap: anywhere;">
            <span style="font-size: 12px; color: rgba(252, 211, 77, 0.8); display: block; font-weight: 500;">בעלי המנגנים:</span>
            <span style="font-size: 14px; font-weight: 600; color: #fef3c7;">
              ${wedding.musicians || 'לא עודכן'}
            </span>
          </div>
        </div>
      </div>

      <!-- Bottom Blessing -->
      <div style="position: relative; border-top: 1px solid rgba(245, 158, 11, 0.3); padding-top: 24px; margin-top: 24px; text-align: center; font-family: 'Frank Ruhl Libre', serif;">
        <div style="font-size: 16px; color: rgba(253, 230, 138, 0.9); font-weight: 500;">
          יה״ר שיזכו לבנות בית נאמן בישראל
        </div>
        <div style="font-size: 46px; font-weight: 900; color: #fcd34d; letter-spacing: 2px; margin-top: 8px;">
          מזל טוב!
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders the placard onto an HTML5 canvas with 2x resolution.
 * Uses an isolated iframe with inline hex/rgba colors and Google Fonts.
 * Completely eliminates any Tailwind v4 "oklch" errors and Chrome foreignObject blank bugs.
 */
export async function renderPlacardToCanvas(
  wedding: Wedding,
  _targetElement?: HTMLElement | null,
  labels: WeddingLabel[] = [],
  groups: WeddingGroup[] = []
): Promise<HTMLCanvasElement> {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '0';
  iframe.style.top = '0';
  iframe.style.width = '880px';
  iframe.style.height = '1400px';
  iframe.style.border = 'none';
  iframe.style.zIndex = '-9999';
  iframe.style.opacity = '0.01'; // Invisible to eye, fully painted by browser engine
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      throw new Error('Unable to create iframe document');
    }

    const htmlContent = getPlacardHtml(wedding, labels, groups);

    iframeDoc.open();
    iframeDoc.write(`<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="utf-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Frank+Ruhl+Libre:wght@700;800;900&display=swap" rel="stylesheet" crossorigin="anonymous">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #1c1917;
      margin: 0;
      padding: 24px;
      font-family: 'Assistant', 'Frank Ruhl Libre', system-ui, -apple-system, sans-serif;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      -webkit-font-smoothing: antialiased;
      text-rendering: optimizeLegibility;
    }
    .card-goblets { width: 80px; height: 54px; margin-bottom: 4px; }
    .card-goblets svg { display: block; width: 100%; height: 100%; }
    #placard-card * { min-width: 0; }
    #placard-card { overflow-wrap: anywhere; }
  </style>
</head>
<body>
  ${htmlContent}
</body>
</html>`);
    iframeDoc.close();

    // Wait for fonts to load in iframe
    if (iframe.contentWindow?.document?.fonts?.ready) {
      try {
        await iframe.contentWindow.document.fonts.ready;
      } catch (e) {
        // Continue if font readiness wait errors
      }
    }
    // Allow layout and styles to settle
    await new Promise((resolve) => setTimeout(resolve, 350));

    const cardEl = iframeDoc.getElementById('placard-card');
    if (!cardEl) {
      throw new Error('Placard card element not found in iframe');
    }

    // Render directly using html2canvas - no foreignObject blank bugs, no oklch errors
    const canvas = await (html2canvas as any)(cardEl, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#1c1917',
      window: iframe.contentWindow || window,
      logging: false,
    });

    return canvas;
  } finally {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  }
}

/**
 * Downloads the card as a high-resolution PNG image.
 * Matches 100% exactly the preview in the download modal.
 */
export async function downloadWeddingCardPlacardAsImage(
  wedding: Wedding,
  targetElement?: HTMLElement | null,
  labels: WeddingLabel[] = [],
  groups: WeddingGroup[] = []
): Promise<void> {
  const canvas = await renderPlacardToCanvas(wedding, targetElement, labels, groups);
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  const cleanGroom = wedding.groomName.replace(/\s+/g, '_');
  const cleanBride = wedding.brideName.replace(/\s+/g, '_');
  a.download = `כרטיסיית_שמחה_${cleanGroom}_עבג_${cleanBride}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Downloads the card as an elegant PDF document.
 * Matches 100% exactly the preview in the download modal.
 */
export async function downloadWeddingCardPlacardAsPDF(
  wedding: Wedding,
  targetElement?: HTMLElement | null,
  labels: WeddingLabel[] = [],
  groups: WeddingGroup[] = []
): Promise<void> {
  const canvas = await renderPlacardToCanvas(wedding, targetElement, labels, groups);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2;

  const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
  const imgW = canvas.width * ratio;
  const imgH = canvas.height * ratio;
  const x = (pageWidth - imgW) / 2;
  const y = (pageHeight - imgH) / 2;

  pdf.addImage(imgData, 'PNG', x, y, imgW, imgH);

  const cleanGroom = wedding.groomName.replace(/\s+/g, '_');
  const cleanBride = wedding.brideName.replace(/\s+/g, '_');
  pdf.save(`כרטיסיית_שמחה_${cleanGroom}_עבג_${cleanBride}.pdf`);
}

/**
 * Default function for backwards compatibility: triggers PDF download.
 */
export function downloadWeddingCardPlacard(
  wedding: Wedding,
  targetElement?: HTMLElement | null,
  labels: WeddingLabel[] = [],
  groups: WeddingGroup[] = []
) {
  return downloadWeddingCardPlacardAsPDF(wedding, targetElement, labels, groups);
}
