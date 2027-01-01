import React, { useEffect, useState } from 'react';
import { toPng } from 'html-to-image';
import { useWeddings } from '../context/WeddingsContext';
import { DEFAULT_GROOM_YESHIVA, Wedding } from '../types/wedding';
import {
  AssignableAdminRole,
  isOwnerEmail,
  isWeddingOnlyRole,
} from '../types/admin';
import { HallPreset } from '../data/initialHalls';
import { BlockedDate } from '../types/blockedDate';
import { AddWeddingForm } from './AddWeddingForm';
import { EditWeddingModal } from './EditWeddingModal';
import { approximateHebrewDate, getHebrewDayOfWeek } from '../utils/hebrewDate';
import { getHebrewHolidayName } from '../utils/hebrewCalendar';
import { downloadWeddingCardPlacard } from '../utils/cardDownloader';
import {
  openGoogleTransitDirections,
  openMoovitTransitDirections,
  openWazeDirections,
} from '../utils/navigation';
import {
  Lock,
  User,
  LogOut,
  ShieldCheck,
  Calendar,
  CalendarOff,
  CalendarX,
  Archive,
  Download,
  Sparkles,
  MessageSquare,
  Mail,
  Users,
  Image as ImageIcon,
  PlusCircle,
  Trash2,
  AlertTriangle,
  CheckCircle,
  Eye,
  EyeOff,
  Pencil,
  Upload,
  RefreshCw,
  Crown,
  FileSpreadsheet,
  X,
  Save,
  Building2,
  MapPin,
  Phone,
  Loader2,
  ExternalLink,
  Search,
  Megaphone,
  ArrowRight,
  Repeat,
  ListPlus,
  CheckSquare,
  Square,
  CalendarDays,
  Check,
  Plus,
  Layers,
  ListChecks,
  Link2,
  Tags,
  Newspaper,
} from 'lucide-react';
import { exportWeddingsToExcel } from '../utils/excelExport';
import { TelephonyManager } from './TelephonyManager';
import { DirectLinksPanel } from './DirectLinksPanel';
import { WeddingGroupsManager } from './WeddingGroupsManager';
import { WhatsNewManager } from './WhatsNewManager';
import { WeddingGroupBadges } from './WeddingGroupBadges';
import { HebrewCalendarView } from './HebrewCalendarView';
import { normalizeInternalDirectLink, updateDirectLinkParameters } from '../utils/directLinks';
import { auth } from '../lib/firebase';
import {
  callWeddingEmailScript,
  sendManualEmailToSubscribers,
  sendTestMonthlyCalendarEmail as sendMonthlyCalendarEmailTest,
} from '../utils/weddingEmailNotifications';
import { syncWeddingCardImage } from '../utils/weddingCardImageSync';
import type { ConstructionNoticeAction, GroomResource } from '../context/WeddingsContext';

type AdminTab =
  | 'weddings'
  | 'archive'
  | 'events'
  | 'blocked_dates'
  | 'halls'
  | 'messages'
  | 'email_test'
  | 'groups'
  | 'news'
  | 'users'
  | 'logo'
  | 'notice'
  | 'grooms'
  | 'telephony'
  | 'links';

const WEEKDAY_OPTIONS = [
  { dayIndex: 0, label: 'יום ראשון', short: 'א׳' },
  { dayIndex: 1, label: 'יום שני', short: 'ב׳' },
  { dayIndex: 2, label: 'יום שלישי', short: 'ג׳' },
  { dayIndex: 3, label: 'יום רביעי', short: 'ד׳' },
  { dayIndex: 4, label: 'יום חמישי', short: 'ה׳' },
  { dayIndex: 5, label: 'יום שישי', short: 'ו׳' },
];

type HolidayConflictDate = {
  dateIso: string;
  holidayName: string;
  includeNotice: boolean;
};

interface EmailSubscriber {
  name: string;
  email: string;
  groupIds: string[];
  status: string;
  registeredAt: string;
  deliveryDay: 'same_day' | 'day_before' | 'two_days_before';
  deliveryHour: string;
}

function normalizeGroomResourceLink(value: string): string | null {
  const internalLink = normalizeInternalDirectLink(value);
  if (internalLink) return internalLink;

  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export const AdminPanel: React.FC = () => {
  const {
    currentAdmin,
    adminSignInError,
    loginWithGoogle,
    logoutAdmin,
    seedInitialDataToFirestore,
    weddings,
    weddingGroups,
    weddingLabels,
    deleteWedding,
    getPastWeddings,
    getUpcomingWeddings,
    blockedDates,
    addBlockedDate,
    addBlockedDatesBatch,
    updateBlockedDate,
    deleteBlockedDate,
    deleteBlockedDatesBatch,
    clearBlockedDates,
    halls,
    addHall,
    updateHall,
    deleteHall,
    resetHallsToDefault,
    events,
    addEvent,
    deleteEvent,
    feedbackMessages,
    saveFeedbackReplyDraft,
    markFeedbackReplySent,
    markFeedbackRead,
    markFeedbackUnread,
    deleteFeedbackMessage,
    unreadFeedbackCount,
    adminUsers,
    addAdminUser,
    deleteAdminUser,
    customLogo,
    setCustomLogo,
    showConstructionNotice,
    setShowConstructionNotice,
    emailSignupDisabled,
    setEmailSignupDisabled,
    feedbackReplyEmail,
    setFeedbackReplyEmail,
    constructionNoticeText,
    setConstructionNoticeText,
    constructionNoticeActions,
    setConstructionNoticeActions,
    groomResources,
    setGroomResources,
    setDownloadCardWedding,
    setLegalModalType,
    setActiveTab,
  } = useWeddings();
  const isWeddingOnlyAdmin = isWeddingOnlyRole(currentAdmin?.role);
  const canManageGroups = Boolean(
    currentAdmin?.isOwner || currentAdmin?.role === 'מנהל תוכן'
  );

  // Login state (Google Auth Only)
  const [loginError, setLoginError] = useState('');
  const [isGoogleLoggingIn, setIsGoogleLoggingIn] = useState(false);
  const [feedbackReplyDrafts, setFeedbackReplyDrafts] = useState<Record<string, string>>({});
  const [feedbackReplyRequestIds, setFeedbackReplyRequestIds] = useState<Record<string, string>>({});
  const [feedbackReplyStates, setFeedbackReplyStates] = useState<
    Record<string, { type: 'success' | 'error'; text: string }>
  >({});
  const [sendingFeedbackReplyId, setSendingFeedbackReplyId] = useState<string | null>(null);
  const [selectedTestWeddingId, setSelectedTestWeddingId] = useState('');
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isSendingMonthlyEmailTest, setIsSendingMonthlyEmailTest] = useState(false);
  const [monthlyEmailTestStatus, setMonthlyEmailTestStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [monthlyCalendarCaptureDate, setMonthlyCalendarCaptureDate] = useState<string | null>(null);
  const [emailSubscribers, setEmailSubscribers] = useState<EmailSubscriber[] | null>(null);
  const [isLoadingEmailSubscribers, setIsLoadingEmailSubscribers] = useState(false);
  const [emailSubscribersError, setEmailSubscribersError] = useState('');
  const [manualEmailSubject, setManualEmailSubject] = useState('');
  const [manualEmailBody, setManualEmailBody] = useState('');
  const [manualEmailAudience, setManualEmailAudience] = useState<'all' | 'groups'>('all');
  const [manualEmailGroupIds, setManualEmailGroupIds] = useState<string[]>([]);
  const [manualEmailRequestId, setManualEmailRequestId] = useState<string | null>(null);
  const [isSendingManualEmail, setIsSendingManualEmail] = useState(false);
  const [manualEmailStatus, setManualEmailStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isSyncingWeddingCardImages, setIsSyncingWeddingCardImages] = useState(false);
  const [weddingCardImageSyncStatus, setWeddingCardImageSyncStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Active admin tab
  const [requestedAdminTab, setRequestedAdminTab] = useState<AdminTab>(() => {
    const section = new URLSearchParams(window.location.search).get('admin');
    const adminTabs: AdminTab[] = [
      'weddings', 'archive', 'events', 'blocked_dates', 'halls', 'messages', 'email_test', 'groups', 'users', 'logo', 'notice', 'grooms', 'telephony', 'links',
      'news',
    ];
    return adminTabs.includes(section as AdminTab) ? section as AdminTab : 'weddings';
  });
  const activeAdminTab = isWeddingOnlyAdmin ? 'weddings' : requestedAdminTab;
  const changeAdminTab = (tab: AdminTab) => {
    const nextTab = isWeddingOnlyAdmin ? 'weddings' : tab;
    setRequestedAdminTab(nextTab);
    updateDirectLinkParameters({ admin: nextTab });
  };
  useEffect(() => {
    if ((isWeddingOnlyAdmin || (currentAdmin && !canManageGroups && (requestedAdminTab === 'groups' || requestedAdminTab === 'news')))
      && requestedAdminTab !== 'weddings') {
      setRequestedAdminTab('weddings');
      updateDirectLinkParameters({ admin: 'weddings' });
    }
  }, [canManageGroups, currentAdmin, isWeddingOnlyAdmin, requestedAdminTab]);
  const [showAddWeddingInWeddingsTab, setShowAddWeddingInWeddingsTabState] = useState(
    () => new URLSearchParams(window.location.search).get('add') === 'wedding'
  );
  const setShowAddWeddingInWeddingsTab = (show: boolean) => {
    setShowAddWeddingInWeddingsTabState(show);
    updateDirectLinkParameters({ add: show ? 'wedding' : null });
  };

  // Site Notice Edit state
  const [noticeDraftText, setNoticeDraftText] = useState(constructionNoticeText);
  const [noticeActionDrafts, setNoticeActionDrafts] = useState<ConstructionNoticeAction[]>(constructionNoticeActions);
  const [noticeSaveError, setNoticeSaveError] = useState('');
  const [noticeSaveSuccess, setNoticeSaveSuccess] = useState(false);
  const [groomResourceDrafts, setGroomResourceDrafts] = useState<GroomResource[]>(groomResources);
  const [groomResourceSaveError, setGroomResourceSaveError] = useState('');
  const [groomResourceSaveSuccess, setGroomResourceSaveSuccess] = useState(false);

  useEffect(() => {
    setNoticeDraftText(constructionNoticeText);
    setNoticeActionDrafts(constructionNoticeActions);
  }, [constructionNoticeText, constructionNoticeActions]);

  useEffect(() => {
    setGroomResourceDrafts(groomResources);
  }, [groomResources]);

  // Archive search & filter
  const [archiveSearchQuery, setArchiveSearchQuery] = useState('');

  // Blocked Dates State
  const [blockedDateMode, setBlockedDateMode] = useState<'single' | 'weekdays' | 'multiple'>('single');
  const [newBlockedDateIso, setNewBlockedDateIso] = useState('');
  const [newBlockedTitle, setNewBlockedTitle] = useState('');
  const [newBlockedNote, setNewBlockedNote] = useState('');
  const [newBlockedDisplayMode, setNewBlockedDisplayMode] = useState<'alert' | 'message'>('alert');
  const [editingBlockedId, setEditingBlockedId] = useState<string | null>(null);
  const [blockedSearchQuery, setBlockedSearchQuery] = useState('');
  const [blockedFormMsg, setBlockedFormMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [holidayConflictDates, setHolidayConflictDates] = useState<
    HolidayConflictDate[] | null
  >(null);
  const [resolveHolidayChoice, setResolveHolidayChoice] = useState<
    ((choices: HolidayConflictDate[] | null) => void) | null
  >(null);

  // Weekdays selection state
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([5]); // Friday default
  const [weekdaysStartDate, setWeekdaysStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [weekdaysEndDate, setWeekdaysEndDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().split('T')[0];
  });

  // Multiple arbitrary dates state
  const [customMultiDates, setCustomMultiDates] = useState<string[]>([]);
  const [pickerMultiDateInput, setPickerMultiDateInput] = useState('');
  const [rangeStartDate, setRangeStartDate] = useState('');
  const [rangeEndDate, setRangeEndDate] = useState('');

  // Bulk selection for blocked dates list
  const [selectedBlockedIds, setSelectedBlockedIds] = useState<string[]>([]);

  // Edit Wedding Modal state
  const [editingWedding, setEditingWedding] = useState<Wedding | null>(null);

  // Confirmation modal state for deletion
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteType, setConfirmDeleteType] = useState<
    'wedding' | 'event' | 'user' | 'message' | 'hall' | 'blocked_date' | 'blocked_dates_batch' | null
  >(null);
  const [isDeletingWedding, setIsDeletingWedding] = useState(false);
  const [deleteWeddingError, setDeleteWeddingError] = useState('');

  // Default Halls Form State
  const [newHallName, setNewHallName] = useState('');
  const [newHallCity, setNewHallCity] = useState('');
  const [newHallAddress, setNewHallAddress] = useState('');
  const [newHallWaze, setNewHallWaze] = useState('');
  const [newHallMaps, setNewHallMaps] = useState('');
  const [hallSearchQuery, setHallSearchQuery] = useState('');
  const [editingHall, setEditingHall] = useState<HallPreset | null>(null);
  const [hallFormMsg, setHallFormMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // New Admin User Form state (Google Auth Only)
  const [newUserName, setNewUserName] = useState('');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserRole, setNewUserRole] = useState<AssignableAdminRole>('מנהל תוכן');
  const [userFormMsg, setUserFormMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);

  // New General Event Form state
  const [eventTitle, setEventTitle] = useState('');
  const [eventCategory, setEventCategory] = useState<
    | 'שמחות בבית רבותינו שליט״א'
    | 'שמחת בית השואבה'
    | 'מסיבת חנוכה'
    | 'משתה פורים'
    | 'מעמד סיום מסכת'
    | 'שבת התאחדות'
    | 'כנס בוגרים'
    | 'אחר'
  >('שמחות בבית רבותינו שליט״א');
  const [eventDateGregorian, setEventDateGregorian] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [eventTime, setEventTime] = useState('21:00');
  const [eventLocation, setEventLocation] = useState('היכל הישיבה - כרמיאל');
  const [eventAddress, setEventAddress] = useState('רחוב נתיב הגליל 12');
  const [eventMusicians, setEventMusicians] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventCreatedMsg, setEventCreatedMsg] = useState(false);

  // Logo upload state
  const [logoPreview, setLogoPreview] = useState<string | null>(customLogo);
  const [logoSuccessMsg, setLogoSuccessMsg] = useState(false);

  const handleGoogleLogin = async () => {
    setIsGoogleLoggingIn(true);
    setLoginError('');
    try {
      const res = await loginWithGoogle();
      if (!res.success) {
        setLoginError(res.error || 'שגיאה בהתחברות באמצעות Google');
      }
    } catch (err: any) {
      setLoginError(err.message || 'שגיאה בהתחברות');
    } finally {
      setIsGoogleLoggingIn(false);
    }
  };

  const sendFeedbackReply = async (message: typeof feedbackMessages[number]) => {
    if (!message.senderEmail || sendingFeedbackReplyId) return;
    const replyText = (feedbackReplyDrafts[message.id] ?? message.replyDraftText ?? '').trim();
    if (!replyText) {
      setFeedbackReplyStates((previous) => ({
        ...previous,
        [message.id]: { type: 'error', text: 'יש לכתוב את תוכן התשובה לפני השליחה.' },
      }));
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      setFeedbackReplyStates((previous) => ({
        ...previous,
        [message.id]: { type: 'error', text: 'נדרשת התחברות מחדש כדי לשלוח תשובה.' },
      }));
      return;
    }

    const requestId = feedbackReplyRequestIds[message.id] || message.replyRequestId || crypto.randomUUID();
    setSendingFeedbackReplyId(message.id);
    setFeedbackReplyStates((previous) => {
      const next = { ...previous };
      delete next[message.id];
      return next;
    });

    try {
      await saveFeedbackReplyDraft(message.id, replyText, requestId);
      setFeedbackReplyRequestIds((previous) => ({ ...previous, [message.id]: requestId }));
      const idToken = await user.getIdToken();
      const result = await callWeddingEmailScript('sendFeedbackReply', {
        feedbackId: message.id,
        replyRequestId: requestId,
        idToken,
      });
      if (result.ok !== true || result.sent !== true) {
        throw new Error(result.error || 'Email reply failed.');
      }

      await markFeedbackReplySent(message.id, replyText, new Date().toISOString());
      setFeedbackReplyDrafts((previous) => ({ ...previous, [message.id]: '' }));
      setFeedbackReplyRequestIds((previous) => {
        const next = { ...previous };
        delete next[message.id];
        return next;
      });
      setFeedbackReplyStates((previous) => ({
        ...previous,
        [message.id]: {
          type: 'success',
          text: `Gmail אישר קבלת ההודעה לשליחה אל ${message.senderEmail}. אין בכך אישור מסירה; בדוק גם בתיקיות נשלח ודואר זבל.`,
        },
      }));
    } catch (error) {
      console.error('Feedback email reply failed:', error);
      setFeedbackReplyStates((previous) => ({
        ...previous,
        [message.id]: {
          type: 'error',
          text: 'שליחת התשובה נכשלה. הטיוטה נשמרה; אפשר לנסות שוב.',
        },
      }));
    } finally {
      setSendingFeedbackReplyId(null);
    }
  };

  const sendTestWeddingEmail = async () => {
    if (isSendingTestEmail) return;
    if (!selectedTestWeddingId) {
      setTestEmailStatus({ type: 'error', text: 'יש לבחור חתונה לדוגמה.' });
      return;
    }

    const user = auth.currentUser;
    if (!user?.email) {
      setTestEmailStatus({ type: 'error', text: 'נדרשת התחברות מחדש כדי לשלוח מייל בדיקה.' });
      return;
    }

    setIsSendingTestEmail(true);
    setTestEmailStatus(null);
    try {
      const idToken = await user.getIdToken();
      const result = await callWeddingEmailScript('sendTestWeddingEmail', {
        weddingId: selectedTestWeddingId,
        requestId: crypto.randomUUID(),
        idToken,
      });
      if (result.ok !== true || result.sent !== true) {
        throw new Error(result.error || 'Test wedding email failed.');
      }

      setTestEmailStatus({
        type: 'success',
        text: `Gmail אישר קבלת מייל הבדיקה לשליחה אל ${user.email}. בדוק גם בתיקיות נשלח ודואר זבל.`,
      });
    } catch (error) {
      console.error('Test wedding email failed:', error);
      setTestEmailStatus({
        type: 'error',
        text: 'שליחת מייל הבדיקה נכשלה. בדוק שהסקריפט פורסם ושיש לו הרשאות Gmail, ונסה שוב.',
      });
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const sendTestMonthlyCalendarEmail = async () => {
    if (isSendingMonthlyEmailTest) return;
    const user = auth.currentUser;
    if (!user?.email) {
      setMonthlyEmailTestStatus({ type: 'error', text: 'נדרשת התחברות מחדש כדי לשלוח מייל בדיקה.' });
      return;
    }

    setIsSendingMonthlyEmailTest(true);
    setMonthlyEmailTestStatus(null);
    try {
      const monthParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jerusalem',
        year: 'numeric',
        month: '2-digit',
      }).formatToParts(new Date());
      const year = monthParts.find((part) => part.type === 'year')?.value;
      const month = monthParts.find((part) => part.type === 'month')?.value;
      if (!year || !month) throw new Error('Could not determine the current Israel month.');
      const monthKey = `${year}-${month}`;
      setMonthlyCalendarCaptureDate(`${monthKey}-15`);
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
      });
      await document.fonts.ready;

      const calendarNode = document.querySelector<HTMLElement>('[data-calendar-screenshot]');
      if (!calendarNode) throw new Error('The calendar screenshot view was not rendered.');
      const pngData = await toPng(calendarNode, { pixelRatio: 1, cacheBust: true });

      const result = await sendMonthlyCalendarEmailTest({
        requestId: crypto.randomUUID(),
        idToken: await user.getIdToken(),
        monthKey,
        pngData,
      });
      if (result.ok !== true || result.sent !== true) {
        throw new Error(result.error || 'Test monthly calendar email failed.');
      }

      setMonthlyEmailTestStatus({
        type: 'success',
        text: `צילום הלוח נשמר. Gmail אישר שליחת מייל הבדיקה עם קובץ PDF מעודכן לתאריך של היום אל ${user.email}; בדוק גם בתיקיות נשלח ודואר זבל.`,
      });
    } catch (error) {
      console.error('Test monthly calendar email failed:', error);
      setMonthlyEmailTestStatus({
        type: 'error',
        text: 'יצירת צילום הלוח או קובץ ה-PDF, או שליחת מייל הבדיקה, נכשלה. בדוק שהסקריפט פורסם ושיש לו הרשאות Drive, Gmail ו-Firestore.',
      });
    } finally {
      setMonthlyCalendarCaptureDate(null);
      setIsSendingMonthlyEmailTest(false);
    }
  };

  const loadEmailSubscribers = async () => {
    if (isLoadingEmailSubscribers) return;
    const user = auth.currentUser;
    if (!user) {
      setEmailSubscribersError('נדרשת התחברות מחדש כדי לצפות בנרשמים.');
      return;
    }

    setIsLoadingEmailSubscribers(true);
    setEmailSubscribersError('');
    try {
      const idToken = await user.getIdToken();
      const result = await callWeddingEmailScript('listEmailSubscribers', { idToken });
      if (result.ok !== true || !Array.isArray(result.subscribers)) {
        throw new Error(result.error || 'Subscriber list request failed.');
      }
      setEmailSubscribers(result.subscribers.map((subscriber) => {
        const rawGroups = subscriber.groupIds || subscriber.shiurim || [];
        return {
          ...subscriber,
          groupIds: [...new Set(rawGroups.map((value) =>
            weddingGroups.find((group) =>
              group.id === value || group.name === value || group.legacyNames.includes(value)
            )?.id || value
          ))],
        };
      }));
    } catch (error) {
      console.error('Loading email subscribers failed:', error);
      setEmailSubscribersError('טעינת רשימת הנרשמים נכשלה. בדוק שהסקריפט המעודכן פורסם ונסה שוב.');
    } finally {
      setIsLoadingEmailSubscribers(false);
    }
  };

  const downloadEmailSubscribers = () => {
    if (!emailSubscribers) return;

    const uniqueEmails = new Map<string, string>();
    emailSubscribers.forEach(({ email }) => {
      const address = email.trim();
      const normalizedAddress = address.toLowerCase();
      if (normalizedAddress && !uniqueEmails.has(normalizedAddress)) {
        uniqueEmails.set(normalizedAddress, address);
      }
    });

    const addresses = Array.from(uniqueEmails.values());
    if (!addresses.length) return;

    const file = new Blob([addresses.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const fileUrl = URL.createObjectURL(file);
    const downloadLink = document.createElement('a');
    downloadLink.href = fileUrl;
    downloadLink.download = `email-addresses-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
  };

  const sendManualEmail = async () => {
    if (isSendingManualEmail) return;
    const subject = manualEmailSubject.trim();
    const body = manualEmailBody.trim();
    if (!subject || !body) {
      setManualEmailStatus({ type: 'error', text: 'יש למלא נושא ותוכן לפני השליחה.' });
      return;
    }
    if (!emailSubscribers) {
      setManualEmailStatus({ type: 'error', text: 'יש לטעון תחילה את רשימת הנרשמים הפעילים.' });
      return;
    }
    if (manualEmailAudience === 'groups' && !manualEmailGroupIds.length) {
      setManualEmailStatus({ type: 'error', text: 'יש לבחור לפחות קבוצה אחת, או לבחור שליחה לכל הנרשמים.' });
      return;
    }
    const recipientCount = new Set(
      emailSubscribers
        .filter((subscriber) => subscriber.status === 'פעיל')
        .filter((subscriber) => manualEmailAudience === 'all'
          || subscriber.groupIds.some((groupId) => manualEmailGroupIds.includes(groupId)))
        .map((subscriber) => subscriber.email.trim().toLowerCase())
        .filter(Boolean)
    ).size;
    if (recipientCount === 0) {
      setManualEmailStatus({ type: 'error', text: 'לא נמצאו נרשמים פעילים לשליחה.' });
      return;
    }
    const user = auth.currentUser;
    if (!user) {
      setManualEmailStatus({ type: 'error', text: 'נדרשת התחברות מחדש כדי לשלוח מייל.' });
      return;
    }
    const audienceDescription = manualEmailAudience === 'all'
      ? 'לכל הקבוצות'
      : `לקבוצות ${weddingGroups
          .filter((group) => manualEmailGroupIds.includes(group.id))
          .map((group) => group.name)
          .join(', ')}`;
    if (!manualEmailRequestId
      && !window.confirm(`המייל יישלח בנפרד ל-${recipientCount} נרשמים פעילים (${audienceDescription}). להמשיך?`)) {
      return;
    }

    const requestId = manualEmailRequestId || crypto.randomUUID();
    setManualEmailRequestId(requestId);
    setIsSendingManualEmail(true);
    setManualEmailStatus(null);
    try {
      const result = await sendManualEmailToSubscribers({
        subject,
        body,
        groupIds: JSON.stringify(manualEmailAudience === 'all' ? [] : manualEmailGroupIds),
        requestId,
        idToken: await user.getIdToken(),
      });
      if (result.ok !== true
        || typeof result.sentCount !== 'number'
        || typeof result.failedCount !== 'number'
        || typeof result.recipientCount !== 'number') {
        throw new Error(result.error || 'Manual subscriber email failed.');
      }

      setManualEmailStatus({
        type: result.failedCount === 0 ? 'success' : 'error',
        text: result.alreadySent
          ? `הבקשה הזו כבר טופלה: Gmail אישר שליחה ל-${result.sentCount} מתוך ${result.recipientCount} כתובות; ${result.failedCount} נכשלו.`
          : `Gmail אישר שליחה ל-${result.sentCount} מתוך ${result.recipientCount} כתובות; ${result.failedCount} נכשלו. בדוק גם בתיקיות נשלח ודואר זבל.`,
      });
      setManualEmailRequestId(null);
    } catch (error) {
      console.error('Manual subscriber email failed:', error);
      setManualEmailStatus({
        type: 'error',
        text: 'לא התקבל אישור סופי מהסקריפט. אפשר ללחוץ שוב כדי להמשיך את אותה בקשת שליחה בלי לשלוח מחדש לנמענים שכבר קיבלו אותה.',
      });
    } finally {
      setIsSendingManualEmail(false);
    }
  };

  const syncAllWeddingCardImages = async () => {
    if (isSyncingWeddingCardImages) return;
    if (!auth.currentUser) {
      setWeddingCardImageSyncStatus({
        type: 'error',
        text: 'נדרשת התחברות מחדש כדי לסנכרן תמונות כרטיסייה.',
      });
      return;
    }

    setIsSyncingWeddingCardImages(true);
    setWeddingCardImageSyncStatus(null);
    let syncedCount = 0;
    try {
      for (const wedding of weddings) {
        await syncWeddingCardImage(wedding, weddingLabels, weddingGroups);
        syncedCount += 1;
        setWeddingCardImageSyncStatus({
          type: 'success',
          text: `סונכרנו ${syncedCount} מתוך ${weddings.length} כרטיסיות...`,
        });
      }
      setWeddingCardImageSyncStatus({
        type: 'success',
        text: `כל ${syncedCount} תמונות הכרטיסייה נשמרו ב-Google Drive.`,
      });
    } catch (error) {
      console.error('Wedding card image sync failed:', error);
      const reason = error instanceof Error ? error.message : String(error);
      setWeddingCardImageSyncStatus({
        type: 'error',
        text: `הסנכרון נעצר אחרי ${syncedCount} מתוך ${weddings.length} כרטיסיות. סיבה: ${reason}`,
      });
    } finally {
      setIsSyncingWeddingCardImages(false);
    }
  };

  // If not logged in, show Login Screen
  if (!currentAdmin) {
    const visibleLoginError = loginError || adminSignInError;

    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white dark:bg-[#141210] rounded-3xl shadow-xl border border-stone-200 dark:border-stone-800 overflow-hidden" dir="rtl">
          {/* Header */}
          <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 p-6 text-center text-white border-b border-amber-900/50">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 mb-3 shadow-inner">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-serif font-bold text-amber-100">
              כניסה לדף הניהול
            </h2>
            <p className="text-xs text-stone-300 mt-1 font-serif">
              ישיבת רנה של תורה - כרמיאל • אימות חשבון Google בלבד
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {visibleLoginError && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-medium flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                <span className="leading-relaxed">{visibleLoginError}</span>
              </div>
            )}

            {/* Primary Google Login Button */}
            <div className="space-y-3.5 pt-1">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isGoogleLoggingIn}
                className="w-full py-3.5 px-4 rounded-2xl font-bold text-sm text-stone-900 dark:text-stone-100 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 border-2 border-stone-300 dark:border-stone-700 hover:border-amber-600 dark:hover:border-amber-500 shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {isGoogleLoggingIn ? (
                  <Loader2 className="w-5 h-5 animate-spin text-amber-800 dark:text-amber-400" />
                ) : (
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>
                  {isGoogleLoggingIn ? 'מתחבר לזיהוי גוגל...' : 'כניסה באמצעות חשבון Google'}
                </span>
              </button>

            </div>

            <div className="flex items-center justify-center gap-3 pt-2 text-[11px] text-stone-500 dark:text-stone-400">
              <button
                type="button"
                onClick={() => setLegalModalType('privacy')}
                className="hover:text-amber-800 dark:hover:text-amber-300 transition-colors cursor-pointer underline-offset-2 hover:underline"
              >
                מדיניות פרטיות
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => setLegalModalType('terms')}
                className="hover:text-amber-800 dark:hover:text-amber-300 transition-colors cursor-pointer underline-offset-2 hover:underline"
              >
                תנאי שימוש
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="hover:text-amber-800 dark:hover:text-amber-300 transition-colors cursor-pointer"
              >
                חזרה לדף הבית
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Handle Event submit
  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;

    const hebrewDate = approximateHebrewDate(eventDateGregorian);
    const dayName = getHebrewDayOfWeek(eventDateGregorian);

    addEvent({
      title: eventTitle.trim(),
      category: eventCategory,
      dateGregorian: eventDateGregorian,
      dateHebrew: hebrewDate,
      dayOfWeekHebrew: dayName,
      time: eventTime,
      location: eventLocation.trim(),
      address: eventAddress.trim() || undefined,
      musicians: eventMusicians.trim() || undefined,
      description: eventDescription.trim() || undefined,
      mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(`${eventLocation} ${eventAddress}`)}`,
    });

    setEventCreatedMsg(true);
    setEventTitle('');
    setEventMusicians('');
    setEventDescription('');
    setTimeout(() => setEventCreatedMsg(false), 3000);
  };

  // Handle Add Admin User (Google Auth)
  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormMsg(null);
    setIsAddingAdmin(true);
    const emailToUse = newUserName.trim().toLowerCase();
    let adminSaved = false;
    try {
      const res = await addAdminUser({
        email: emailToUse,
        fullName: newUserFullName.trim() || emailToUse,
        role: newUserRole,
      });

      if (!res.success) {
        setUserFormMsg({ type: 'error', text: res.error || 'שגיאה בהוספת מנהל' });
        return;
      }

      adminSaved = true;
      setNewUserName('');
      setNewUserFullName('');
      const user = auth.currentUser;
      if (!user) throw new Error('לא נמצאה התחברות מנהל פעילה.');
      const invitation = await callWeddingEmailScript('sendAdminInvitation', {
        email: emailToUse,
        idToken: await user.getIdToken(),
      });
      if (!invitation.ok || !invitation.sent) {
        const invitationErrorMessages: Record<string, string> = {
          unauthorized: 'אין הרשאה לשלוח הזמנה זו.',
          admin_not_found: 'המנהל נשמר, אך לא נמצא ברשימת ההרשאות לשליחת ההזמנה.',
          invalid_request: 'פרטי ההזמנה אינם תקינים.',
          request_failed: 'שירות הדיוור נכשל בעת שליחת ההזמנה.',
        };
        setUserFormMsg({
          type: 'error',
          text: `המנהל נוסף, אך מייל ההזמנה לא נשלח: ${
            invitation.error
              ? invitationErrorMessages[invitation.error] || invitation.error
              : 'שגיאה בשליחת המייל'
          }`,
        });
        return;
      }
      setUserFormMsg({
        type: 'success',
        text: `המנהל נוסף ונשלח מייל הזמנה אל ${emailToUse}.`,
      });
    } catch (error) {
      setUserFormMsg({
        type: 'error',
        text: adminSaved
          ? `המנהל נוסף, אך מייל ההזמנה לא נשלח: ${
            error instanceof Error && error.message === 'Google Apps Script request failed.'
              ? 'שירות הדיוור אינו זמין כרגע.'
              : error instanceof Error ? error.message : 'שגיאה לא צפויה'
          }`
          : 'לא ניתן להוסיף את המנהל: שמירת הפרטים נכשלה. בדקו את ההרשאות והחיבור ונסו שוב.',
      });
    } finally {
      setIsAddingAdmin(false);
    }
  };

  // Handle Logo Upload via FileReader
  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('נא לבחור קובץ תמונה תקין (PNG, JPG, SVG, WebP)');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setLogoPreview(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLogo = () => {
    if (logoPreview) {
      setCustomLogo(logoPreview);
      setLogoSuccessMsg(true);
      setTimeout(() => setLogoSuccessMsg(false), 3000);
    }
  };

  const handleResetLogo = () => {
    setCustomLogo(null);
    setLogoPreview(null);
    setLogoSuccessMsg(true);
    setTimeout(() => setLogoSuccessMsg(false), 3000);
  };

  const handleSaveNoticeText = () => {
    setNoticeSaveSuccess(false);
    const enteredActions = noticeActionDrafts.filter(
      (action) => action.link.trim() || action.label.trim()
    );
    const savedActions: ConstructionNoticeAction[] = [];

    for (const action of enteredActions) {
      const link = action.link.trim();
      const label = action.label.trim();
      if (!link || !label) {
        setNoticeSaveError('בכל קישור יש למלא גם כתובת וגם כיתוב, או להסיר את השורה הריקה.');
        return;
      }

      const normalizedLink = normalizeInternalDirectLink(link);
      if (!normalizedLink) {
        setNoticeSaveError('יש להזין קישור פנימי תקין לאתר. אפשר להעתיק קישור מלשונית הקישורים הישירים.');
        return;
      }

      savedActions.push({ ...action, link: normalizedLink, label });
    }

    setNoticeSaveError('');
    setConstructionNoticeText(noticeDraftText);
    setConstructionNoticeActions(savedActions);
    setNoticeSaveSuccess(true);
    setTimeout(() => setNoticeSaveSuccess(false), 3500);
  };

  const handleResetNoticeText = () => {
    const defaultText = 'האתר בשלבי בניה. נשמח לשמוע כל הערה או הצעה לשיפור.';
    setNoticeDraftText(defaultText);
    setNoticeActionDrafts([]);
    setNoticeSaveError('');
    setConstructionNoticeText(defaultText);
    setConstructionNoticeActions([]);
    setNoticeSaveSuccess(true);
    setTimeout(() => setNoticeSaveSuccess(false), 3500);
  };

  const handleSaveGroomResources = () => {
    setGroomResourceSaveSuccess(false);
    const enteredResources = groomResourceDrafts.filter(
      (resource) => resource.link.trim() || resource.label.trim() || resource.content?.trim()
    );
    const savedResources: GroomResource[] = [];

    for (const resource of enteredResources) {
      const label = resource.label.trim();
      const link = resource.link.trim();
      const content = resource.content?.trim() || '';
      if (!label) {
        setGroomResourceSaveError('יש למלא כיתוב לכל פריט, או להסיר את השורה הריקה.');
        return;
      }

      if (resource.kind === 'text') {
        if (!content) {
          setGroomResourceSaveError('יש להוסיף תוכן לדף הטקסט, או להסיר את הפריט.');
          return;
        }
        savedResources.push({ ...resource, label, link: '', content });
        continue;
      }

      if (!link) {
        setGroomResourceSaveError('יש למלא קישור לכל פריט, או להסיר את השורה הריקה.');
        return;
      }
      const normalizedLink = normalizeGroomResourceLink(link);
      if (!normalizedLink) {
        setGroomResourceSaveError('יש להזין קישור תקין שמתחיל ב־https:// או קישור פנימי לאתר.');
        return;
      }

      savedResources.push({ ...resource, label, link: normalizedLink, content: '' });
    }

    setGroomResourceSaveError('');
    setGroomResources(savedResources);
    setGroomResourceDrafts(savedResources);
    setGroomResourceSaveSuccess(true);
    setTimeout(() => setGroomResourceSaveSuccess(false), 3500);
  };

  // Handle Add New Hall
  const handleAddHall = (e: React.FormEvent) => {
    e.preventDefault();
    setHallFormMsg(null);
    if (!newHallName.trim() || !newHallCity.trim()) {
      setHallFormMsg({ type: 'error', text: 'נא למלא לפחות שם אולם ועיר.' });
      return;
    }

    addHall({
      name: newHallName.trim(),
      city: newHallCity.trim(),
      address: newHallAddress.trim(),
      wazeUrl:
        newHallWaze.trim() ||
        `https://waze.com/ul?q=${encodeURIComponent(`${newHallName.trim()} ${newHallCity.trim()}`)}`,
      mapsUrl:
        newHallMaps.trim() ||
        `https://maps.google.com/?q=${encodeURIComponent(`${newHallName.trim()} ${newHallCity.trim()}`)}`,
    });

    setHallFormMsg({
      type: 'success',
      text: `האולם "${newHallName.trim()}" נוסף בהצלחה לרשימת ברירת המחדל!`,
    });
    setNewHallName('');
    setNewHallCity('');
    setNewHallAddress('');
    setNewHallWaze('');
    setNewHallMaps('');
  };

  // Handle Confirm Deletions
  const executeDelete = async () => {
    if (!confirmDeleteId || !confirmDeleteType || isDeletingWedding) return;

    if (confirmDeleteType === 'wedding') {
      setIsDeletingWedding(true);
      setDeleteWeddingError('');
      try {
        await deleteWedding(confirmDeleteId);
        setConfirmDeleteId(null);
        setConfirmDeleteType(null);
      } catch (error) {
        console.error('Could not complete wedding deletion:', error);
        setDeleteWeddingError(
          error instanceof Error && error.name === 'WeddingCardImageDeletionError'
            ? error.message
            : 'מחיקת החתונה נכשלה. נא לבדוק את החיבור או הרשאות מנהל ולנסות שוב.'
        );
      } finally {
        setIsDeletingWedding(false);
      }
      return;
    } else if (confirmDeleteType === 'event') {
      deleteEvent(confirmDeleteId);
    } else if (confirmDeleteType === 'user') {
      deleteAdminUser(confirmDeleteId);
    } else if (confirmDeleteType === 'message') {
      deleteFeedbackMessage(confirmDeleteId);
    } else if (confirmDeleteType === 'hall') {
      deleteHall(confirmDeleteId);
    } else if (confirmDeleteType === 'blocked_date') {
      deleteBlockedDate(confirmDeleteId);
    } else if (confirmDeleteType === 'blocked_dates_batch') {
      deleteBlockedDatesBatch(selectedBlockedIds);
      setBlockedFormMsg({
        type: 'success',
        text: `נמחקו ${selectedBlockedIds.length} תאריכים חסומים בהצלחה!`,
      });
      setSelectedBlockedIds([]);
    }

    setConfirmDeleteId(null);
    setConfirmDeleteType(null);
  };

  // Helper to compute dates for selected weekdays in range
  const getDatesForWeekdays = (days: number[], startIso: string, endIso: string): string[] => {
    if (!days.length || !startIso || !endIso) return [];
    const start = new Date(startIso + 'T00:00:00');
    const end = new Date(endIso + 'T23:59:59');
    if (start > end) return [];

    const res: string[] = [];
    const cur = new Date(start);
    while (cur <= end) {
      if (days.includes(cur.getDay())) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, '0');
        const d = String(cur.getDate()).padStart(2, '0');
        res.push(`${y}-${m}-${d}`);
      }
      cur.setDate(cur.getDate() + 1);
    }
    return res;
  };

  // Helper to get all consecutive dates in range
  const getDatesInRange = (startIso: string, endIso: string): string[] => {
    if (!startIso || !endIso) return [];
    const start = new Date(startIso + 'T00:00:00');
    const end = new Date(endIso + 'T23:59:59');
    if (start > end) return [];

    const res: string[] = [];
    const cur = new Date(start);
    while (cur <= end) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      res.push(`${y}-${m}-${d}`);
      cur.setDate(cur.getDate() + 1);
    }
    return res;
  };

  const setHolidayNoticeChoice = (dateIso: string, includeNotice: boolean) => {
    setHolidayConflictDates((current) =>
      current?.map((date) => (date.dateIso === dateIso ? { ...date, includeNotice } : date)) ?? null
    );
  };

  const handleHolidayDisplayChoice = (choices: HolidayConflictDate[] | null) => {
    const resolve = resolveHolidayChoice;
    setHolidayConflictDates(null);
    setResolveHolidayChoice(null);
    resolve?.(choices);
  };

  // Handle Add / Edit Blocked Date
  const handleSaveBlockedDate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBlockedFormMsg(null);

    const titleToUse = newBlockedTitle.trim();
    if (!titleToUse) {
      setBlockedFormMsg({ type: 'error', text: 'נא להזין כותרת או כלל ישיבה לתאריכים אלו.' });
      return;
    }

    const noteToUse =
      newBlockedNote.trim() &&
      !newBlockedNote.includes('הנחיית') &&
      !newBlockedNote.includes('הנהלת הישיבה')
        ? newBlockedNote.trim()
        : undefined;

    const selectedDates =
      editingBlockedId || blockedDateMode === 'single'
        ? [newBlockedDateIso]
        : blockedDateMode === 'weekdays'
        ? getDatesForWeekdays(selectedWeekdays, weekdaysStartDate, weekdaysEndDate)
        : customMultiDates;
    const uniqueSelectedDates = Array.from(new Set(selectedDates.filter(Boolean)));
    const holidayConflicts = uniqueSelectedDates.flatMap((dateIso) => {
      const holidayName = getHebrewHolidayName(dateIso);
      return holidayName ? [{ dateIso, holidayName, includeNotice: false }] : [];
    });
    let includeNoticeOnHolidayDates = new Set<string>();

    if (holidayConflicts.length > 0) {
      const selectedHolidayChoices = await new Promise<HolidayConflictDate[] | null>((resolve) => {
        setHolidayConflictDates(holidayConflicts);
        setResolveHolidayChoice(() => resolve);
      });
      if (selectedHolidayChoices === null) return;
      includeNoticeOnHolidayDates = new Set(
        selectedHolidayChoices.filter((date) => date.includeNotice).map((date) => date.dateIso)
      );
    }

    const shouldSaveNotice = (dateIso: string) =>
      !getHebrewHolidayName(dateIso) || includeNoticeOnHolidayDates.has(dateIso);
    const holidayOnlyDates = (dates: string[]) =>
      dates.filter((dateIso) => getHebrewHolidayName(dateIso) && !includeNoticeOnHolidayDates.has(dateIso));
    const holidayDisplayChoice = (dateIso: string) =>
      getHebrewHolidayName(dateIso) && includeNoticeOnHolidayDates.has(dateIso)
        ? { showHolidayAlongside: true }
        : {};
    const removeExistingHolidayNotices = (dates: string[], extraIds: string[] = []) => {
      const dateSet = new Set(dates);
      const ids = new Set(extraIds);
      blockedDates.forEach((date) => {
        if (dateSet.has(date.dateGregorian)) ids.add(date.id);
      });
      if (ids.size > 0) deleteBlockedDatesBatch(Array.from(ids));
    };

    // 1. Editing an existing date
    if (editingBlockedId) {
      if (!newBlockedDateIso) {
        setBlockedFormMsg({ type: 'error', text: 'נא לבחור תאריך לועזי תקין.' });
        return;
      }
      if (!shouldSaveNotice(newBlockedDateIso)) {
        removeExistingHolidayNotices([newBlockedDateIso], [editingBlockedId]);
        setBlockedFormMsg({ type: 'success', text: 'החג נשאר מסומן בלבד; ההודעה/ההתראה לא נוספה.' });
        setEditingBlockedId(null);
        setNewBlockedDateIso('');
        setNewBlockedTitle('');
        setNewBlockedNote('');
        setNewBlockedDisplayMode('alert');
        return;
      }
      const hebDate = approximateHebrewDate(newBlockedDateIso);
      const dayOfWeek = getHebrewDayOfWeek(newBlockedDateIso);
      try {
        await updateBlockedDate(editingBlockedId, {
          dateGregorian: newBlockedDateIso,
          dateHebrew: hebDate,
          dayOfWeekHebrew: dayOfWeek,
          title: titleToUse,
          note: noteToUse,
          displayMode: newBlockedDisplayMode,
          ...holidayDisplayChoice(newBlockedDateIso),
        });
      } catch (error) {
        console.error('Failed to update blocked date:', error);
        setBlockedFormMsg({ type: 'error', text: 'שמירת התאריך נכשלה. בדקו הרשאות וחיבור לאינטרנט ונסו שוב.' });
        return;
      }
      setBlockedFormMsg({ type: 'success', text: 'התאריך החסום עודכן בהצלחה!' });
      setEditingBlockedId(null);
      setNewBlockedDateIso('');
      setNewBlockedTitle('');
      setNewBlockedNote('');
      setNewBlockedDisplayMode('alert');
      return;
    }

    // 2. Single date mode
    if (blockedDateMode === 'single') {
      if (!newBlockedDateIso) {
        setBlockedFormMsg({ type: 'error', text: 'נא לבחור תאריך לועזי.' });
        return;
      }
      if (!shouldSaveNotice(newBlockedDateIso)) {
        removeExistingHolidayNotices([newBlockedDateIso]);
        setBlockedFormMsg({ type: 'success', text: 'החג נשאר מסומן בלבד; ההודעה/ההתראה לא נוספה.' });
        setNewBlockedDateIso('');
        setNewBlockedTitle('');
        setNewBlockedNote('');
        return;
      }
      const hebDate = approximateHebrewDate(newBlockedDateIso);
      const dayOfWeek = getHebrewDayOfWeek(newBlockedDateIso);
      try {
        await addBlockedDate({
          dateGregorian: newBlockedDateIso,
          dateHebrew: hebDate,
          dayOfWeekHebrew: dayOfWeek,
          title: titleToUse,
          note: noteToUse,
          displayMode: newBlockedDisplayMode,
          ...holidayDisplayChoice(newBlockedDateIso),
        });
      } catch (error) {
        console.error('Failed to add blocked date:', error);
        setBlockedFormMsg({ type: 'error', text: 'שמירת התאריך נכשלה. בדקו הרשאות וחיבור לאינטרנט ונסו שוב.' });
        return;
      }
      setBlockedFormMsg({ type: 'success', text: 'התאריך נוסף בהצלחה לרשימת התאריכים החסומים!' });
      setNewBlockedDateIso('');
      setNewBlockedTitle('');
      setNewBlockedNote('');
      return;
    }

    // 3. Weekdays mode (recurring days of the week in date range)
    if (blockedDateMode === 'weekdays') {
      if (selectedWeekdays.length === 0) {
        setBlockedFormMsg({ type: 'error', text: 'נא לבחור לפחות יום אחד בשבוע (למשל: ימי שישי).' });
        return;
      }
      if (!weekdaysStartDate || !weekdaysEndDate) {
        setBlockedFormMsg({ type: 'error', text: 'נא לבחור טווח תאריכים תקין (מתאריך עד תאריך).' });
        return;
      }
      const matched = getDatesForWeekdays(selectedWeekdays, weekdaysStartDate, weekdaysEndDate);
      if (matched.length === 0) {
        setBlockedFormMsg({ type: 'error', text: 'לא נמצאו תאריכים מתאימים בימים שנבחרו בתוך הטווח.' });
        return;
      }
      const datesToSave = matched.filter(shouldSaveNotice);
      const holidayOnly = holidayOnlyDates(matched);
      const items = datesToSave.map((dIso) => ({
        dateGregorian: dIso,
        dateHebrew: approximateHebrewDate(dIso),
        dayOfWeekHebrew: getHebrewDayOfWeek(dIso),
        title: titleToUse,
        note: noteToUse,
        displayMode: newBlockedDisplayMode,
        ...holidayDisplayChoice(dIso),
      }));
      try {
        if (items.length > 0) await addBlockedDatesBatch(items);
      } catch (error) {
        console.error('Failed to save weekday blocked dates:', error);
        setBlockedFormMsg({ type: 'error', text: 'שמירת התאריכים נכשלה. בדקו הרשאות וחיבור לאינטרנט ונסו שוב.' });
        return;
      }
      removeExistingHolidayNotices(holidayOnly);
      setBlockedFormMsg({
        type: 'success',
        text:
          items.length > 0
            ? `הפעולה הוחלה בהצלחה בבת אחת על ${items.length} תאריכים${holidayOnly.length ? `; ב-${holidayOnly.length} תאריכים נשאר סימון החג בלבד` : ''}.`
            : `ב-${holidayOnly.length} התאריכים נשאר סימון החג בלבד; ההודעה/ההתראה לא נוספה.`,
      });
      setNewBlockedTitle('');
      setNewBlockedNote('');
      return;
    }

    // 4. Multiple dates mode
    if (blockedDateMode === 'multiple') {
      if (customMultiDates.length === 0) {
        setBlockedFormMsg({ type: 'error', text: 'נא להוסיף לפחות תאריך אחד לרשימה.' });
        return;
      }
      const datesToSave = customMultiDates.filter(shouldSaveNotice);
      const holidayOnly = holidayOnlyDates(customMultiDates);
      const items = datesToSave.map((dIso) => ({
        dateGregorian: dIso,
        dateHebrew: approximateHebrewDate(dIso),
        dayOfWeekHebrew: getHebrewDayOfWeek(dIso),
        title: titleToUse,
        note: noteToUse,
        displayMode: newBlockedDisplayMode,
        ...holidayDisplayChoice(dIso),
      }));
      try {
        if (items.length > 0) await addBlockedDatesBatch(items);
      } catch (error) {
        console.error('Failed to save selected blocked dates:', error);
        setBlockedFormMsg({ type: 'error', text: 'שמירת התאריכים נכשלה. בדקו הרשאות וחיבור לאינטרנט ונסו שוב.' });
        return;
      }
      removeExistingHolidayNotices(holidayOnly);
      setBlockedFormMsg({
        type: 'success',
        text:
          items.length > 0
            ? `הפעולה הוחלה בהצלחה בבת אחת על ${items.length} תאריכים${holidayOnly.length ? `; ב-${holidayOnly.length} תאריכים נשאר סימון החג בלבד` : ''}.`
            : `ב-${holidayOnly.length} התאריכים נשאר סימון החג בלבד; ההודעה/ההתראה לא נוספה.`,
      });
      setCustomMultiDates([]);
      setNewBlockedTitle('');
      setNewBlockedNote('');
      return;
    }
  };

  const handleEditBlockedDate = (b: BlockedDate) => {
    setEditingBlockedId(b.id);
    setBlockedDateMode('single');
    setNewBlockedDateIso(b.dateGregorian);
    setNewBlockedTitle(b.title);
    setNewBlockedNote(
      b.note && !b.note.includes('הנחיית') && !b.note.includes('הנהלת הישיבה')
        ? b.note
        : ''
    );
    setNewBlockedDisplayMode(b.displayMode === 'message' ? 'message' : 'alert');
  };

  const pastWeddings = getPastWeddings();
  const filteredPastWeddings = pastWeddings.filter((w) => {
    if (!archiveSearchQuery.trim()) return true;
    const q = archiveSearchQuery.toLowerCase().trim();
    return (
      w.groomName.toLowerCase().includes(q) ||
      w.brideName.toLowerCase().includes(q) ||
      w.hallName.toLowerCase().includes(q) ||
      w.city.toLowerCase().includes(q) ||
      w.dateHebrew.toLowerCase().includes(q) ||
      w.dateGregorian.includes(q) ||
      (w.groupNames?.some((groupName) => groupName.toLowerCase().includes(q)))
    );
  });

  const filteredBlockedDates = blockedDates.filter((b) => {
    if (!blockedSearchQuery.trim()) return true;
    const q = blockedSearchQuery.toLowerCase().trim();
    return (
      b.title.toLowerCase().includes(q) ||
      (b.note && b.note.toLowerCase().includes(q)) ||
      b.dateHebrew.toLowerCase().includes(q) ||
      b.dateGregorian.includes(q)
    );
  });

  const matchedWeekdayDates = getDatesForWeekdays(
    selectedWeekdays,
    weekdaysStartDate,
    weekdaysEndDate
  );

  const toggleWeekday = (dayIndex: number) => {
    setSelectedWeekdays((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort()
    );
  };

  const handleAddSingleDateToMulti = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!pickerMultiDateInput) return;
    if (!customMultiDates.includes(pickerMultiDateInput)) {
      setCustomMultiDates((prev) => [...prev, pickerMultiDateInput].sort());
    }
    setPickerMultiDateInput('');
  };

  const handleAddRangeToMulti = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!rangeStartDate || !rangeEndDate) return;
    const dates = getDatesInRange(rangeStartDate, rangeEndDate);
    if (dates.length === 0) return;
    setCustomMultiDates((prev) => Array.from(new Set([...prev, ...dates])).sort());
    setRangeStartDate('');
    setRangeEndDate('');
  };

  const handleRemoveDateFromMulti = (dateIso: string) => {
    setCustomMultiDates((prev) => prev.filter((d) => d !== dateIso));
  };

  const toggleSelectAllBlocked = () => {
    if (
      selectedBlockedIds.length === filteredBlockedDates.length &&
      filteredBlockedDates.length > 0
    ) {
      setSelectedBlockedIds([]);
    } else {
      setSelectedBlockedIds(filteredBlockedDates.map((b) => b.id));
    }
  };

  const toggleSelectBlockedId = (id: string) => {
    setSelectedBlockedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6" dir="rtl">
      {/* Top Banner & Status */}
      <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>מערכת ניהול מאובטחת • ישיבת רנה של תורה - כרמיאל</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-serif text-white flex items-center gap-3">
            <span>שלום, {currentAdmin.fullName}</span>
            <span className="text-xs font-sans px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-200 border border-amber-400/30">
              {currentAdmin.role}
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-stone-300 mt-1">
            {isWeddingOnlyAdmin
              ? 'גישה לניהול ועריכת חתונות בלבד'
              : 'ניהול ועריכת חתונות, מחיקת שמחות שהתבטלו, הוספת אירועים ישיבתיים, הודעות ומשתמשי מערכת'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-auto">
          <button
            onClick={() => setActiveTab('home')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            צפייה באתר הרגיל
          </button>

          <button
            onClick={logoutAdmin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-900/40 hover:bg-red-800/60 text-red-200 border border-red-700/40 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>התנתקות</span>
          </button>
        </div>
      </div>

      {/* 2-COLUMN ADMIN LAYOUT: Standing column on the right, content on the left */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* RIGHT SIDE: Standing Column of Links (שורה עומדת בצד ימין בסדר המבוקש) */}
        <aside className="sticky top-40 lg:top-32 w-full lg:w-72 shrink-0 max-h-[calc(100vh-10rem)] overflow-y-auto overscroll-contain bg-white dark:bg-[#141210] rounded-3xl p-3 sm:p-4 border border-stone-200 dark:border-stone-800 shadow-sm space-y-1.5">
          <div className="px-3 py-2 text-xs font-bold text-stone-400 dark:text-stone-500 font-serif border-b border-stone-100 dark:border-stone-800 mb-1 flex items-center justify-between">
            <span>תפריט ניהול המערכת</span>
            <span className="text-[10px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/80 px-2 py-0.5 rounded-full font-bold">
              {isWeddingOnlyAdmin
                ? 'לשונית אחת'
                : `${11 + Number(!isWeddingOnlyAdmin) + Number(canManageGroups) + Number(currentAdmin.isOwner) + 1} לשוניות`}
            </span>
          </div>

          {/* 1. ניהול ועריכת חתונות */}
          <button
            onClick={() => {
              changeAdminTab('weddings');
              setShowAddWeddingInWeddingsTab(false);
            }}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'weddings'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Calendar className={`w-4 h-4 ${activeAdminTab === 'weddings' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>ניהול ועריכת חתונות</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
              activeAdminTab === 'weddings' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
            }`}>
              {weddings.length}
            </span>
          </button>

          {!isWeddingOnlyAdmin && (
            <>
          {/* 2. ארכיון חתונות */}
          <button
            onClick={() => changeAdminTab('archive')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'archive'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Archive className={`w-4 h-4 ${activeAdminTab === 'archive' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>ארכיון חתונות</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
              activeAdminTab === 'archive' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
            }`}>
              {pastWeddings.length}
            </span>
          </button>

          {/* 3. אירועים ישבתיים */}
          <button
            onClick={() => changeAdminTab('events')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'events'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className={`w-4 h-4 ${activeAdminTab === 'events' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>אירועים ישבתיים</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
              activeAdminTab === 'events' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
            }`}>
              {events.length}
            </span>
          </button>

          {/* 4. תאריכים ללא חתונות */}
          <button
            onClick={() => changeAdminTab('blocked_dates')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'blocked_dates'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <CalendarOff className={`w-4 h-4 ${activeAdminTab === 'blocked_dates' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>תאריכים ללא חתונות</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
              activeAdminTab === 'blocked_dates' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
            }`}>
              {blockedDates.length}
            </span>
          </button>

          {/* 5. ניהול אולמות ברירת מחדל */}
          <button
            onClick={() => changeAdminTab('halls')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'halls'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Building2 className={`w-4 h-4 ${activeAdminTab === 'halls' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>ניהול אולמות ברירת מחדל</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
              activeAdminTab === 'halls' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
            }`}>
              {halls.length}
            </span>
          </button>

          {/* 6. הודעות ופניות */}
          <button
            onClick={() => changeAdminTab('messages')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'messages'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <MessageSquare className={`w-4 h-4 ${activeAdminTab === 'messages' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>הודעות ופניות</span>
            </div>
            {unreadFeedbackCount > 0 ? (
              <span className="px-2 py-0.5 rounded-full text-xs bg-red-600 text-white font-bold animate-pulse">
                {unreadFeedbackCount} חדשות
              </span>
            ) : (
              <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
                activeAdminTab === 'messages' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
              }`}>
                {feedbackMessages.length}
              </span>
            )}
          </button>

          {!isWeddingOnlyAdmin && (
            <button
              onClick={() => changeAdminTab('email_test')}
              className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
                activeAdminTab === 'email_test'
                  ? 'bg-amber-800 text-white shadow-md'
                  : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Mail className={`w-4 h-4 ${activeAdminTab === 'email_test' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
                <span>ניהול מיילים</span>
              </div>
            </button>
          )}

          {canManageGroups && (
            <button
              onClick={() => changeAdminTab('groups')}
              className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
                activeAdminTab === 'groups'
                  ? 'bg-amber-800 text-white shadow-md'
                  : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Tags className={`w-4 h-4 ${activeAdminTab === 'groups' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
                <span>ניהול קבוצות</span>
              </div>
            </button>
          )}

          {/* 7. ניהול משתמשים */}
          {currentAdmin.isOwner && (
            <button
              onClick={() => changeAdminTab('users')}
              className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
                activeAdminTab === 'users'
                  ? 'bg-amber-800 text-white shadow-md'
                  : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Users className={`w-4 h-4 ${activeAdminTab === 'users' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
                <span>ניהול משתמשים</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
                activeAdminTab === 'users' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
              }`}>
                {adminUsers.length}
              </span>
            </button>
          )}

          <button
            onClick={() => changeAdminTab('telephony')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'telephony'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Phone className={`w-4 h-4 ${activeAdminTab === 'telephony' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>ניהול הקו והצינתוקים</span>
            </div>
          </button>

          {/* 9. העלאת לוגו לאתר */}
          <button
            onClick={() => changeAdminTab('logo')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'logo'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <ImageIcon className={`w-4 h-4 ${activeAdminTab === 'logo' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span className="leading-tight">העלאת לוגו לאתר</span>
            </div>
          </button>

          <button
            onClick={() => changeAdminTab('notice')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'notice'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Megaphone className={`w-4 h-4 ${activeAdminTab === 'notice' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span className="leading-tight">עריכת תוכן הודעת דף הבית</span>
            </div>
          </button>

          {canManageGroups && (
            <button
              onClick={() => changeAdminTab('news')}
              className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
                activeAdminTab === 'news'
                  ? 'bg-amber-800 text-white shadow-md'
                  : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Newspaper className={`w-4 h-4 ${activeAdminTab === 'news' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
                <span>ניהול מה חדש?</span>
              </div>
            </button>
          )}

          <button
            onClick={() => changeAdminTab('links')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'links'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Link2 className={`w-4 h-4 ${activeAdminTab === 'links' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>קישורים ישירים</span>
            </div>
          </button>

          <button
            onClick={() => changeAdminTab('grooms')}
            className={`w-full px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-3 cursor-pointer text-right ${
              activeAdminTab === 'grooms'
                ? 'bg-amber-800 text-white shadow-md'
                : 'bg-stone-50/70 dark:bg-stone-900/60 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-200 border border-stone-200/60 dark:border-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Download className={`w-4 h-4 ${activeAdminTab === 'grooms' ? 'text-amber-200' : 'text-amber-800 dark:text-amber-400'}`} />
              <span>אזור חתנים</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
              activeAdminTab === 'grooms' ? 'bg-amber-900 text-amber-100' : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
            }`}>
              {groomResources.length}
            </span>
          </button>
            </>
          )}
        </aside>

        {/* LEFT SIDE: Content Column */}
        <div className="flex-1 w-full min-w-0">
          {activeAdminTab === 'telephony' && <TelephonyManager />}
          {activeAdminTab === 'links' && <DirectLinksPanel />}
          {activeAdminTab === 'groups' && canManageGroups && <WeddingGroupsManager />}
          {activeAdminTab === 'news' && canManageGroups && <WhatsNewManager />}
          {activeAdminTab === 'grooms' && (
            <div className="max-w-3xl space-y-6">
              <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
                <div className="mb-6 border-b border-stone-100 pb-4 dark:border-stone-800">
                  <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                    <Download className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    ניהול אזור חתנים
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                    הוסף קישורים, קבצים לתצוגה באתר או דפי טקסט שיופיעו באזור החתנים.
                  </p>
                </div>

                <div className="space-y-4">
                  {groomResourceDrafts.map((resource, index) => (
                    <div
                      key={resource.id}
                      className="grid gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 dark:border-stone-700 dark:bg-stone-900/50 sm:grid-cols-[1fr_1.4fr_0.8fr_auto]"
                    >
                      <div>
                        <label htmlFor={`groom-resource-label-${resource.id}`} className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                          הכיתוב שיופיע
                        </label>
                        <input
                          id={`groom-resource-label-${resource.id}`}
                          type="text"
                          value={resource.label}
                          onChange={(event) => {
                            setGroomResourceDrafts((items) => items.map((item) =>
                              item.id === resource.id ? { ...item, label: event.target.value } : item
                            ));
                            setGroomResourceSaveError('');
                          }}
                          placeholder="למשל: טופס פרטי חתן"
                          className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 dark:border-stone-700 dark:bg-stone-950"
                        />
                      </div>
                      {resource.kind === 'text' ? (
                        <div>
                          <label htmlFor={`groom-resource-content-${resource.id}`} className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            תוכן הדף
                          </label>
                          <textarea
                            id={`groom-resource-content-${resource.id}`}
                            value={resource.content || ''}
                            onChange={(event) => {
                              setGroomResourceDrafts((items) => items.map((item) =>
                                item.id === resource.id ? { ...item, content: event.target.value } : item
                              ));
                              setGroomResourceSaveError('');
                            }}
                            rows={3}
                            placeholder="כתוב כאן את תוכן הדף שיוצג לחתנים"
                            className="w-full resize-y rounded-xl border border-stone-300 bg-white p-3 text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 dark:border-stone-700 dark:bg-stone-950"
                          />
                          <p className="mt-1.5 text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
                            אפשר להדביק כתובות אינטרנט וכתובות מייל. הקישורים יהיו לחיצים, ולחיצה על כתובת מייל תעתיק אותה.
                          </p>
                        </div>
                      ) : (
                        <div>
                          <label htmlFor={`groom-resource-link-${resource.id}`} className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            כתובת הקישור או הקובץ
                          </label>
                          <input
                            id={`groom-resource-link-${resource.id}`}
                            type="url"
                            dir="ltr"
                            value={resource.link}
                            onChange={(event) => {
                              setGroomResourceDrafts((items) => items.map((item) =>
                                item.id === resource.id ? { ...item, link: event.target.value } : item
                              ));
                              setGroomResourceSaveError('');
                            }}
                            placeholder="https://..."
                            className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 dark:border-stone-700 dark:bg-stone-950"
                          />
                        </div>
                      )}
                      <div>
                        <label htmlFor={`groom-resource-kind-${resource.id}`} className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                          קטגוריה
                        </label>
                        <select
                          id={`groom-resource-kind-${resource.id}`}
                          value={resource.kind}
                          onChange={(event) => {
                            const kind = event.target.value as GroomResource['kind'];
                            setGroomResourceDrafts((items) => items.map((item) =>
                              item.id === resource.id ? { ...item, kind } : item
                            ));
                          }}
                          className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs focus:outline-hidden dark:border-stone-700 dark:bg-stone-950"
                        >
                          <option value="link">קישורים ישירים</option>
                          <option value="download">קבצים לתצוגה באתר</option>
                          <option value="text">דף טקסט</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setGroomResourceDrafts((items) => items.filter((item) => item.id !== resource.id));
                          setGroomResourceSaveError('');
                        }}
                        aria-label={`הסרת פריט ${index + 1}`}
                        title="הסרת פריט"
                        className="self-end rounded-xl border border-red-200 bg-white p-3 text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-stone-950 dark:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setGroomResourceDrafts((items) => [
                      ...items,
                      { id: `groom-resource-${Date.now()}-${items.length}`, label: '', link: '', kind: 'link', content: '' },
                    ])}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-300 px-4 py-2.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/50"
                  >
                    <Plus className="h-4 w-4" />
                    הוספת פריט
                  </button>
                </div>

                {groomResourceSaveError && (
                  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    {groomResourceSaveError}
                  </p>
                )}
                {groomResourceSaveSuccess && (
                  <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                    פריטי אזור החתנים נשמרו בהצלחה.
                  </p>
                )}

                <div className="mt-5 border-t border-stone-100 pt-4 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={handleSaveGroomResources}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-700 to-amber-900 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition-all hover:from-amber-800 hover:to-stone-900 sm:text-sm"
                  >
                    <Save className="h-4 w-4 text-amber-200" />
                    שמירת אזור חתנים
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeAdminTab === 'email_test' && !isWeddingOnlyAdmin && (
            <div className="max-w-3xl space-y-6">
              <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
                <div className="border-b border-stone-100 pb-4 dark:border-stone-800">
                  <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                    <Mail className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    כתובת תשובות למיילים
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    בחרו לאיזו כתובת יועברו מענה של נמען שעונה ישירות למיילי עדכונים או לפניות.
                  </p>
                </div>
                <label
                  htmlFor="feedback-reply-email"
                  className="mt-4 block text-sm font-bold text-stone-800 dark:text-stone-200"
                >
                  כתובת לקבלת תשובות
                </label>
                <select
                  id="feedback-reply-email"
                  value={feedbackReplyEmail}
                  onChange={(event) => setFeedbackReplyEmail(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                >
                  <option value="">לפי המנהל ששולח (ברירת מחדל)</option>
                  {[...new Map(
                    [...adminUsers, ...(currentAdmin ? [currentAdmin] : [])]
                      .filter((admin) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email || ''))
                      .map((admin) => [admin.email.trim().toLowerCase(), admin])
                  ).values()].map((admin) => (
                    <option key={admin.email} value={admin.email.trim().toLowerCase()}>
                      {admin.fullName ? `${admin.fullName} — ${admin.email}` : admin.email}
                    </option>
                  ))}
                </select>
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
                <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                  <ImageIcon className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                  תמונות הכרטיסיות המצורפות
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                  האתר יוצר את אותו PNG שמתקבל בהורדת כרטיסייה ושומר אותו ב-Google Drive של חשבון הסקריפט.
                  חתונות חדשות וערוכות מסתנכרנות אוטומטית; לחצו פעם אחת כדי ליצור תמונות לחתונות הפעילות שכבר קיימות.
                </p>
                {weddingCardImageSyncStatus && (
                  <p
                    role={weddingCardImageSyncStatus.type === 'error' ? 'alert' : 'status'}
                    className={`mt-4 rounded-xl border p-3 text-sm ${
                      weddingCardImageSyncStatus.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                    }`}
                  >
                    {weddingCardImageSyncStatus.text}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void syncAllWeddingCardImages()}
                  disabled={isSyncingWeddingCardImages || weddings.length === 0}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                >
                  {isSyncingWeddingCardImages
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <RefreshCw className="h-4 w-4" />}
                  {isSyncingWeddingCardImages ? 'מסנכרן תמונות...' : 'סנכרון תמונות לכל החתונות הפעילות'}
                </button>
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
                <div className="mb-4 border-b border-stone-100 pb-4 dark:border-stone-800">
                  <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                    <Mail className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    בדיקת מייל חודשי
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    המערכת תצלם את לוח השנה כפי שהוא מוצג באתר, תשמור את התמונה לחודש הנוכחי ותשלח אותה
                    למנהל המחובר בלבד. יש לבצע את הבדיקה פעם אחת בכל חודש לפני הדיוור האוטומטי. הבדיקה
                    אינה נשלחת לנרשמים ואינה מסמנת שהמייל החודשי כבר נשלח.
                  </p>
                </div>
                {monthlyEmailTestStatus && (
                  <p
                    role={monthlyEmailTestStatus.type === 'error' ? 'alert' : 'status'}
                    className={`mb-4 rounded-xl border p-3 text-sm ${
                      monthlyEmailTestStatus.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                    }`}
                  >
                    {monthlyEmailTestStatus.text}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void sendTestMonthlyCalendarEmail()}
                  disabled={!currentAdmin.email || isSendingMonthlyEmailTest}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-700 to-amber-900 px-5 py-3 text-sm font-bold text-white shadow-sm transition-all hover:from-amber-800 hover:to-stone-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSendingMonthlyEmailTest
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <Mail className="h-4 w-4" />}
                  {isSendingMonthlyEmailTest ? 'שולח מייל בדיקה...' : 'שליחת דוגמת מייל חודשי אליי'}
                </button>
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
                <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h4 className="font-bold text-stone-900 dark:text-stone-100">
                      הרשמה לקבלת כרטיסיות במייל
                    </h4>
                    <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                      כשההרשמה מושבתת, הכפתור באתר יציג חלונית ״ממשק בבנייה״ במקום טופס ההרשמה.
                    </p>
                  </div>
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
                    <input
                      type="checkbox"
                      checked={emailSignupDisabled}
                      onChange={(event) => setEmailSignupDisabled(event.target.checked)}
                      className="h-4 w-4 accent-amber-800"
                    />
                    השבתת ההרשמה
                  </label>
                </div>

                <div className="mb-6 border-b border-stone-100 pb-4 dark:border-stone-800">
                  <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                    <Mail className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    שליחת דוגמת מייל חתונה
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    תישלח הודעת ניסיון לכתובת המנהל המחובר בלבד, עם תבנית המייל ותמונת ה-PNG המקורית של הכרטיסייה.
                    השליחה אינה מגיעה לנרשמים ואינה משנה את יומן הדיוור האוטומטי.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="test-wedding-email-wedding"
                      className="mb-2 block text-sm font-semibold text-stone-800 dark:text-stone-200"
                    >
                      חתונה לצורך הדוגמה
                    </label>
                    <select
                      id="test-wedding-email-wedding"
                      value={selectedTestWeddingId}
                      onChange={(event) => {
                        setSelectedTestWeddingId(event.target.value);
                        setTestEmailStatus(null);
                      }}
                      disabled={weddings.length === 0 || isSendingTestEmail}
                      className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    >
                      <option value="">בחרו חתונה...</option>
                      {[...weddings]
                        .sort((first, second) => first.dateGregorian.localeCompare(second.dateGregorian))
                        .map((wedding) => (
                          <option key={wedding.id} value={wedding.id}>
                            {wedding.groomName} עב״ג {wedding.brideName} — {wedding.dateHebrew || wedding.dateGregorian}
                          </option>
                        ))}
                    </select>
                    {weddings.length === 0 && (
                      <p className="mt-2 text-xs text-stone-500">אין כרגע חתונות פעילות לבחירה.</p>
                    )}
                  </div>

                  {testEmailStatus && (
                    <p
                      role={testEmailStatus.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-xl border p-3 text-sm ${
                        testEmailStatus.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                      }`}
                    >
                      {testEmailStatus.text}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => void sendTestWeddingEmail()}
                    disabled={!selectedTestWeddingId || !currentAdmin.email || isSendingTestEmail}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-700 to-amber-900 px-5 py-3 text-sm font-bold text-white shadow-sm transition-all hover:from-amber-800 hover:to-stone-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSendingTestEmail ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mail className="h-4 w-4" />
                    )}
                    {isSendingTestEmail ? 'שולח מייל בדיקה...' : 'שליחת דוגמה למייל שלי'}
                  </button>
                </div>
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
                <div className="flex flex-col gap-3 border-b border-stone-100 pb-4 dark:border-stone-800 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                      <Users className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                      נרשמים לקבלת מיילים
                    </h3>
                    <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                      רשימה פרטית למנהלים מורשים. אסימוני הסרה אינם מוצגים.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={downloadEmailSubscribers}
                      disabled={!emailSubscribers || !emailSubscribers.some((subscriber) => subscriber.email.trim())}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-bold text-stone-800 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-900"
                    >
                      <Download className="h-4 w-4" />
                      הורדת כתובות
                    </button>
                    <button
                      type="button"
                      onClick={() => void loadEmailSubscribers()}
                      disabled={isLoadingEmailSubscribers}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                    >
                      {isLoadingEmailSubscribers
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <RefreshCw className="h-4 w-4" />}
                      {isLoadingEmailSubscribers ? 'טוען רשימה...' : 'טעינה / רענון'}
                    </button>
                  </div>
                </div>

                {emailSubscribersError && (
                  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    {emailSubscribersError}
                  </p>
                )}

                {emailSubscribers && (
                  emailSubscribers.length ? (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[640px] border-collapse text-right text-sm">
                        <thead>
                          <tr className="border-b border-stone-200 text-stone-500 dark:border-stone-800 dark:text-stone-400">
                            <th className="p-3 font-semibold">שם</th>
                            <th className="p-3 font-semibold">דוא״ל</th>
                            <th className="p-3 font-semibold">קבוצות</th>
                            <th className="p-3 font-semibold">מועד שליחה</th>
                            <th className="p-3 font-semibold">מצב</th>
                            <th className="p-3 font-semibold">נרשם בתאריך</th>
                          </tr>
                        </thead>
                        <tbody>
                          {emailSubscribers.map((subscriber) => (
                            <tr key={subscriber.email} className="border-b border-stone-100 dark:border-stone-800/70">
                              <td className="p-3 text-stone-800 dark:text-stone-200">{subscriber.name || 'לא נמסר'}</td>
                              <td className="p-3 text-stone-700 dark:text-stone-300" dir="ltr">{subscriber.email}</td>
                              <td className="p-3 text-stone-700 dark:text-stone-300">
                                {subscriber.groupIds.map((groupId) =>
                                  weddingGroups.find((group) => group.id === groupId)?.name || groupId
                                ).join(', ') || 'לא ידוע'}
                              </td>
                              <td className="p-3 text-stone-700 dark:text-stone-300">
                                {subscriber.deliveryDay === 'two_days_before'
                                  ? 'יומיים לפני'
                                  : subscriber.deliveryDay === 'day_before'
                                    ? 'יום לפני'
                                    : 'ביום החתונה'} בשעה {subscriber.deliveryHour}:00
                              </td>
                              <td className="p-3 text-stone-700 dark:text-stone-300">{subscriber.status}</td>
                              <td className="p-3 text-stone-600 dark:text-stone-400">
                                {subscriber.registeredAt && Number.isFinite(Date.parse(subscriber.registeredAt))
                                  ? new Date(subscriber.registeredAt).toLocaleDateString('he-IL')
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="mt-4 rounded-xl bg-stone-50 p-4 text-sm text-stone-600 dark:bg-stone-900 dark:text-stone-400">
                      עדיין אין נרשמים לעדכוני מייל.
                    </p>
                  )
                )}
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#141210] sm:p-8">
                <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                  <Mail className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                  דיוור ידני לכל הנרשמים
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                  אפשר לשלוח לכל הרשומים או לבחור קבוצה/ות. כל נמען יקבל הודעה נפרדת עם קישור להסרה.
                  יש לטעון את הרשימה למעלה לפני השליחה.
                </p>
                <div className="mt-5 space-y-4">
                  <fieldset className="space-y-2">
                    <legend className="mb-2 text-sm font-semibold text-stone-800 dark:text-stone-200">
                      למי לשלוח?
                    </legend>
                    <label className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm text-stone-700 dark:border-stone-700 dark:text-stone-300">
                      <input
                        type="radio"
                        name="manual-email-audience"
                        checked={manualEmailAudience === 'all'}
                        onChange={() => {
                          setManualEmailAudience('all');
                          setManualEmailStatus(null);
                        }}
                        disabled={isSendingManualEmail || !!manualEmailRequestId}
                        className="accent-amber-700"
                      />
                      כל הנרשמים הפעילים, ללא סינון קבוצות
                    </label>
                    <label className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm text-stone-700 dark:border-stone-700 dark:text-stone-300">
                      <input
                        type="radio"
                        name="manual-email-audience"
                        checked={manualEmailAudience === 'groups'}
                        onChange={() => {
                          setManualEmailAudience('groups');
                          setManualEmailStatus(null);
                        }}
                        disabled={isSendingManualEmail || !!manualEmailRequestId}
                        className="accent-amber-700"
                      />
                      רק נרשמים שבחרו בקבוצה/ות מסוימת/ות
                    </label>
                    {manualEmailAudience === 'groups' && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {weddingGroups.map((group) => (
                          <label key={group.id} className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm text-stone-700 dark:border-stone-700 dark:text-stone-300">
                            <input
                              type="checkbox"
                              checked={manualEmailGroupIds.includes(group.id)}
                              onChange={(event) => {
                                setManualEmailGroupIds((selected) => event.target.checked
                                  ? [...selected, group.id]
                                  : selected.filter((id) => id !== group.id));
                                setManualEmailStatus(null);
                              }}
                              disabled={isSendingManualEmail || !!manualEmailRequestId}
                              className="accent-amber-700"
                            />
                            {group.name}
                          </label>
                        ))}
                        {!weddingGroups.length && (
                          <p className="text-sm text-stone-500">עדיין לא הוגדרו קבוצות.</p>
                        )}
                      </div>
                    )}
                  </fieldset>
                  <div>
                    <label htmlFor="manual-subscriber-email-subject" className="mb-2 block text-sm font-semibold text-stone-800 dark:text-stone-200">
                      נושא המייל
                    </label>
                    <input
                      id="manual-subscriber-email-subject"
                      type="text"
                      maxLength={200}
                      value={manualEmailSubject}
                      onChange={(event) => {
                        setManualEmailSubject(event.target.value);
                        setManualEmailStatus(null);
                      }}
                      disabled={isSendingManualEmail || !!manualEmailRequestId}
                      className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-subscriber-email-body" className="mb-2 block text-sm font-semibold text-stone-800 dark:text-stone-200">
                      תוכן המייל
                    </label>
                    <textarea
                      id="manual-subscriber-email-body"
                      rows={7}
                      maxLength={10000}
                      value={manualEmailBody}
                      onChange={(event) => {
                        setManualEmailBody(event.target.value);
                        setManualEmailStatus(null);
                      }}
                      disabled={isSendingManualEmail || !!manualEmailRequestId}
                      className="w-full resize-y rounded-xl border border-stone-300 bg-white p-3 text-sm leading-relaxed text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    />
                    <p className="mt-1 text-left text-xs text-stone-500" dir="ltr">
                      {manualEmailBody.length}/10000
                    </p>
                  </div>
                  {manualEmailStatus && (
                    <p
                      role={manualEmailStatus.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-xl border p-3 text-sm ${
                        manualEmailStatus.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                      }`}
                    >
                      {manualEmailStatus.text}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void sendManualEmail()}
                    disabled={isSendingManualEmail || !emailSubscribers || !currentAdmin.email}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-700 to-amber-900 px-5 py-3 text-sm font-bold text-white shadow-sm transition-all hover:from-amber-800 hover:to-stone-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSendingManualEmail
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <Mail className="h-4 w-4" />}
                    {isSendingManualEmail
                      ? 'שולח לנרשמים...'
                      : manualEmailRequestId
                        ? 'המשך ניסיון השליחה'
                        : manualEmailAudience === 'all'
                          ? 'שליחה לכל הנרשמים הפעילים'
                          : 'שליחה לקבוצות שנבחרו'}
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* TAB 1: WEDDINGS MANAGEMENT */}
          {activeAdminTab === 'weddings' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-stone-200">
                <div>
                  <h3 className="text-lg font-bold font-serif text-stone-900">
                    רשימת החתונות במערכת
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    באפשרותכם לערוך כל חתונה, לצפות בפרטים, להוריד לאקסל או למחוק חתונות שהתבטלו
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => exportWeddingsToExcel(weddings, weddingLabels)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span>הורדת אקסל</span>
                  </button>

                  <button
                    onClick={() => setShowAddWeddingInWeddingsTab(!showAddWeddingInWeddingsTab)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 transition-all cursor-pointer shadow-xs"
                  >
                    <PlusCircle className="w-4 h-4 text-amber-200" />
                    <span>{showAddWeddingInWeddingsTab ? 'חזרה לרשימת החתונות' : 'הוספת חתונה חדשה'}</span>
                  </button>
                </div>
              </div>

              {showAddWeddingInWeddingsTab ? (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                    <div className="flex items-center gap-2">
                      <PlusCircle className="w-5 h-5 text-amber-700" />
                      <h3 className="text-lg font-bold font-serif text-stone-900">
                        הוספת חתונה חדשה למערכת
                      </h3>
                    </div>
                    <button
                      onClick={() => setShowAddWeddingInWeddingsTab(false)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 border border-stone-200 cursor-pointer"
                    >
                      חזרה לרשימת החתונות
                    </button>
                  </div>
                  <AddWeddingForm onSuccess={() => setShowAddWeddingInWeddingsTab(false)} />
                </div>
              ) : (

          <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-stone-50 text-stone-600 text-xs uppercase font-bold border-b border-stone-200">
                  <tr>
                    <th className="py-3 px-4">החתן והקבוצות</th>
                    <th className="py-3 px-4">הכלה והמשפחה</th>
                    <th className="py-3 px-4">תאריך</th>
                    <th className="py-3 px-4">אולם ועיר</th>
                    <th className="py-3 px-4">טלפון</th>
                    <th className="py-3 px-4 text-center">פעולות וניהול</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {weddings.map((w) => (
                    <tr key={w.id} className="hover:bg-amber-50/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900 leading-tight">{w.groomName}</div>
                        <div className="text-[11px] font-semibold text-amber-800">ני״ו</div>
                        <WeddingGroupBadges
                          groupIds={w.groupIds}
                          groupNames={w.groupNames}
                          groups={weddingGroups}
                          className="mt-1 justify-start"
                        />
                        <div className="text-[10px] text-stone-500 font-serif">{w.groomYeshiva || DEFAULT_GROOM_YESHIVA}</div>
                        <div className="text-[11px] text-stone-500 font-serif">{w.groomTitle || 'החתן המופלג'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-stone-900 leading-tight">{w.brideName}</div>
                        <div className="text-[11px] font-semibold text-amber-800">תחי׳</div>
                        {w.brideSeminar && <div className="text-[11px] text-amber-900 font-serif font-medium mt-0.5">{w.brideSeminar}</div>}
                        <div className="text-[11px] text-stone-500">{w.brideCity}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-stone-800 font-serif">{w.dateHebrew}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-stone-900">{w.hallName}</div>
                        <div className="text-[11px] text-stone-500">{w.city}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-stone-800 font-semibold" dir="ltr">
                          {w.groomPhone || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-2">
                          {/* Edit Wedding Button (Requirement) */}
                          <button
                            onClick={() => setEditingWedding(w)}
                            title="עריכת כל פרטי החתונה"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-900 bg-amber-100/80 hover:bg-amber-200 border border-amber-300 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-800" />
                            <span>עריכת חתונה</span>
                          </button>

                          {/* Delete Wedding Button (Requirement) */}
                          <button
                            onClick={() => {
                              setConfirmDeleteId(w.id);
                              setConfirmDeleteType('wedding');
                            }}
                            title="מחיקת חתונה שהתבטלה"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
                            <span>מחיקה</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    )}

      {/* TAB 1b: ARCHIVE WEDDINGS (ארכיון חתונות למחיקה ושינויים) */}
      {activeAdminTab === 'archive' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-stone-200">
            <div>
              <div className="flex items-center gap-2">
                <Archive className="w-5 h-5 text-amber-700" />
                <h3 className="text-lg font-bold font-serif text-stone-900">
                  ארכיון חתונות ושמחות שעברו
                </h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-700">
                  {pastWeddings.length} שמחות בארכיון
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1">
                ניהול ארכיון החתונות שהתקיימו בעבר – אפשרות מלאה לעריכת פרטים, שינויים ומחיקה ממאגר הארכיון
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => exportWeddingsToExcel(pastWeddings, weddingLabels)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>הורדת ארכיון לאקסל</span>
              </button>
            </div>
          </div>

          {/* Search Bar for Archive */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-3" />
              <input
                type="text"
                value={archiveSearchQuery}
                onChange={(e) => setArchiveSearchQuery(e.target.value)}
                placeholder="חיפוש בארכיון לפי שם חתן, שם כלה, ישיבה, עיר, אולם או תאריך..."
                className="w-full pr-10 pl-4 py-2 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
              />
              {archiveSearchQuery && (
                <button
                  onClick={() => setArchiveSearchQuery('')}
                  className="absolute left-3 top-2.5 text-xs text-stone-400 hover:text-stone-700"
                >
                  נקה
                </button>
              )}
            </div>
          </div>

          {/* Archive Table */}
          <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold">
                  <tr>
                    <th className="py-3.5 px-4 font-serif">החתן והכלה</th>
                    <th className="py-3.5 px-4 font-serif">הורים ועיר</th>
                    <th className="py-3.5 px-4 font-serif">מועד השמחה</th>
                    <th className="py-3.5 px-4 font-serif">אולם</th>
                    <th className="py-3.5 px-4 font-serif">טלפון</th>
                    <th className="py-3.5 px-4 font-serif text-center">פעולות ניהול ושינויים</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredPastWeddings.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-stone-500">
                        {archiveSearchQuery
                          ? 'לא נמצאו שמחות בארכיון התואמות את החיפוש.'
                          : 'אין חתונות עבר בארכיון.'}
                      </td>
                    </tr>
                  ) : (
                    filteredPastWeddings.map((w) => (
                      <tr key={w.id} className="hover:bg-amber-50/30 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-900 font-serif text-sm">
                            {w.groomName}
                            <span className="text-xs font-normal text-amber-800 mr-1.5">ני״ו</span>
                          </div>
                          <div className="text-xs text-stone-500 font-serif">
                            עב״ג {w.brideName} <span className="text-[11px] text-amber-800">תחי׳</span>
                          </div>
                          <div className="text-[11px] text-stone-400 mt-0.5">
                            <WeddingGroupBadges
                              groupIds={w.groupIds}
                              groupNames={w.groupNames}
                              groups={weddingGroups}
                              className="justify-start"
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-stone-700 text-xs">
                            {w.groomParents && <div>הורי החתן: {w.groomParents}</div>}
                            {w.groomCity && <div>עיר: {w.groomCity}</div>}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-stone-800 font-serif">{w.dateHebrew}</div>
                          <div className="text-[11px] text-stone-500">{w.dateGregorian} • {w.dayOfWeekHebrew}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-stone-900">{w.hallName}</div>
                          <div className="text-[11px] text-stone-500">{w.city}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-stone-800 font-semibold" dir="ltr">
                            {w.groomPhone || '—'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            {/* Download placard card */}
                            <button
                              onClick={() => downloadWeddingCardPlacard(w, undefined, weddingLabels, weddingGroups)}
                              title="הורדת כרטיסיה ללוח"
                              className="p-1.5 rounded-lg text-amber-800 hover:text-amber-950 hover:bg-amber-100 transition-colors cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                            </button>

                            {/* Edit Wedding in Archive (שינויים) */}
                            <button
                              onClick={() => setEditingWedding(w)}
                              title="עריכת כל פרטי החתונה בארכיון"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-900 bg-amber-100/80 hover:bg-amber-200 border border-amber-300 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-amber-800" />
                              <span>שינויים</span>
                            </button>

                            {/* Delete Wedding from Archive (מחיקה) */}
                            <button
                              onClick={() => {
                                setConfirmDeleteId(w.id);
                                setConfirmDeleteType('wedding');
                              }}
                              title="מחיקת חתונה מהארכיון"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-600" />
                              <span>מחיקה</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1c: BLOCKED DATES (תאריכים ללא חתונות - מוצג רק בלוח השנה ולא בדף הבית) */}
      {activeAdminTab === 'blocked_dates' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm">
            <div className="mb-6 pb-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarOff className="w-5 h-5 text-amber-700" />
                  <h3 className="text-xl font-bold font-serif text-stone-900">
                    ניהול תאריכים ללא חתונות (כללי הישיבה)
                  </h3>
                </div>
                <p className="text-xs text-stone-500 mt-1 max-w-2xl">
                  באפשרותכם להגדיר תאריכים שבהם אין לקיים חתונות. ההודעה שתזינו תוצג <strong>אך ורק במשבצת התאריך בלוח השנה</strong> (ולא בדף הבית).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('calendar')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>צפייה בתצוגת לוח שנה</span>
                </button>
                <button
                  onClick={async () => {
                    try {
                      await clearBlockedDates();
                      setBlockedFormMsg({ type: 'success', text: 'כל התאריכים ברשימה נמחקו.' });
                    } catch (error) {
                      console.error('Failed to reset blocked dates:', error);
                      setBlockedFormMsg({ type: 'error', text: 'איפוס הרשימה נכשל. נסו שוב.' });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-900 hover:bg-amber-50 border border-amber-300 transition-colors cursor-pointer"
                  title="מחיקת כל התאריכים מהרשימה"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>מחיקת כל התאריכים</span>
                </button>
              </div>
            </div>

            {blockedFormMsg && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium mb-4 flex items-center gap-2 ${
                  blockedFormMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {blockedFormMsg.type === 'success' ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{blockedFormMsg.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Form Column */}
              <div className="lg:col-span-5 bg-stone-50/70 p-5 sm:p-6 rounded-2xl border border-stone-200 space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200/80 pb-3">
                  <h4 className="font-bold text-stone-900 font-serif text-sm flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-amber-700" />
                    <span>{editingBlockedId ? 'עריכת תאריך חסום' : 'הוספת תאריכים חסומים ללוח'}</span>
                  </h4>
                  {editingBlockedId && (
                    <button
                      onClick={() => {
                        setEditingBlockedId(null);
                        setBlockedDateMode('single');
                        setNewBlockedDateIso('');
                        setNewBlockedTitle('');
                        setNewBlockedNote('');
                        setNewBlockedDisplayMode('alert');
                        setBlockedFormMsg(null);
                      }}
                      className="text-xs text-stone-500 hover:text-stone-900 flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>ביטול עריכה</span>
                    </button>
                  )}
                </div>

                {/* Mode Selector (When not editing a single item) */}
                {!editingBlockedId && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-stone-700">
                      אופן בחירת התאריכים להחלת הפעולה
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-200/70 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setBlockedDateMode('single')}
                        className={`py-2 px-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          blockedDateMode === 'single'
                            ? 'bg-white text-stone-900 shadow-xs'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>תאריך בודד</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlockedDateMode('weekdays')}
                        className={`py-2 px-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          blockedDateMode === 'weekdays'
                            ? 'bg-amber-800 text-white shadow-xs'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        <Repeat className="w-3.5 h-3.5" />
                        <span>לפי ימים בשבוע</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlockedDateMode('multiple')}
                        className={`py-2 px-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          blockedDateMode === 'multiple'
                            ? 'bg-amber-800 text-white shadow-xs'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>תאריכים מרובים</span>
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSaveBlockedDate} className="space-y-4 text-xs sm:text-sm">
                  {/* Mode 1: Single Date Picker */}
                  {(blockedDateMode === 'single' || editingBlockedId) && (
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        בחירת תאריך לועזי <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required={blockedDateMode === 'single' || Boolean(editingBlockedId)}
                        value={newBlockedDateIso}
                        onChange={(e) => setNewBlockedDateIso(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                      />
                      {newBlockedDateIso && (
                        <div className="mt-1.5 p-2 rounded-lg bg-amber-100/70 border border-amber-200 text-amber-950 text-xs flex items-center justify-between">
                          <span>
                            תאריך עברי: <strong>{approximateHebrewDate(newBlockedDateIso)}</strong>
                          </span>
                          <span>{getHebrewDayOfWeek(newBlockedDateIso)}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode 2: By Weekdays */}
                  {blockedDateMode === 'weekdays' && !editingBlockedId && (
                    <div className="space-y-3 p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-2xl">
                      <div>
                        <div className="text-xs font-bold text-amber-950 mb-0.5">
                          בחירת ימים קבועים בשבוע
                        </div>
                        <p className="text-[11px] text-stone-600 mb-2 leading-relaxed">
                          סמנו את הימים הרצויים (למשל: כל ימי שישי) וטווח תאריכים — הפעולה תחול על כולם בבת אחת.
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                          {WEEKDAY_OPTIONS.map((w) => {
                            const isSelected = selectedWeekdays.includes(w.dayIndex);
                            return (
                              <button
                                key={w.dayIndex}
                                type="button"
                                onClick={() => toggleWeekday(w.dayIndex)}
                                className={`py-2 px-1 rounded-xl text-xs font-bold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                                  isSelected
                                    ? 'bg-amber-800 text-white border-amber-900 shadow-2xs'
                                    : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                                }`}
                              >
                                <span className="text-sm font-serif">{w.short}</span>
                                <span className="text-[10px] opacity-90">{w.label.replace('יום ', '')}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Presets */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2">
                          <span className="text-[10px] text-stone-500">בחירה מהירה:</span>
                          <button
                            type="button"
                            onClick={() => setSelectedWeekdays([5])}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-200/80 hover:bg-amber-100 hover:text-amber-900 text-stone-700 cursor-pointer"
                          >
                            כל ימי שישי
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedWeekdays([5, 0])}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-200/80 hover:bg-amber-100 hover:text-amber-900 text-stone-700 cursor-pointer"
                          >
                            שישי וראשון
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedWeekdays([0, 1, 2, 3, 4])}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-200/80 hover:bg-amber-100 hover:text-amber-900 text-stone-700 cursor-pointer"
                          >
                            ראשון עד חמישי
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedWeekdays([0, 1, 2, 3, 4, 5])}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-200/80 hover:bg-amber-100 hover:text-amber-900 text-stone-700 cursor-pointer"
                          >
                            כל השבוע
                          </button>
                        </div>
                      </div>

                      {/* Date Range */}
                      <div className="space-y-1.5 pt-2 border-t border-amber-200/70">
                        <label className="block text-xs font-semibold text-stone-700">
                          טווח תאריכים להחלת הימים הנבחרים
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-stone-500 block mb-0.5">מתאריך</span>
                            <input
                              type="date"
                              required={blockedDateMode === 'weekdays'}
                              value={weekdaysStartDate}
                              onChange={(e) => setWeekdaysStartDate(e.target.value)}
                              className="w-full p-2 rounded-xl border border-stone-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-stone-500 block mb-0.5">עד תאריך</span>
                            <input
                              type="date"
                              required={blockedDateMode === 'weekdays'}
                              value={weekdaysEndDate}
                              onChange={(e) => setWeekdaysEndDate(e.target.value)}
                              className="w-full p-2 rounded-xl border border-stone-300 text-xs bg-white"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1">
                          <span className="text-[10px] text-stone-500">טווח מהיר:</span>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(weekdaysStartDate || new Date());
                              d.setMonth(d.getMonth() + 3);
                              setWeekdaysEndDate(d.toISOString().split('T')[0]);
                            }}
                            className="text-[10px] px-2 py-0.5 rounded bg-stone-200/70 hover:bg-stone-200 text-stone-700 cursor-pointer"
                          >
                            +3 חודשים
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(weekdaysStartDate || new Date());
                              d.setMonth(d.getMonth() + 6);
                              setWeekdaysEndDate(d.toISOString().split('T')[0]);
                            }}
                            className="text-[10px] px-2 py-0.5 rounded bg-stone-200/70 hover:bg-stone-200 text-stone-700 cursor-pointer"
                          >
                            +6 חודשים
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(weekdaysStartDate || new Date());
                              d.setFullYear(d.getFullYear() + 1);
                              setWeekdaysEndDate(d.toISOString().split('T')[0]);
                            }}
                            className="text-[10px] px-2 py-0.5 rounded bg-stone-200/70 hover:bg-stone-200 text-stone-700 cursor-pointer"
                          >
                            +שנה שלמה
                          </button>
                        </div>
                      </div>

                      {/* Live Matched Count & Preview */}
                      <div className="p-2.5 rounded-xl bg-white border border-amber-300 text-stone-800 text-xs space-y-1.5 shadow-2xs">
                        <div className="flex items-center justify-between font-bold text-amber-950">
                          <span className="flex items-center gap-1.5">
                            <CalendarDays className="w-4 h-4 text-amber-800" />
                            <span>נמצאו {matchedWeekdayDates.length} תאריכים מתאימים בטווח</span>
                          </span>
                        </div>
                        {matchedWeekdayDates.length > 0 && (
                          <div className="max-h-24 overflow-y-auto space-y-1 pt-1 border-t border-stone-100 text-[11px]">
                            {matchedWeekdayDates.map((dIso) => (
                              <div
                                key={dIso}
                                className="flex items-center justify-between px-2 py-0.5 rounded bg-amber-50/70"
                              >
                                <span>
                                  <strong>{approximateHebrewDate(dIso)}</strong> • {getHebrewDayOfWeek(dIso)}
                                </span>
                                <span className="font-mono text-stone-500 text-[10px]">{dIso}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Mode 3: Multiple Custom Dates */}
                  {blockedDateMode === 'multiple' && !editingBlockedId && (
                    <div className="space-y-3 p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-2xl">
                      <div>
                        <div className="text-xs font-bold text-amber-950 mb-0.5">
                          הוספת תאריכים מרובים לרשימה
                        </div>
                        <p className="text-[11px] text-stone-600 mb-2 leading-relaxed">
                          הוסיפו תאריכים בודדים או טווח תאריכים רצוף (כמו ימי בין המצרים) שיחולו בבת אחת.
                        </p>
                      </div>

                      {/* Sub-A: Pick single date into list */}
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-stone-700">
                          הוספת תאריך בודד לרשימה
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            value={pickerMultiDateInput}
                            onChange={(e) => setPickerMultiDateInput(e.target.value)}
                            className="flex-1 p-2 rounded-xl border border-stone-300 text-xs bg-white"
                          />
                          <button
                            type="button"
                            onClick={handleAddSingleDateToMulti}
                            disabled={!pickerMultiDateInput}
                            className="px-3 py-2 rounded-xl bg-stone-800 text-white text-xs font-bold hover:bg-stone-900 disabled:opacity-40 cursor-pointer flex items-center gap-1 shrink-0 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>הוסף לרשימה</span>
                          </button>
                        </div>
                      </div>

                      {/* Sub-B: Add consecutive range into list */}
                      <div className="p-2.5 rounded-xl bg-white border border-stone-200 space-y-2">
                        <span className="text-[11px] font-semibold text-stone-700 block">
                          הוספת טווח תאריכים רצוף (למשל: ימי בין המצרים וכדו׳)
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-stone-500 block mb-0.5">מתאריך</span>
                            <input
                              type="date"
                              value={rangeStartDate}
                              onChange={(e) => setRangeStartDate(e.target.value)}
                              className="w-full p-1.5 rounded-lg border border-stone-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-stone-500 block mb-0.5">עד תאריך</span>
                            <input
                              type="date"
                              value={rangeEndDate}
                              onChange={(e) => setRangeEndDate(e.target.value)}
                              className="w-full p-1.5 rounded-lg border border-stone-300 text-xs bg-white"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddRangeToMulti}
                          disabled={!rangeStartDate || !rangeEndDate}
                          className="w-full py-1.5 rounded-lg bg-amber-800 text-white text-xs font-semibold hover:bg-amber-900 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>הוסף את כל התאריכים בטווח זה לרשימה</span>
                        </button>
                      </div>

                      {/* Selected Dates Display */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-stone-800">
                            תאריכים שנבחרו להחלה ({customMultiDates.length})
                          </span>
                          {customMultiDates.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setCustomMultiDates([])}
                              className="text-[11px] text-red-600 hover:underline cursor-pointer"
                            >
                              נקה רשימה
                            </button>
                          )}
                        </div>
                        {customMultiDates.length === 0 ? (
                          <div className="p-3 rounded-xl bg-white border border-dashed border-stone-300 text-stone-400 text-xs text-center">
                            לא נוספו תאריכים עדיין. השתמשו בבורר שלמעלה כדי להוסיף.
                          </div>
                        ) : (
                          <div className="max-h-36 overflow-y-auto p-2 bg-white rounded-xl border border-stone-200 flex flex-wrap gap-1.5">
                            {customMultiDates.map((dIso) => (
                              <span
                                key={dIso}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-medium"
                              >
                                <span>
                                  {approximateHebrewDate(dIso)} • {getHebrewDayOfWeek(dIso)}
                                </span>
                                <span className="text-[10px] text-stone-500 font-mono">({dIso})</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDateFromMulti(dIso)}
                                  className="p-0.5 hover:bg-amber-200 rounded text-stone-500 hover:text-red-700 cursor-pointer"
                                  title="הסר תאריך זה"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-stone-700">
                      אופן הצגת התוכן בתאריך
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewBlockedDisplayMode('alert')}
                        aria-pressed={newBlockedDisplayMode === 'alert'}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          newBlockedDisplayMode === 'alert'
                            ? 'border-amber-700 bg-amber-100 text-amber-950'
                            : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        ⚠️ התראה
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewBlockedDisplayMode('message')}
                        aria-pressed={newBlockedDisplayMode === 'message'}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          newBlockedDisplayMode === 'message'
                            ? 'border-sky-700 bg-sky-100 text-sky-950'
                            : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        הודעה ללא סימון התראה
                      </button>
                    </div>
                  </div>

                  {/* Common Fields */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      כותרת / כלל הישיבה לתאריכים אלו <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={newBlockedTitle}
                      onChange={(e) => setNewBlockedTitle(e.target.value)}
                      placeholder="למשל: תאריך ללא שמחות"
                      className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 leading-snug"
                    />
                    <span className="text-[10px] text-stone-500 block mt-0.5">
                      טקסט זה יופיע באופן בולט במשבצת התאריך בלוח השנה.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      הערה / פירוט נוסף (אופציונלי)
                    </label>
                    <input
                      type="text"
                      value={newBlockedNote}
                      onChange={(e) => setNewBlockedNote(e.target.value)}
                      placeholder="למשל: ימי בין המצרים / אירועי הישיבה וכדו'"
                      className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                    />
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-3 rounded-xl font-bold text-xs sm:text-sm text-white bg-amber-800 hover:bg-amber-900 shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {editingBlockedId
                          ? 'עדכן תאריך חסום'
                          : blockedDateMode === 'single'
                          ? 'שמור תאריך חסום'
                          : blockedDateMode === 'weekdays'
                          ? `החל פעולה בבת אחת על כל ${matchedWeekdayDates.length} התאריכים`
                          : `החל פעולה בבת אחת על כל ${customMultiDates.length} התאריכים`}
                      </span>
                    </button>
                  </div>
                </form>
              </div>

              {/* List Column */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
                  <div className="flex items-center gap-3">
                    <h4 className="font-bold text-stone-900 font-serif text-sm">
                      תאריכים מוגדרים במערכת ({blockedDates.length})
                    </h4>
                    {filteredBlockedDates.length > 0 && (
                      <label className="inline-flex items-center gap-1.5 text-xs text-stone-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={
                            selectedBlockedIds.length === filteredBlockedDates.length &&
                            filteredBlockedDates.length > 0
                          }
                          onChange={toggleSelectAllBlocked}
                          className="rounded text-amber-800 focus:ring-amber-800 cursor-pointer w-4 h-4"
                        />
                        <span>בחר הכל ({filteredBlockedDates.length})</span>
                      </label>
                    )}
                  </div>
                  <div className="relative w-full sm:w-60">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 top-2.5" />
                    <input
                      type="text"
                      value={blockedSearchQuery}
                      onChange={(e) => setBlockedSearchQuery(e.target.value)}
                      placeholder="חיפוש תאריך..."
                      className="w-full pr-8 pl-3 py-1.5 rounded-lg border border-stone-300 text-xs focus:outline-hidden focus:ring-1 focus:ring-amber-800"
                    />
                  </div>
                </div>

                {/* Bulk Action Bar */}
                {selectedBlockedIds.length > 0 && (
                  <div className="p-3 bg-amber-100/90 border border-amber-300 rounded-xl flex items-center justify-between gap-3 text-xs shadow-xs">
                    <div className="font-bold text-amber-950 flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-amber-800" />
                      <span>
                        נבחרו {selectedBlockedIds.length} תאריכים מתוך {blockedDates.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId('batch');
                          setConfirmDeleteType('blocked_dates_batch');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>מחק {selectedBlockedIds.length} תאריכים בבת אחת</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedBlockedIds([])}
                        className="px-2.5 py-1.5 rounded-lg bg-white/90 hover:bg-white text-stone-700 font-medium border border-stone-300 cursor-pointer"
                      >
                        ביטול בחירה
                      </button>
                    </div>
                  </div>
                )}

                {filteredBlockedDates.length === 0 ? (
                  <div className="text-center py-10 bg-stone-50 rounded-2xl border border-stone-200 text-stone-500 text-xs">
                    {blockedSearchQuery ? 'לא נמצאו תאריכים התואמים את החיפוש.' : 'אין תאריכים חסומים מוגדרים כעת.'}
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-0.5">
                    {filteredBlockedDates.map((b) => (
                      <div
                        key={b.id}
                        className={`p-4 rounded-xl border transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs ${
                          selectedBlockedIds.includes(b.id)
                            ? 'border-amber-400 bg-amber-100/60'
                            : 'border-amber-200/90 bg-amber-50/40 hover:bg-amber-50/80'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={selectedBlockedIds.includes(b.id)}
                            onChange={() => toggleSelectBlockedId(b.id)}
                            className="mt-1 rounded text-amber-800 focus:ring-amber-800 cursor-pointer w-4 h-4 shrink-0"
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold font-serif px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 border border-amber-300">
                                {b.dayOfWeekHebrew || 'תאריך'} • {b.dateHebrew}
                              </span>
                              <span className="text-xs text-stone-500 font-mono">
                                ({b.dateGregorian})
                              </span>
                            </div>
                            <div className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                              {b.displayMode === 'message' ? (
                                <span className="text-sky-700">💬</span>
                              ) : (
                                <span className="text-amber-700">⚠️</span>
                              )}
                              <span>{b.title}</span>
                            </div>
                            <div className="text-[10px] text-stone-500">
                              {b.displayMode === 'message' ? 'הודעה ללא סימון התראה' : 'התראה'}
                            </div>
                            {b.note &&
                              !b.note.includes('הנחיית') &&
                              !b.note.includes('הנהלת הישיבה') && (
                                <div className="text-xs text-stone-600">
                                  {b.note}
                                </div>
                              )}
                            <div className="text-[10px] text-amber-800 font-semibold pt-0.5">
                              * מוצג אך ורק בלוח השנה
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <button
                            onClick={() => handleEditBlockedDate(b)}
                            className="p-1.5 rounded-lg text-amber-900 hover:bg-amber-200/80 border border-amber-300 transition-colors cursor-pointer text-xs flex items-center gap-1 font-semibold"
                            title="עריכת פרטי התאריך"
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-800" />
                            <span>עריכה</span>
                          </button>
                          <button
                            onClick={() => {
                              setConfirmDeleteId(b.id);
                              setConfirmDeleteType('blocked_date');
                            }}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer text-xs flex items-center gap-1 font-semibold"
                            title="מחיקת תאריך חסום זה"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>מחיקה</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}


      {/* TAB 3: GENERAL EVENTS */}
      {activeAdminTab === 'events' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Create Event Form */}
          <div className="lg:col-span-1 bg-white p-6 rounded-3xl border border-stone-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-lg font-bold font-serif text-stone-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-700" />
                <span>הוספת אירוע ישיבתי</span>
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                שמחת בית השואבה, מסיבת חנוכה, פורים, סיום מסכת ועוד
              </p>
            </div>

            {eventCreatedMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-xl flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>האירוע נוסף בהצלחה ללוח האירועים!</span>
              </div>
            )}

            <form onSubmit={handleCreateEvent} className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  סוג האירוע
                </label>
                <select
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                >
                  <option value="שמחות בבית רבותינו שליט״א">שמחות בבית רבותינו שליט״א</option>
                  <option value="שמחת בית השואבה">שמחת בית השואבה</option>
                  <option value="מסיבת חנוכה">מסיבת חנוכה</option>
                  <option value="משתה פורים">משתה פורים</option>
                  <option value="מעמד סיום מסכת">מעמד סיום מסכת</option>
                  <option value="שבת התאחדות">שבת התאחדות</option>
                  <option value="כנס בוגרים">כנס בוגרים</option>
                  <option value="אחר">אירוע אחר</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  כותרת האירוע <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="למשל: שמחת בית השואבה המרכזית בראשות רבותינו ראשי הישיבה"
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    תאריך לועזי <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDateGregorian}
                    onChange={(e) => setEventDateGregorian(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 bg-white"
                  />
                  <span className="text-[10px] text-amber-800 mt-1 block font-medium">
                    {approximateHebrewDate(eventDateGregorian)}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    שעה <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  מיקום האירוע
                </label>
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  placeholder="היכל הישיבה / אולם"
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  כתובת מדויקת (אופציונלי)
                </label>
                <input
                  type="text"
                  value={eventAddress}
                  onChange={(e) => setEventAddress(e.target.value)}
                  placeholder="נתיב הגליל 12, כרמיאל"
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  בעלי המנגנים / תזמורת
                </label>
                <input
                  type="text"
                  value={eventMusicians}
                  onChange={(e) => setEventMusicians(e.target.value)}
                  placeholder="הזמר זאנוויל ויינברגר & תזמורת..."
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  פרטים נוספים / לו״ז
                </label>
                <textarea
                  rows={2}
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  placeholder="פרטי הסעות, שתייה חמה וכיבוד וכו'"
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4 text-amber-200" />
                <span>הוסף אירוע ללוח</span>
              </button>
            </form>
          </div>

          {/* Events List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-stone-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold font-serif text-lg text-stone-900">
                    רשימת האירועים הישיבתיים
                  </h3>
                  <p className="text-xs text-stone-500">
                    אירועים אלו מוצגים בדף הבית של האתר
                  </p>
                </div>
              </div>

              {events.length === 0 ? (
                <div className="p-8 text-center text-stone-500 text-xs">
                  אין אירועים כרגע בלוח.
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {events.map((evt) => (
                    <div key={evt.id} className="p-5 hover:bg-stone-50 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                            {evt.category}
                          </span>
                          <span className="text-xs text-stone-500 font-serif">
                            {evt.dayOfWeekHebrew}, {evt.dateHebrew}
                          </span>
                        </div>
                        <h4 className="font-bold text-stone-900 font-serif text-base">
                          {evt.title}
                        </h4>
                        <div className="text-xs text-stone-600 flex flex-wrap items-center gap-3">
                          <span>שעה: <strong>{evt.time}</strong></span>
                          <span>•</span>
                          <span>מיקום: <strong>{evt.location}</strong></span>
                          {evt.musicians && (
                            <>
                              <span>•</span>
                              <span className="text-amber-800">🎵 {evt.musicians}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setConfirmDeleteId(evt.id);
                          setConfirmDeleteType('event');
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer flex items-center gap-1 self-end sm:self-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>מחק אירוע</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FEEDBACK MESSAGES */}
      {activeAdminTab === 'messages' && (
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-6">
          <div className="border-b border-stone-100 pb-4 flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold font-serif text-stone-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-amber-700" />
                <span>פניות ותגובות שנשלחו למנהלים</span>
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                הודעות שנשלחו על ידי גולשי האתר, בחורים, הורים וגבאים
              </p>
            </div>
          </div>

          {feedbackMessages.length === 0 ? (
            <div className="text-center py-12 text-stone-500 text-sm">
              אין פניות חדשות בתיבת ההודעות.
            </div>
          ) : (
            <div className="space-y-4">
              {feedbackMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    msg.isRead
                      ? 'bg-stone-50/60 border-stone-200 text-stone-600'
                      : 'bg-amber-50/40 border-amber-300 shadow-xs'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-stone-200/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-amber-200/80 text-amber-900 flex items-center justify-center font-bold text-xs">
                        {msg.senderName.charAt(0) || '?'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-stone-900 text-sm">
                            {msg.senderName || 'שם לא צוין'}
                          </h4>
                          <span className="text-xs px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">
                            {msg.subject || 'ללא נושא'}
                          </span>
                          {!msg.isRead && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-600 text-white font-bold">
                              חדש
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-500 mt-0.5">
                          {msg.createdAt && Number.isFinite(new Date(msg.createdAt).getTime())
                            ? new Date(msg.createdAt).toLocaleString('he-IL')
                            : 'מועד לא ידוע'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        onClick={() =>
                          msg.isRead ? markFeedbackUnread(msg.id) : markFeedbackRead(msg.id)
                        }
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 transition-colors cursor-pointer"
                      >
                        {msg.isRead ? 'סמן כלא נקרא' : 'סמן כנקרא'}
                      </button>
                      <button
                        onClick={() => {
                          setConfirmDeleteId(msg.id);
                          setConfirmDeleteType('message');
                        }}
                        className="p-1.5 rounded-xl text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        title="מחק הודעה"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-3.5 space-y-2.5">
                    <p className="text-sm text-stone-800 leading-relaxed whitespace-pre-line">
                      {msg.content}
                    </p>

                    {(msg.senderPhone || msg.senderEmail) && (
                      <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-stone-600">
                        {msg.senderPhone && (
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className="font-bold text-stone-900" dir="ltr">{msg.senderPhone}</span>
                          </div>
                        )}
                        {msg.senderEmail && (
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className="text-stone-900" dir="ltr">{msg.senderEmail}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {msg.replyText && (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                        <div className="text-xs font-bold text-emerald-800">
                          Gmail אישר קבלת תשובה לשליחה (לא אישור מסירה)
                          {msg.replySentAt && ` · ${new Date(msg.replySentAt).toLocaleString('he-IL')}`}
                        </div>
                        <p className="mt-1 whitespace-pre-line text-sm text-emerald-950">
                          {msg.replyText}
                        </p>
                      </div>
                    )}

                    <div className="mt-4 border-t border-stone-200 pt-4">
                      <label
                        htmlFor={`feedback-reply-${msg.id}`}
                        className="mb-2 block text-xs font-bold text-stone-700"
                      >
                        תשובה בדוא״ל
                        {msg.senderEmail ? (
                          <span className="ms-1 font-normal text-stone-500" dir="ltr">
                            ({msg.senderEmail})
                          </span>
                        ) : (
                          <span className="ms-1 font-normal text-red-600">
                            (אין כתובת דוא״ל בפנייה)
                          </span>
                        )}
                      </label>
                      <textarea
                        id={`feedback-reply-${msg.id}`}
                        value={feedbackReplyDrafts[msg.id] ?? msg.replyDraftText ?? ''}
                        onChange={(event) => {
                          setFeedbackReplyDrafts((previous) => ({
                            ...previous,
                            [msg.id]: event.target.value,
                          }));
                          setFeedbackReplyRequestIds((previous) => ({
                            ...previous,
                            [msg.id]: crypto.randomUUID(),
                          }));
                        }}
                        maxLength={20000}
                        disabled={!msg.senderEmail || sendingFeedbackReplyId !== null}
                        rows={3}
                        placeholder="כתבו כאן את התשובה לפונה..."
                        className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-stone-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 disabled:bg-stone-100"
                      />
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        {feedbackReplyStates[msg.id] && (
                          <p
                            role="status"
                            className={`text-xs ${
                              feedbackReplyStates[msg.id].type === 'success'
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }`}
                          >
                            {feedbackReplyStates[msg.id].text}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => void sendFeedbackReply(msg)}
                          disabled={
                            !msg.senderEmail ||
                            sendingFeedbackReplyId !== null ||
                            !(feedbackReplyDrafts[msg.id] ?? msg.replyDraftText ?? '').trim()
                          }
                          className="self-start rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
                        >
                          {sendingFeedbackReplyId === msg.id ? 'שולח...' : 'שליחת תשובה'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ADMIN USERS (ניהול מנהלי מערכת מורשי Google) */}
      {currentAdmin.isOwner && activeAdminTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Add User Form */}
          <div className="lg:col-span-1 bg-white p-6 rounded-3xl border border-stone-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-lg font-bold font-serif text-stone-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-700" />
                <span>הוספת משתמש ניהול</span>
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                הענקת הרשאות בהתאם לתפקיד שנבחר
              </p>
            </div>

            {userFormMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  userFormMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {userFormMsg.type === 'success' ? (
                  <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                )}
                <span>{userFormMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleAddUser} className="space-y-3 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  שם מלא של המנהל
                </label>
                <input
                  type="text"
                  required
                  value={newUserFullName}
                  onChange={(e) => setNewUserFullName(e.target.value)}
                  placeholder="לדוגמה: משה כהן"
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  כתובת אימייל (חשבון Google)
                </label>
                <input
                  type="email"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="user@gmail.com"
                  dir="ltr"
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 text-left font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  תפקיד / הגדרה
                </label>
                <select
                  value={newUserRole}
                  onChange={(e) =>
                    setNewUserRole(
                      e.target.value === 'אחראי עדכונים' ? 'אחראי עדכונים' : 'מנהל תוכן'
                    )
                  }
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                >
                  <option value="מנהל תוכן">מנהל תוכן</option>
                  <option value="אחראי עדכונים">אחראי עדכונים — ניהול ועריכת חתונות בלבד</option>
                </select>
                <p className="mt-1 text-[11px] text-stone-500">
                  {newUserRole === 'אחראי עדכונים'
                    ? 'גישה לניהול ועריכת חתונות בלבד, ללא שאר לשוניות הניהול.'
                    : 'תפקיד מנהל התוכן נשאר ללא שינוי.'}
                </p>
              </div>

              <button
                type="submit"
                disabled={isAddingAdmin}
                className="w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {isAddingAdmin
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <PlusCircle className="w-4 h-4 text-amber-200" />}
                <span>{isAddingAdmin ? 'מוסיף מנהל ושולח הזמנה…' : 'הוסף מנהל מורשה (אימות Google)'}</span>
              </button>
            </form>
          </div>

          {/* Users Table */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-stone-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold font-serif text-lg text-stone-900">
                    משתמשי ניהול מורשים
                  </h3>
                  <p className="text-xs text-stone-500">
                    מנהלים אלו מורשים להתחבר באמצעות חשבון ה-Google שלהם
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs sm:text-sm">
                  <thead className="bg-stone-50 text-stone-600 text-xs uppercase font-bold border-b border-stone-200">
                    <tr>
                      <th className="py-3 px-4">שם מלא</th>
                      <th className="py-3 px-4">אימייל Google</th>
                      <th className="py-3 px-4">תפקיד</th>
                      <th className="py-3 px-4">סטטוס</th>
                      <th className="py-3 px-4 text-center">פעולות</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {adminUsers.map((u) => {
                      const isOwnerUser = u.isOwner || isOwnerEmail(u.email);
                      return (
                        <tr key={u.id} className="hover:bg-amber-50/30">
                          <td className="py-3.5 px-4 font-bold text-stone-900">
                            <div className="flex items-center gap-2">
                              {isOwnerUser ? (
                                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                              ) : (
                                <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center font-bold text-xs shrink-0">
                                  {u.fullName.slice(0, 1)}
                                </div>
                              )}
                              <span>{u.fullName}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-stone-700 text-xs" dir="ltr">
                            {u.email || u.username}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-amber-100 text-amber-900">
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {isOwnerUser ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded-full">
                                <Crown className="w-3 h-3 text-amber-700" />
                                <span>בעלים ראשי</span>
                              </span>
                            ) : (
                              <span className="text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                מורשה Google
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex items-center gap-2 justify-center">
                              {!isOwnerUser ? (
                                <button
                                  onClick={() => {
                                    setConfirmDeleteId(u.id);
                                    setConfirmDeleteType('user');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer"
                                  title="מחיקת הרשאת מנהל זה"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>הסר הרשאה</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-stone-400 font-medium">לא ניתן למחיקה</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: SITE LOGO */}
      {activeAdminTab === 'logo' && (
        <div className="space-y-6 max-w-3xl">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
            <div>
              <h3 className="text-xl font-bold font-serif text-stone-900 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-amber-700" />
                <span>העלאת תמונה כלוגו האתר</span>
              </h3>
              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                באפשרותכם להעלות תמונה או סמל של הישיבה אשר יוצגו בראש האתר במקום סמל הכתר.
              </p>
            </div>

            {logoSuccessMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>הלוגו עודכן ונשמר בהצלחה!</span>
              </div>
            )}

            {/* Current / Preview Logo */}
            <div className="p-6 bg-stone-50 rounded-2xl border border-stone-200 flex flex-col sm:flex-row items-center gap-6">
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-amber-900 to-stone-900 p-1 flex items-center justify-center shadow-md overflow-hidden shrink-0">
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="לוגו האתר"
                    className="w-full h-full object-contain rounded-xl bg-white/90"
                  />
                ) : (
                  <div className="w-full h-full rounded-xl bg-stone-900 flex items-center justify-center text-amber-400">
                    <Crown className="w-10 h-10" />
                  </div>
                )}
              </div>

              <div className="space-y-1.5 text-center sm:text-right">
                <h4 className="font-bold text-sm text-stone-900">
                  {logoPreview ? 'לוגו מותאם אישית נבחר' : 'כרגע מוצג סמל ברירת המחדל (כתר)'}
                </h4>
                <p className="text-xs text-stone-500">
                  מומלץ להעלות קובץ PNG שקוף או JPG איכותי בריבוע. הלוגו יישמר ויופיע בסרגל העליון ובכל דפי האתר.
                </p>
              </div>
            </div>

            {/* Upload Controls */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-2">
                  בחירת קובץ תמונה מהמחשב או הנייד
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileChange}
                  className="block w-full text-xs text-stone-500 file:mr-0 file:ml-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-amber-100 file:text-amber-900 hover:file:bg-amber-200 cursor-pointer"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSaveLogo}
                  disabled={!logoPreview}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 disabled:opacity-50 transition-all cursor-pointer shadow-xs"
                >
                  <Upload className="w-4 h-4 text-amber-200" />
                  <span>שמירת לוגו האתר</span>
                </button>

                {customLogo && (
                  <button
                    type="button"
                    onClick={handleResetLogo}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs text-stone-700 hover:bg-stone-100 border border-stone-300 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
                    <span>איפוס לכתר ברירת מחדל</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: HOME PAGE NOTICE CONTENT */}
      {activeAdminTab === 'notice' && (
        <div className="space-y-6 max-w-3xl">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <h3 className="text-xl font-bold font-serif text-stone-900 flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-amber-700" />
                  <span>ניהול הודעת הכניסה לאתר</span>
                </h3>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  הודעה זו תופיע כחלונית קופצת בעת הכניסה לאתר, וניתן לסגור אותה כדי להמשיך לגלוש
                </p>
              </div>

              {/* Status Badge & Toggle Button */}
              <div className="flex items-center gap-3 flex-wrap">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  showConstructionNotice
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-stone-100 text-stone-600 border border-stone-300'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${showConstructionNotice ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
                  {showConstructionNotice ? 'מוצגת בעת הכניסה לאתר' : 'מוסתרת בעת הכניסה לאתר'}
                </span>

                <button
                  type="button"
                  onClick={() => setShowConstructionNotice(!showConstructionNotice)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs ${
                    showConstructionNotice
                      ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  }`}
                >
                  {showConstructionNotice ? (
                    <>
                      <EyeOff className="w-4 h-4 text-red-700" />
                      <span>הסתרת ההודעה הקופצת</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4 text-white" />
                      <span>הצגת ההודעה בעת הכניסה לאתר</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {noticeSaveSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>תוכן ההודעה נשמר בהצלחה ועודכן בחלונית הכניסה!</span>
              </div>
            )}
            {noticeSaveError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">
                {noticeSaveError}
              </p>
            )}

            {/* Edit Textarea */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  עריכת תוכן ההודעה (באפשרותך לכתוב מספר שורות):
                </label>
                <textarea
                  rows={4}
                  value={noticeDraftText}
                  onChange={(e) => setNoticeDraftText(e.target.value)}
                  placeholder="הזן את נוסח ההודעה..."
                  className="w-full p-3.5 rounded-2xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 leading-relaxed font-serif"
                />
                <span className="text-[11px] text-stone-500 block mt-1">
                  הודעה זו מוצגת כחלונית קופצת בכניסה לאתר בכל טעינה, כל עוד האפשרות מופעלת.
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-stone-800">קישורים שיופיעו בתחתית ההודעה</h4>
                  <button
                    type="button"
                    onClick={() => {
                      setNoticeActionDrafts((actions) => [
                        ...actions,
                        { id: `notice-action-${Date.now()}-${actions.length}`, link: '', label: '' },
                      ]);
                      setNoticeSaveError('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    הוספת קישור
                  </button>
                </div>
                {noticeActionDrafts.map((action, index) => (
                  <div key={action.id} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] items-end gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
                    <div>
                      <label htmlFor={`notice-action-link-${action.id}`} className="mb-1.5 block text-xs font-semibold text-stone-700">
                        קישור {index + 1}
                      </label>
                      <input
                        id={`notice-action-link-${action.id}`}
                        type="text"
                        dir="ltr"
                        value={action.link}
                        onChange={(e) => {
                          setNoticeActionDrafts((actions) => actions.map((item) =>
                            item.id === action.id ? { ...item, link: e.target.value } : item
                          ));
                          setNoticeSaveError('');
                        }}
                        placeholder="https://... או /?tab=calendar"
                        className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                      />
                    </div>
                    <div>
                      <label htmlFor={`notice-action-label-${action.id}`} className="mb-1.5 block text-xs font-semibold text-stone-700">
                        הכיתוב על הקישור
                      </label>
                      <input
                        id={`notice-action-label-${action.id}`}
                        type="text"
                        value={action.label}
                        onChange={(e) => {
                          setNoticeActionDrafts((actions) => actions.map((item) =>
                            item.id === action.id ? { ...item, label: e.target.value } : item
                          ));
                          setNoticeSaveError('');
                        }}
                        placeholder="למשל: מעבר ללוח השנה"
                        className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNoticeActionDrafts((actions) => actions.filter((item) => item.id !== action.id));
                        setNoticeSaveError('');
                      }}
                      aria-label={`הסרת קישור ${index + 1}`}
                      title="הסרת קישור"
                      className="rounded-xl border border-red-200 bg-white p-3 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <p className="text-[11px] text-stone-500">
                  אפשר להוסיף כמה קישורים. הדבק קישור פנימי מהלשונית „קישורים ישירים”.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSaveNoticeText}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 transition-all cursor-pointer shadow-xs"
                >
                  <Save className="w-4 h-4 text-amber-200" />
                  <span>שמירת תוכן ההודעה</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetNoticeText}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs text-stone-700 hover:bg-stone-100 border border-stone-300 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
                  <span>איפוס לנוסח ברירת המחדל</span>
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="pt-4 border-t border-stone-100">
              <div className="text-xs font-bold text-stone-500 mb-2 font-serif">
                תצוגה מקדימה של החלונית שתוצג בעת הכניסה:
              </div>
              <div className="p-4 sm:p-5 rounded-2xl border-2 border-amber-500 bg-[#f5f0e6] text-amber-950 shadow-sm relative overflow-hidden">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-200/90 text-amber-900 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                    <Megaphone className="w-5 h-5 text-amber-800" />
                  </div>
                  <div className="flex-1 space-y-2 text-right">
                    <div className="text-xs sm:text-sm font-bold text-amber-950 font-serif leading-relaxed whitespace-pre-line">
                      {noticeDraftText || 'לא הוגדר תוכן להודעה'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {noticeActionDrafts.map((action) => {
                        const href = normalizeInternalDirectLink(action.link);
                        if (!href || !action.label.trim()) return null;
                        return (
                          <span key={action.id} className="inline-flex rounded-lg bg-amber-800 px-3 py-1.5 text-[11px] font-semibold text-white">
                            {action.label.trim()}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: DEFAULT HALLS MANAGEMENT (ניהול אולמות ברירת מחדל) */}
      {activeAdminTab === 'halls' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-5">
              <div>
                <h3 className="text-xl font-bold font-serif text-stone-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-amber-700" />
                  <span>ניהול אולמות שמחות ברירת מחדל</span>
                </h3>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  אולמות אלו מוצגים בבחירה מהירה בטופס הוספת חתונה ובעריכת חתונות. ניתן להוסיף אולמות נוספים, לערוך כתובות או להסיר.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (confirm('האם לאפס את רשימת האולמות לרשימת המקור של ברירת המחדל?')) {
                    resetHallsToDefault();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:bg-stone-100 border border-stone-300 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
                <span>איפוס לרשימת המקור</span>
              </button>
            </div>

            {hallFormMsg && (
              <div
                className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  hallFormMsg.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border border-red-200 text-red-700'
                }`}
              >
                {hallFormMsg.type === 'success' ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                )}
                <span>{hallFormMsg.text}</span>
              </div>
            )}

            {/* Add New Hall Form */}
            <div className="bg-amber-50/40 rounded-2xl p-5 border border-amber-200/70 space-y-4">
              <div className="flex items-center gap-2 text-stone-900 font-bold font-serif text-sm">
                <PlusCircle className="w-4 h-4 text-amber-700" />
                <span>הוספת אולם חדש לברירת המחדל</span>
              </div>

              <form onSubmit={handleAddHall} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      שם האולם <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newHallName}
                      onChange={(e) => setNewHallName(e.target.value)}
                      placeholder="לדוגמה: היכלי מלכות"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      עיר <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newHallCity}
                      onChange={(e) => setNewHallCity(e.target.value)}
                      placeholder="לדוגמה: בני ברק"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      כתובת (רחוב ומספר)
                    </label>
                    <input
                      type="text"
                      value={newHallAddress}
                      onChange={(e) => setNewHallAddress(e.target.value)}
                      placeholder="לדוגמה: שלמה המלך 19"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-stone-600 mb-1 font-medium">
                      קישור Waze (אופציונלי - ייווצר אוטומטית אם יישאר ריק)
                    </label>
                    <input
                      type="url"
                      value={newHallWaze}
                      onChange={(e) => setNewHallWaze(e.target.value)}
                      placeholder="https://waze.com/ul?..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white dir-ltr font-mono text-[11px]"
                    />
                  </div>

                  <div>
                    <label className="block text-stone-600 mb-1 font-medium">
                      קישור גוגל מפות (אופציונלי - ייווצר אוטומטית אם יישאר ריק)
                    </label>
                    <input
                      type="url"
                      value={newHallMaps}
                      onChange={(e) => setNewHallMaps(e.target.value)}
                      placeholder="https://maps.google.com/?..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white dir-ltr font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 transition-all cursor-pointer shadow-xs"
                  >
                    <PlusCircle className="w-4 h-4 text-amber-200" />
                    <span>הוסף אולם לרשימת ברירת המחדל</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Existing Halls List & Search */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold font-serif text-stone-900">
                    אולמות ברירת מחדל קיימים ({halls.length})
                  </h4>
                </div>

                <div className="relative max-w-xs w-full">
                  <input
                    type="text"
                    value={hallSearchQuery}
                    onChange={(e) => setHallSearchQuery(e.target.value)}
                    placeholder="חיפוש אולם או עיר..."
                    className="w-full pr-8 pl-3 py-1.5 text-xs rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-hidden focus:border-amber-600"
                  />
                  <Search className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                </div>
              </div>

              {/* Grid of Halls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {halls
                  .filter((h) => {
                    if (!hallSearchQuery.trim()) return true;
                    const q = hallSearchQuery.trim().toLowerCase();
                    return h.name.toLowerCase().includes(q) || h.city.toLowerCase().includes(q) || h.address.toLowerCase().includes(q);
                  })
                  .map((h) => (
                    <div
                      key={h.id}
                      className="p-4 rounded-2xl bg-white border border-stone-200 hover:border-amber-400 hover:shadow-xs transition-all flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="font-bold font-serif text-stone-900 text-sm">
                            {h.name}
                          </h5>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 font-medium border border-amber-200/60 shrink-0">
                            {h.city}
                          </span>
                        </div>
                        <div className="text-xs text-stone-500 mt-1 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-stone-400 shrink-0" />
                          <span className="truncate">{h.address || 'לא צוינה כתובת'}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              openWazeDirections({ name: h.name, city: h.city, address: h.address })
                            }
                            className="text-[11px] text-blue-600 hover:underline flex items-center gap-0.5"
                          >
                            <span>Waze</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openGoogleTransitDirections([h.name, h.address, h.city].filter(Boolean).join(', '))
                            }
                            className="text-[11px] text-emerald-700 hover:underline flex items-center gap-0.5"
                          >
                            <span>מפה</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openMoovitTransitDirections({ name: h.name, city: h.city, address: h.address })
                            }
                            className="text-[11px] text-sky-700 hover:underline flex items-center gap-0.5"
                            title="פתח מסלול בתחבורה ציבורית ב-Moovit"
                          >
                            <span>Moovit</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingHall(h)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer"
                            title="ערוך אולם"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(h.id);
                              setConfirmDeleteType('hall');
                            }}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="מחק אולם"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT HALL MODAL */}
      {editingHall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-stone-200 shadow-2xl text-right space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold font-serif text-stone-900">
                    עריכת אולם ברירת מחדל
                  </h4>
                  <p className="text-xs text-stone-500">
                    {editingHall.name} ({editingHall.city})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingHall(null)}
                className="p-1.5 rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateHall(editingHall.id, {
                  name: editingHall.name,
                  city: editingHall.city,
                  address: editingHall.address,
                  wazeUrl: editingHall.wazeUrl,
                  mapsUrl: editingHall.mapsUrl,
                });
                setEditingHall(null);
              }}
              className="space-y-4 text-xs sm:text-sm"
            >
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  שם האולם <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingHall.name}
                  onChange={(e) => setEditingHall({ ...editingHall, name: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  עיר <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingHall.city}
                  onChange={(e) => setEditingHall({ ...editingHall, city: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  כתובת
                </label>
                <input
                  type="text"
                  value={editingHall.address}
                  onChange={(e) => setEditingHall({ ...editingHall, address: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  קישור Waze
                </label>
                <input
                  type="url"
                  value={editingHall.wazeUrl || ''}
                  onChange={(e) => setEditingHall({ ...editingHall, wazeUrl: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 dir-ltr font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  קישור גוגל מפות
                </label>
                <input
                  type="url"
                  value={editingHall.mapsUrl || ''}
                  onChange={(e) => setEditingHall({ ...editingHall, mapsUrl: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-800/40 dir-ltr font-mono text-xs"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setEditingHall(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 border border-stone-200 cursor-pointer"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-700 to-amber-900 hover:from-amber-800 hover:to-stone-900 transition-all cursor-pointer shadow-xs"
                >
                  <Save className="w-3.5 h-3.5 text-amber-200" />
                  <span>שמור שינויים</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

        </div>
      </div>

      {/* EDIT WEDDING MODAL */}
      {editingWedding && (
        <EditWeddingModal
          wedding={editingWedding}
          onClose={() => setEditingWedding(null)}
        />
      )}

      {holidayConflictDates && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="holiday-conflict-title"
          dir="rtl"
        >
          <div className="bg-white rounded-2xl p-6 max-w-md w-full border border-amber-200 shadow-2xl space-y-4">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto text-2xl">
                ✨
              </div>
              <h4 id="holiday-conflict-title" className="text-lg font-bold font-serif text-stone-900 mt-3">
                בחירת הודעה/התראה בתאריכי חג
              </h4>
              <p className="text-xs text-stone-600 mt-1">
                החג יישאר מסומן. בחרו בנפרד בכל תאריך אם להוסיף אליו גם {newBlockedDisplayMode === 'message' ? 'את ההודעה' : 'את ההתראה'}.
              </p>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {holidayConflictDates.map(({ dateIso, holidayName, includeNotice }) => (
                <div key={dateIso} className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <strong className="text-amber-900">{holidayName}</strong>
                    <span className="text-stone-600 whitespace-nowrap">
                      {approximateHebrewDate(dateIso)} • {dateIso}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={!includeNotice}
                      onClick={() => setHolidayNoticeChoice(dateIso, false)}
                      className={`px-3 py-2 rounded-lg border font-semibold transition-colors cursor-pointer ${
                        !includeNotice
                          ? 'bg-amber-800 text-white border-amber-900'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      רק החג
                    </button>
                    <button
                      type="button"
                      aria-pressed={includeNotice}
                      onClick={() => setHolidayNoticeChoice(dateIso, true)}
                      className={`px-3 py-2 rounded-lg border font-semibold transition-colors cursor-pointer ${
                        includeNotice
                          ? 'bg-amber-800 text-white border-amber-900'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      חג + {newBlockedDisplayMode === 'message' ? 'הודעה' : 'התראה'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleHolidayDisplayChoice(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 border border-stone-200 cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={() => handleHolidayDisplayChoice(holidayConflictDates)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-800 hover:bg-amber-900 transition-colors cursor-pointer"
              >
                אישור והמשך
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Delete */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-stone-200 shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold font-serif text-stone-900">
                אישור מחיקה
              </h4>
              <p className="text-xs text-stone-600 mt-1">
                {confirmDeleteType === 'wedding' && 'האם למחוק חתונה זו ואת תמונת הכרטיסייה מ-Google Drive? הכרטיסייה תועבר לאשפה.'}
                {confirmDeleteType === 'event' && 'האם למחוק אירוע ישיבתי זה?'}
                {confirmDeleteType === 'user' && 'האם למחוק משתמש ניהול זה?'}
                {confirmDeleteType === 'message' && 'האם למחוק פנייה זו מהתיבה?'}
                {confirmDeleteType === 'hall' && 'האם להסיר אולם זה מרשימת ברירת המחדל?'}
                {confirmDeleteType === 'blocked_date' && 'האם למחוק תאריך חסום זה מרשימת הכללים?'}
                {confirmDeleteType === 'blocked_dates_batch' && `האם למחוק בבת אחת ${selectedBlockedIds.length} תאריכים חסומים שנבחרו?`}
              </p>
            </div>
            {confirmDeleteType === 'wedding' && deleteWeddingError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {deleteWeddingError}
              </p>
            )}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setConfirmDeleteId(null);
                  setConfirmDeleteType(null);
                }}
                disabled={isDeletingWedding}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 border border-stone-200 cursor-pointer"
              >
                ביטול
              </button>
              <button
                onClick={executeDelete}
                disabled={isDeletingWedding}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer disabled:cursor-wait disabled:opacity-70"
              >
                {isDeletingWedding
                  ? 'מוחק את החתונה והכרטיסייה...'
                  : deleteWeddingError
                    ? 'נסה שוב להשלים מחיקה'
                    : 'כן, מחק עכשיו'}
              </button>
            </div>
          </div>
        </div>
      )}
      {monthlyCalendarCaptureDate && (
        <div
          aria-hidden="true"
          inert
          style={{
            position: 'fixed',
            left: '-10000px',
            top: 0,
            width: '1024px',
            zIndex: -1,
            pointerEvents: 'none',
          }}
        >
          <HebrewCalendarView initialDateIso={monthlyCalendarCaptureDate} />
        </div>
      )}
    </div>
  );
};
