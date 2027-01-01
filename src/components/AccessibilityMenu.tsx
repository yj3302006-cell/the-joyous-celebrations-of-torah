import React, { useState, useEffect } from 'react';
import {
  Accessibility,
  X,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Type,
  Contrast,
  MousePointer,
  Sparkles,
  Check,
  FileText,
  ExternalLink,
  ShieldCheck,
  Eye,
  MoveHorizontal,
} from 'lucide-react';
import { updateDirectLinkParameters } from '../utils/directLinks';

interface AccessibilitySettings {
  fontSizeScale: number; // 90, 100, 110, 120, 130
  contrastMode: 'normal' | 'high' | 'grayscale' | 'invert';
  readableFont: boolean;
  highlightLinks: boolean;
  focusRing: boolean;
  stopAnimations: boolean;
  bigCursor: boolean;
  increasedLineHeight: boolean;
}

const DEFAULT_SETTINGS: AccessibilitySettings = {
  fontSizeScale: 100,
  contrastMode: 'normal',
  readableFont: false,
  highlightLinks: false,
  focusRing: false,
  stopAnimations: false,
  bigCursor: false,
  increasedLineHeight: false,
};

const STORAGE_KEY = 'renat_torah_a11y_prefs_v1';

export const AccessibilityMenu: React.FC = () => {
  const [isOpen, setIsOpen] = useState(
    () => new URLSearchParams(window.location.search).get('modal') === 'accessibility'
  );
  const [showStatement, setShowStatement] = useState(
    () => new URLSearchParams(window.location.search).get('modal') === 'accessibility-statement'
  );
  const [settings, setSettings] = useState<AccessibilitySettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch (e) {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  const setAccessibilityOpen = (open: boolean) => {
    setIsOpen(open);
    const modal = new URLSearchParams(window.location.search).get('modal');
    if (open) {
      updateDirectLinkParameters({ modal: 'accessibility' });
    } else if (modal === 'accessibility' || modal === 'accessibility-statement') {
      updateDirectLinkParameters({ modal: null });
    }
  };
  const setStatementOpen = (open: boolean) => {
    setShowStatement(open);
    updateDirectLinkParameters({ modal: open ? 'accessibility-statement' : null });
  };

  // Apply settings to DOM documentElement
  useEffect(() => {
    const root = document.documentElement;

    // Font size scale
    if (settings.fontSizeScale === 100) {
      root.style.fontSize = '';
    } else {
      root.style.fontSize = `${settings.fontSizeScale}%`;
    }

    // Contrast classes
    root.classList.remove('a11y-high-contrast', 'a11y-grayscale', 'a11y-invert');
    if (settings.contrastMode === 'high') {
      root.classList.add('a11y-high-contrast');
    } else if (settings.contrastMode === 'grayscale') {
      root.classList.add('a11y-grayscale');
    } else if (settings.contrastMode === 'invert') {
      root.classList.add('a11y-invert');
    }

    // Boolean classes
    root.classList.toggle('a11y-readable-font', settings.readableFont);
    root.classList.toggle('a11y-highlight-links', settings.highlightLinks);
    root.classList.toggle('a11y-focus-ring', settings.focusRing);
    root.classList.toggle('a11y-stop-animations', settings.stopAnimations);
    root.classList.toggle('a11y-big-cursor', settings.bigCursor);
    root.classList.toggle('a11y-line-height', settings.increasedLineHeight);

    // Save to localStorage
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
      // ignore
    }
  }, [settings]);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showStatement) {
          setStatementOpen(false);
        } else if (isOpen) {
          setAccessibilityOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showStatement]);

  const activeCount =
    (settings.fontSizeScale !== 100 ? 1 : 0) +
    (settings.contrastMode !== 'normal' ? 1 : 0) +
    (settings.readableFont ? 1 : 0) +
    (settings.highlightLinks ? 1 : 0) +
    (settings.focusRing ? 1 : 0) +
    (settings.stopAnimations ? 1 : 0) +
    (settings.bigCursor ? 1 : 0) +
    (settings.increasedLineHeight ? 1 : 0);

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  const adjustFontSize = (delta: number) => {
    setSettings((prev) => {
      const next = Math.min(130, Math.max(90, prev.fontSizeScale + delta));
      return { ...prev, fontSizeScale: next };
    });
  };

  return (
    <>
      {/* Floating Bottom Accessibility Button */}
      <div className="fixed bottom-4 left-4 z-40 no-print" dir="rtl">
        <button
          onClick={() => setAccessibilityOpen(!isOpen)}
          data-a11y-btn="true"
          className="group relative flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-amber-800 hover:bg-amber-900 text-white shadow-xl hover:shadow-2xl border-2 border-amber-300 dark:border-amber-600 transition-all duration-200 transform hover:scale-105 cursor-pointer focus:outline-none focus:ring-4 focus:ring-amber-400"
          title="תפריט נגישות (פתח התאמות נגישות לאתר)"
          aria-label="פתח תפריט נגישות"
          aria-expanded={isOpen}
        >
          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Accessibility className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-xs sm:text-sm tracking-wide">
            נגישות
          </span>

          {activeCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-amber-300 text-stone-950 font-extrabold text-[11px] flex items-center justify-center shadow-xs">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {/* Accessibility Drawer / Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn no-print"
          onClick={() => setAccessibilityOpen(false)}
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="תפריט נגישות האתר"
        >
          <div
            className="relative bg-white dark:bg-[#141210] w-full max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden text-right"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 text-white p-5 sm:p-6 flex items-center justify-between border-b border-amber-500/30 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Accessibility className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold font-serif text-white">
                    תפריט נגישות
                  </h3>
                  <p className="text-xs text-amber-200/80">
                    התאמת תצוגה וגופנים לנוחות וקריאות מירבית
                  </p>
                </div>
              </div>

              <button
                onClick={() => setAccessibilityOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                aria-label="סגור תפריט נגישות"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Settings Content */}
            <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-6 text-stone-900 dark:text-stone-100">
              {/* Section 1: גודל טקסט */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                    <Type className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    גודל טקסט ({settings.fontSizeScale}%)
                  </span>
                  {settings.fontSizeScale !== 100 && (
                    <button
                      onClick={() => setSettings((p) => ({ ...p, fontSizeScale: 100 }))}
                      className="text-[11px] text-amber-800 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      איפוס לגודל רגיל
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => adjustFontSize(10)}
                    disabled={settings.fontSizeScale >= 130}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span>הגדל טקסט (+A)</span>
                  </button>

                  <button
                    onClick={() => adjustFontSize(-10)}
                    disabled={settings.fontSizeScale <= 90}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span>הקטן טקסט (-A)</span>
                  </button>

                  <button
                    onClick={() => setSettings((p) => ({ ...p, fontSizeScale: 100 }))}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      settings.fontSizeScale === 100
                        ? 'border-amber-500 bg-amber-100/60 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900'
                    }`}
                  >
                    <span>גודל רגיל (100%)</span>
                  </button>
                </div>
              </div>

              {/* Section 2: ניגודיות צבעים */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                  <Contrast className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  ניגודיות צבעים
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() => setSettings((p) => ({ ...p, contrastMode: 'normal' }))}
                    className={`p-2 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                      settings.contrastMode === 'normal'
                        ? 'border-amber-500 bg-amber-100/60 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 font-bold'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900'
                    }`}
                  >
                    רגיל
                  </button>

                  <button
                    onClick={() => setSettings((p) => ({ ...p, contrastMode: 'high' }))}
                    className={`p-2 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                      settings.contrastMode === 'high'
                        ? 'border-amber-500 bg-amber-100/60 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 font-bold'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900'
                    }`}
                  >
                    ניגודיות גבוהה
                  </button>

                  <button
                    onClick={() => setSettings((p) => ({ ...p, contrastMode: 'grayscale' }))}
                    className={`p-2 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                      settings.contrastMode === 'grayscale'
                        ? 'border-amber-500 bg-amber-100/60 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 font-bold'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900'
                    }`}
                  >
                    גווני אפור
                  </button>

                  <button
                    onClick={() => setSettings((p) => ({ ...p, contrastMode: 'invert' }))}
                    className={`p-2 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                      settings.contrastMode === 'invert'
                        ? 'border-amber-500 bg-amber-100/60 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 font-bold'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900'
                    }`}
                  >
                    היפוך צבעים
                  </button>
                </div>
              </div>

              {/* Section 3: התאמות נוספות (Toggle buttons) */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                  התאמות גופן וקריאות
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Readable Font */}
                  <button
                    onClick={() => setSettings((p) => ({ ...p, readableFont: !p.readableFont }))}
                    className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                      settings.readableFont
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold font-sans">גופן קריא ופשוט</div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">החלפת גופן מסורתי לגופן מערכת ללא סריף</div>
                    </div>
                    {settings.readableFont && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
                  </button>

                  {/* Line Height */}
                  <button
                    onClick={() => setSettings((p) => ({ ...p, increasedLineHeight: !p.increasedLineHeight }))}
                    className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                      settings.increasedLineHeight
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">מרווח שורות מוגדל</div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">הגדלת הרווח בין השורות לקריאה נוחה</div>
                    </div>
                    {settings.increasedLineHeight && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
                  </button>

                  {/* Highlight Links */}
                  <button
                    onClick={() => setSettings((p) => ({ ...p, highlightLinks: !p.highlightLinks }))}
                    className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                      settings.highlightLinks
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">הדגשת קישורים וכפתורים</div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">קו תחתון ומסגרת לכל הקישורים</div>
                    </div>
                    {settings.highlightLinks && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
                  </button>

                  {/* Focus Ring */}
                  <button
                    onClick={() => setSettings((p) => ({ ...p, focusRing: !p.focusRing }))}
                    className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                      settings.focusRing
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">הדגשת פוקוס מקלדת</div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">מסגרת זוהרת בעת ניווט במקלדת</div>
                    </div>
                    {settings.focusRing && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
                  </button>

                  {/* Stop Animations */}
                  <button
                    onClick={() => setSettings((p) => ({ ...p, stopAnimations: !p.stopAnimations }))}
                    className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                      settings.stopAnimations
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">עצירת אנימציות ותנועה</div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">עצירת הבהובים ומעברים מהירים</div>
                    </div>
                    {settings.stopAnimations && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
                  </button>

                  {/* Big Cursor */}
                  <button
                    onClick={() => setSettings((p) => ({ ...p, bigCursor: !p.bigCursor }))}
                    className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                      settings.bigCursor
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MousePointer className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                      <div>
                        <div className="text-xs font-bold">סמן עכבר מוגדל</div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">סמן עכבר ברור וגדול</div>
                      </div>
                    </div>
                    {settings.bigCursor && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            <div className="p-4 bg-stone-100/90 dark:bg-stone-900/95 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3 shrink-0">
              <button
                onClick={handleReset}
                disabled={activeCount === 0}
                className="px-3 py-2 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>איפוס הגדרות</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setStatementOpen(true)}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-amber-900 dark:text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>הצהרת נגישות</span>
                </button>

                <button
                  onClick={() => setAccessibilityOpen(false)}
                  className="px-4 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs"
                >
                  סיום וסגירה
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Accessibility Statement Modal */}
      {showStatement && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn no-print"
          onClick={() => setStatementOpen(false)}
          dir="rtl"
        >
          <div
            className="relative bg-white dark:bg-[#141210] w-full max-w-xl max-h-[85vh] flex flex-col rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 text-white p-5 flex items-center justify-between border-b border-amber-500/30">
              <div className="flex items-center gap-2 text-sm font-bold font-serif">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
                <span>הצהרת נגישות האתר</span>
              </div>
              <button
                onClick={() => setStatementOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-6 space-y-4 text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed font-sans">
              <p>
                <strong>ישיבת רנה של תורה - כרמיאל</strong> רואה חשיבות עליונה במתן שירות שוויוני, מכובד ונגיש לכלל הציבור, לרבות אנשים עם מוגבלויות.
              </p>

              <div>
                <strong className="block text-stone-900 dark:text-stone-100 mb-1">
                  עמידה בתקנים:
                </strong>
                <p>
                  אתר לוח השמחות מונגש ומותאם להנחיות הנגישות בתקן הישראלי (ת״י 5568) ברמה AA, ובהתאם להנחיות הבינלאומיות של ארגון W3C (WCAG 2.1).
                </p>
              </div>

              <div>
                <strong className="block text-stone-900 dark:text-stone-100 mb-1">
                  התאמות הנגישות באתר:
                </strong>
                <ul className="list-disc list-inside space-y-1">
                  <li>תמיכה מלאה בניווט מקלדת (Tab, חיצים, Enter, Escape).</li>
                  <li>יחסי ניגודיות גבוהים ונעימים, כולל מצב לילה יוקרתי ומצב ניגודיות מוגברת.</li>
                  <li>התאמה מלאה למסכים בגדלים שונים, טלפונים ניידים וטאבלטים.</li>
                  <li>תגיות ARIA וכותרות סמנטיות מותאמות לקוראי מסך.</li>
                  <li>אפשרות להגדלת גופנים, גופן קריא, הדגשת קישורים ועצירת תנועה.</li>
                </ul>
              </div>

              <div>
                <strong className="block text-stone-900 dark:text-stone-100 mb-1">
                  יצירת קשר ופניות בנושא נגישות:
                </strong>
                <p>
                  אם נתקלתם בקושי בגלישה באתר או שיש לכם הצעה לשיפור הנגישות, נשמח לעמוד לרשותכם:
                </p>
                <div className="mt-2 p-3 bg-stone-50 dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 space-y-1">
                  <div>דוא״ל: <span dir="ltr" className="font-mono font-bold text-amber-800 dark:text-amber-400">simchaupdates.net@gmail.com</span></div>
                  <div>פנייה ישירה דרך טופס הודעה למנהלים באתר</div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-stone-100 dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 text-left">
              <button
                onClick={() => setStatementOpen(false)}
                className="px-4 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs"
              >
                סגור הצהרה
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
