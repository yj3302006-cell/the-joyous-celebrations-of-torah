import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  DEFAULT_GROOM_YESHIVA,
  DEFAULT_WEDDING_GROUP_STYLE,
  Wedding,
  WeddingGroup,
  WeddingLabel,
} from '../types/wedding';
import { GeneralEvent } from '../types/event';
import { FeedbackMessage } from '../types/feedback';
import { NewsPost } from '../types/news';
import {
  AdminUser,
  AssignableAdminRole,
  isOwnerEmail,
  normalizeLegacyAdminUser,
  OWNER_USERS,
  OWNER_EMAILS,
  PRIMARY_OWNER_EMAIL,
} from '../types/admin';
import { HallPreset, INITIAL_HALLS } from '../data/initialHalls';
import { BlockedDate } from '../types/blockedDate';
import { getIsraelIsoDate, sanitizeHebrewDateDisplay } from '../utils/hebrewDate';
import { updateDirectLinkParameters } from '../utils/directLinks';
import { deleteWeddingCardImage } from '../utils/weddingEmailNotifications';
import {
  db,
  auth,
  GOOGLE_REDIRECT_PENDING_KEY,
  signInWithGoogle,
  getRedirectResult,
  signOutUser,
  onAuthStateChanged,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  collection,
  doc,
  deleteField,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';

export type NavigationTab = 'home' | 'list' | 'calendar' | 'grooms' | 'news' | 'admin' | 'add';

export interface ConstructionNoticeAction {
  id: string;
  link: string;
  label: string;
}

export interface GroomResource {
  id: string;
  label: string;
  link: string;
  kind: 'download' | 'link' | 'text';
  content?: string;
}

function getInitialNavigationTab(): NavigationTab {
  const tab = new URLSearchParams(window.location.search).get('tab');
  return tab === 'list' || tab === 'calendar' || tab === 'grooms' || tab === 'news' || tab === 'admin' || tab === 'add'
    ? tab
    : 'home';
}

function getInitialLegalModalType(): 'privacy' | 'terms' | null {
  const modal = new URLSearchParams(window.location.search).get('modal');
  return modal === 'privacy' || modal === 'terms' ? modal : null;
}

interface WeddingsContextType {
  // Weddings
  weddings: Wedding[];
  weddingsLoadStatus: 'loading' | 'ready' | 'error';
  archivedWeddings: Wedding[];
  weddingGroups: WeddingGroup[];
  weddingLabels: WeddingLabel[];
  setWeddingGroups: (groups: WeddingGroup[]) => Promise<void>;
  setWeddingLabels: (labels: WeddingLabel[]) => Promise<void>;
  addWedding: (weddingData: Omit<Wedding, 'id' | 'createdAt'>) => Promise<Wedding>;
  updateWedding: (wedding: Wedding) => void;
  deleteWedding: (id: string) => Promise<void>;
  getClosestWedding: () => Wedding | null;
  getClosestWeddings: () => Wedding[];
  getUpcomingWeddings: () => Wedding[];
  getPastWeddings: () => Wedding[];

  // Blocked / Special Dates
  blockedDates: BlockedDate[];
  addBlockedDate: (data: Omit<BlockedDate, 'id' | 'createdAt'>) => Promise<BlockedDate>;
  addBlockedDatesBatch: (items: Array<Omit<BlockedDate, 'id' | 'createdAt'>>) => Promise<BlockedDate[]>;
  updateBlockedDate: (id: string, updated: Partial<BlockedDate>) => Promise<void>;
  deleteBlockedDate: (id: string) => void;
  deleteBlockedDatesBatch: (ids: string[]) => void;
  clearBlockedDates: () => Promise<void>;

  // Default Halls Preset
  halls: HallPreset[];
  addHall: (hallData: Omit<HallPreset, 'id'>) => HallPreset;
  updateHall: (id: string, updated: Partial<HallPreset>) => void;
  deleteHall: (id: string) => void;
  resetHallsToDefault: () => void;

  // General Events
  events: GeneralEvent[];
  addEvent: (eventData: Omit<GeneralEvent, 'id' | 'createdAt'>) => GeneralEvent;
  deleteEvent: (id: string) => void;
  getUpcomingEvents: () => GeneralEvent[];

  // What's new
  newsPosts: NewsPost[];
  newsPostsLoadError: string | null;
  addNewsPost: (post: Omit<NewsPost, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateNewsPost: (id: string, post: Omit<NewsPost, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteNewsPost: (id: string) => Promise<void>;

  // Feedback Messages
  feedbackMessages: FeedbackMessage[];
  addFeedbackMessage: (msg: Omit<FeedbackMessage, 'id' | 'createdAt' | 'isRead'>) => Promise<void>;
  saveFeedbackReplyDraft: (id: string, text: string, requestId: string) => Promise<void>;
  markFeedbackReplySent: (id: string, text: string, sentAt: string) => Promise<void>;
  markFeedbackRead: (id: string) => void;
  markFeedbackUnread: (id: string) => void;
  deleteFeedbackMessage: (id: string) => void;
  unreadFeedbackCount: number;

  // Custom Logo & Site Notices
  customLogo: string | null;
  setCustomLogo: (logoDataUrl: string | null) => void;
  showConstructionNotice: boolean;
  setShowConstructionNotice: (show: boolean) => void;
  generalConfigLoadStatus: 'loading' | 'ready' | 'error';
  emailSignupDisabled: boolean;
  setEmailSignupDisabled: (disabled: boolean) => void;
  feedbackReplyEmail: string;
  setFeedbackReplyEmail: (email: string) => void;
  constructionNoticeText: string;
  setConstructionNoticeText: (text: string) => void;
  constructionNoticeActions: ConstructionNoticeAction[];
  setConstructionNoticeActions: (actions: ConstructionNoticeAction[]) => void;
  groomResources: GroomResource[];
  setGroomResources: (resources: GroomResource[]) => void;

  // Admin Auth & Users (Google Auth Only)
  adminUsers: AdminUser[];
  currentAdmin: AdminUser | null;
  adminSignInError: string | null;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  addAdminUser: (userData: {
    email: string;
    fullName: string;
    role: AssignableAdminRole;
  }) => Promise<{ success: boolean; error?: string }>;
  deleteAdminUser: (id: string) => { success: boolean; error?: string };
  seedInitialDataToFirestore: () => Promise<void>;

  // UI State
  activeTab: NavigationTab;
  setActiveTab: (tab: NavigationTab) => void;
  downloadCardWedding: Wedding | null;
  setDownloadCardWedding: (wedding: Wedding | null) => void;
  selectedWedding: Wedding | null;
  setSelectedWedding: (wedding: Wedding | null) => void;
  isFeedbackModalOpen: boolean;
  setIsFeedbackModalOpen: (open: boolean) => void;
  isPhoneSignupOpen: boolean;
  setIsPhoneSignupOpen: (open: boolean) => void;
  legalModalType: 'privacy' | 'terms' | null;
  setLegalModalType: (type: 'privacy' | 'terms' | null) => void;

  // Dark Mode / Night theme
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

function normalizeFeedbackMessage(
  id: string,
  data: Record<string, unknown>
): FeedbackMessage {
  const rawCreatedAt = data.createdAt;
  let createdAt = '';

  if (typeof rawCreatedAt === 'string') {
    createdAt = rawCreatedAt;
  } else if (rawCreatedAt instanceof Date && Number.isFinite(rawCreatedAt.getTime())) {
    createdAt = rawCreatedAt.toISOString();
  } else if (rawCreatedAt && typeof rawCreatedAt === 'object') {
    const timestamp = rawCreatedAt as { toDate?: () => Date; seconds?: number };
    const date =
      typeof timestamp.toDate === 'function'
        ? timestamp.toDate()
        : typeof timestamp.seconds === 'number'
          ? new Date(timestamp.seconds * 1000)
          : null;
    if (date instanceof Date && Number.isFinite(date.getTime())) {
      createdAt = date.toISOString();
    }
  }

  const hasInvalidFields =
    typeof data.senderName !== 'string' ||
    typeof data.subject !== 'string' ||
    typeof data.content !== 'string' ||
    !createdAt ||
    typeof data.isRead !== 'boolean';

  if (hasInvalidFields) {
    console.warn(`Feedback record ${id} contains missing or invalid fields.`);
  }

  return {
    id,
    senderName: typeof data.senderName === 'string' ? data.senderName : '',
    senderPhone: typeof data.senderPhone === 'string' ? data.senderPhone : undefined,
    senderEmail: typeof data.senderEmail === 'string' ? data.senderEmail : undefined,
    subject: typeof data.subject === 'string' ? data.subject : '',
    content: typeof data.content === 'string' ? data.content : '',
    createdAt,
    isRead: typeof data.isRead === 'boolean' ? data.isRead : false,
    replyText: typeof data.replyText === 'string' ? data.replyText : undefined,
    replySentAt: typeof data.replySentAt === 'string' ? data.replySentAt : undefined,
    replyDraftText: typeof data.replyDraftText === 'string' ? data.replyDraftText : undefined,
    replyRequestId: typeof data.replyRequestId === 'string' ? data.replyRequestId : undefined,
  };
}

function getTodayIsoDate(): string {
  return getIsraelIsoDate();
}

const STORAGE_KEYS = {
  weddings: 'rina_shel_torah_weddings_v7',
  blockedDates: 'rina_shel_torah_blocked_dates_v1',
  halls: 'rina_shel_torah_default_halls_v1',
  events: 'rina_shel_torah_events_v1',
  feedback: 'rina_shel_torah_feedback_v1',
  logo: 'rina_shel_torah_custom_logo',
  constructionNoticeVisible: 'rina_shel_torah_construction_visible_v2',
  constructionNoticeText: 'rina_shel_torah_construction_text_v2',
  constructionNoticeActions: 'rina_shel_torah_construction_actions_v2',
  groomResources: 'rina_shel_torah_groom_resources_v1',
  constructionNoticeActionLink: 'rina_shel_torah_construction_action_link_v1',
  constructionNoticeActionLabel: 'rina_shel_torah_construction_action_label_v1',
  users: 'rina_shel_torah_admin_users_google_v2',
  currentAdmin: 'rina_shel_torah_current_admin_google_v2',
  theme: 'rina_shel_torah_theme',
};

const DEFAULT_CONSTRUCTION_NOTICE_TEXT = 'האתר בשלבי בניה. נשמח לשמוע כל הערה או הצעה לשיפור.';
const LEGACY_DEFAULT_CONSTRUCTION_NOTICE_PREFIX =
  'האתר בשלבי בניה נשמח לשמוע כל הערה או הצעה לשיפור\nניתן לשלוח הודעה דרך האתר או למייל ';

function normalizeConstructionNoticeText(text: string): string {
  const legacyEmail = text.startsWith(LEGACY_DEFAULT_CONSTRUCTION_NOTICE_PREFIX)
    ? text.slice(LEGACY_DEFAULT_CONSTRUCTION_NOTICE_PREFIX.length).trim()
    : '';
  const isLegacyDefault = Boolean(legacyEmail)
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(legacyEmail);
  return text === DEFAULT_CONSTRUCTION_NOTICE_TEXT || isLegacyDefault
    ? DEFAULT_CONSTRUCTION_NOTICE_TEXT
    : text;
}

function normalizeConstructionNoticeActions(value: unknown): ConstructionNoticeAction[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item, index) => {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.link !== 'string' ||
      typeof item.label !== 'string'
    ) {
      return [];
    }

    return [{
      id: typeof item.id === 'string' && item.id ? item.id : `notice-action-${index}`,
      link: item.link,
      label: item.label,
    }];
  });
}

function normalizeGroomResources(value: unknown): GroomResource[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') return [];
    const resource = item as Partial<GroomResource>;
    if (
      typeof resource.label !== 'string' ||
      typeof resource.link !== 'string' ||
      (resource.kind !== 'download' && resource.kind !== 'link' && resource.kind !== 'text')
    ) {
      return [];
    }

    return [{
      id: typeof resource.id === 'string' ? resource.id : `groom-resource-${index}`,
      label: resource.label,
      link: resource.link,
      kind: resource.kind,
      content: typeof resource.content === 'string' ? resource.content : '',
    }];
  });
}

function normalizeWeddingGroups(value: unknown): WeddingGroup[] {
  if (!Array.isArray(value)) return [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const group = item as Partial<WeddingGroup>;
    const id = typeof group.id === 'string' ? group.id.trim() : '';
    const name = typeof group.name === 'string' ? group.name.trim() : '';
    if (!id || !name || seenIds.has(id) || seenNames.has(name.toLocaleLowerCase())) return [];
    seenIds.add(id);
    seenNames.add(name.toLocaleLowerCase());
    const legacyNames = Array.isArray(group.legacyNames)
      ? [...new Set(group.legacyNames.filter((legacyName): legacyName is string =>
          typeof legacyName === 'string' && legacyName.trim().length > 0
        ).map((legacyName) => legacyName.trim()))]
      : [];
    const normalizeColor = (color: unknown, fallback: string) =>
      typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : fallback;
    return [{
      id,
      name,
      legacyNames,
      textColor: normalizeColor(group.textColor, DEFAULT_WEDDING_GROUP_STYLE.textColor),
      backgroundColor: normalizeColor(group.backgroundColor, DEFAULT_WEDDING_GROUP_STYLE.backgroundColor),
      borderColor: normalizeColor(group.borderColor, DEFAULT_WEDDING_GROUP_STYLE.borderColor),
      borderEnabled: typeof group.borderEnabled === 'boolean'
        ? group.borderEnabled
        : DEFAULT_WEDDING_GROUP_STYLE.borderEnabled,
      borderWidth: typeof group.borderWidth === 'number' && Number.isFinite(group.borderWidth)
        ? Math.min(6, Math.max(1, Math.round(group.borderWidth)))
        : DEFAULT_WEDDING_GROUP_STYLE.borderWidth,
    }];
  });
}

function normalizeWeddingLabels(value: unknown): WeddingLabel[] {
  if (!Array.isArray(value)) return [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const label = item as Partial<WeddingLabel>;
    const id = typeof label.id === 'string' ? label.id.trim() : '';
    const name = typeof label.name === 'string' ? label.name.trim() : '';
    if (!id || !name || seenIds.has(id) || seenNames.has(name.toLocaleLowerCase())) return [];
    seenIds.add(id);
    seenNames.add(name.toLocaleLowerCase());
    const normalizeColor = (color: unknown, fallback: string) =>
      typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : fallback;
    return [{
      id,
      name,
      textColor: normalizeColor(label.textColor, '#78350f'),
      backgroundColor: normalizeColor(label.backgroundColor, '#fef3c7'),
      borderColor: normalizeColor(label.borderColor, '#f59e0b'),
      borderEnabled: typeof label.borderEnabled === 'boolean' ? label.borderEnabled : false,
      borderWidth: typeof label.borderWidth === 'number' && Number.isFinite(label.borderWidth)
        ? Math.min(6, Math.max(1, Math.round(label.borderWidth)))
        : 1,
    }];
  });
}

function attachWeddingGroupNames(wedding: Wedding, groups: WeddingGroup[]): Wedding {
  const namesById = new Map(groups.map((group) => [group.id, group.name]));
  return {
    ...wedding,
    groupIds: Array.isArray(wedding.groupIds) ? wedding.groupIds : [],
    groupNames: (wedding.groupIds || [])
      .map((groupId) => namesById.get(groupId))
      .filter((name): name is string => Boolean(name)),
  };
}

const WeddingsContext = createContext<WeddingsContextType | undefined>(undefined);

export const WeddingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Weddings State
  const [weddings, setWeddings] = useState<Wedding[]>([]);
  const [hasLoadedUpcomingWeddings, setHasLoadedUpcomingWeddings] = useState(false);
  const [archivedWeddings, setArchivedWeddings] = useState<Wedding[]>([]);
  const [hasLoadedArchivedWeddings, setHasLoadedArchivedWeddings] = useState(false);
  const [weddingsLoadFailed, setWeddingsLoadFailed] = useState(false);
  const weddingsLoadStatus = weddingsLoadFailed
    ? 'error'
    : hasLoadedUpcomingWeddings && hasLoadedArchivedWeddings
      ? 'ready'
      : 'loading';
  const [weddingGroups, setWeddingGroupsState] = useState<WeddingGroup[]>([]);
  const [weddingLabels, setWeddingLabelsState] = useState<WeddingLabel[]>([]);
  const weddingGroupsRef = useRef<WeddingGroup[]>([]);

  // 1b. Blocked / Special Dates State
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.blockedDates);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((b: BlockedDate) => {
            if (b.note && (b.note.includes('הנחיית') || b.note.includes('הנהלת הישיבה'))) {
              const { note, ...rest } = b;
              return rest as BlockedDate;
            }
            return b;
          });
        }
      }
    } catch (e) {
      console.error('Failed to load blocked dates:', e);
    }
    return [];
  });

  // 2. Events State
  const [events, setEvents] = useState<GeneralEvent[]>([]);
  const [newsPosts, setNewsPosts] = useState<NewsPost[]>([]);
  const [newsPostsLoadError, setNewsPostsLoadError] = useState<string | null>(null);

  // 3. Feedback Messages State
  const [feedbackMessages, setFeedbackMessages] = useState<FeedbackMessage[]>([]);

  // 4. Custom Logo & Site Notice State
  const [customLogo, setCustomLogoState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.logo);
    } catch (e) {
      return null;
    }
  });

  const [showConstructionNotice, setShowConstructionNotice] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.constructionNoticeVisible);
      if (saved !== null) {
        return saved === 'true';
      }
    } catch (e) {
      console.error('Failed to load construction notice visibility:', e);
    }
    return false;
  });

  const [generalConfigLoadStatus, setGeneralConfigLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [emailSignupDisabled, setEmailSignupDisabled] = useState(false);
  const [feedbackReplyEmail, setFeedbackReplyEmailState] = useState('');

  const [constructionNoticeText, setConstructionNoticeText] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.constructionNoticeText);
      if (saved) return normalizeConstructionNoticeText(saved);
    } catch (e) {
      console.error('Failed to load construction notice text:', e);
    }
    return DEFAULT_CONSTRUCTION_NOTICE_TEXT;
  });

  const [constructionNoticeActions, setConstructionNoticeActionsState] = useState<ConstructionNoticeAction[]>(() => {
    try {
      const savedActions = localStorage.getItem(STORAGE_KEYS.constructionNoticeActions);
      if (savedActions) return normalizeConstructionNoticeActions(JSON.parse(savedActions));

      const legacyLink = localStorage.getItem(STORAGE_KEYS.constructionNoticeActionLink) || '';
      const legacyLabel = localStorage.getItem(STORAGE_KEYS.constructionNoticeActionLabel) || '';
      return legacyLink && legacyLabel
        ? [{ id: 'legacy-notice-action', link: legacyLink, label: legacyLabel }]
        : [];
    } catch (e) {
      console.error('Failed to load construction notice actions:', e);
      return [];
    }
  });
  const [groomResources, setGroomResourcesState] = useState<GroomResource[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.groomResources);
      return saved ? normalizeGroomResources(JSON.parse(saved)) : [];
    } catch (error) {
      console.error('Failed to load groom resources:', error);
      return [];
    }
  });

  // 5. Admin Users State
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>(OWNER_USERS);

  // 6. Current Logged In Admin
  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(null);
  const [adminSignInError, setAdminSignInError] = useState<string | null>(null);

  // UI state
  const [activeTab, setActiveTabState] = useState<NavigationTab>(getInitialNavigationTab);
  const setActiveTab = (tab: NavigationTab) => {
    setActiveTabState(tab);
    updateDirectLinkParameters({
      tab,
      ...(tab === 'list'
        ? {}
        : { time: null, group: null, shiur: null, cycle: null, search: null, wedding: null, open: null }),
      ...(tab === 'admin' ? {} : { admin: null }),
    });
  };
  const [downloadCardWedding, setDownloadCardWedding] = useState<Wedding | null>(null);
  const [selectedWedding, setSelectedWedding] = useState<Wedding | null>(null);
  const [isFeedbackModalOpen, setIsFeedbackModalOpenState] = useState(
    () => new URLSearchParams(window.location.search).get('modal') === 'feedback'
  );
  const setIsFeedbackModalOpen = (open: boolean) => {
    setIsFeedbackModalOpenState(open);
    updateDirectLinkParameters({ modal: open ? 'feedback' : null });
  };
  const [isPhoneSignupOpen, setIsPhoneSignupOpenState] = useState(
    () => new URLSearchParams(window.location.search).get('modal') === 'phone'
  );
  const setIsPhoneSignupOpen = (open: boolean) => {
    setIsPhoneSignupOpenState(open);
    updateDirectLinkParameters({ modal: open ? 'phone' : null });
  };
  const [legalModalType, setLegalModalTypeState] = useState<'privacy' | 'terms' | null>(
    getInitialLegalModalType
  );
  const setLegalModalType = (type: 'privacy' | 'terms' | null) => {
    setLegalModalTypeState(type);
    updateDirectLinkParameters({ modal: type });
  };

  // Dark Mode / Night theme state
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved) return saved === 'dark';
      return false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDarkMode ? 'dark' : 'light');
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {
      console.error('Failed to sync dark mode theme:', e);
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => !prev);
  };

  // 1b. Halls Preset State & Persistence
  const [halls, setHalls] = useState<HallPreset[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.halls);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load default halls:', e);
    }
    return INITIAL_HALLS;
  });

  // Remove previously cached example records and feedback containing personal data.
  useEffect(() => {
    try {
      for (const key of [
        STORAGE_KEYS.weddings,
        'rina_shel_torah_weddings_v6',
        STORAGE_KEYS.events,
        STORAGE_KEYS.feedback,
        STORAGE_KEYS.users,
        'rina_shel_torah_admin_users_v1',
        STORAGE_KEYS.currentAdmin,
      ]) {
        localStorage.removeItem(key);
      }
      sessionStorage.removeItem(STORAGE_KEYS.currentAdmin);
    } catch (error) {
      console.error('Could not clear cached personal or sample data:', error);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.blockedDates, JSON.stringify(blockedDates));
    } catch (e) {
      console.error('Error saving blocked dates:', e);
    }
  }, [blockedDates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.halls, JSON.stringify(halls));
    } catch (e) {
      console.error('Error saving halls:', e);
    }
  }, [halls]);

  // Firestore Realtime Synchronization
  useEffect(() => {
    let activeGroups: WeddingGroup[] = [];

    // 1. Sync Weddings collection from Firestore
    const unsubWeddings = onSnapshot(
      collection(db, 'weddings'),
      { includeMetadataChanges: true },
      (snapshot) => {
        const remoteWeddings: Wedding[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<Wedding, 'id'>;
          remoteWeddings.push({
            ...data,
            id: docSnap.id,
            dateHebrew: sanitizeHebrewDateDisplay(data.dateHebrew, data.dateGregorian),
            groomShiur: data.groomShiur || '',
            groomCycle: data.groomCycle || undefined,
            groomYeshiva: data.groomYeshiva || DEFAULT_GROOM_YESHIVA,
            groupIds: Array.isArray(data.groupIds) ? data.groupIds : [],
            weddingLabelIds: Array.isArray(data.weddingLabelIds) ? data.weddingLabelIds : [],
            groupNames: [],
          });
        });
        const namedWeddings = remoteWeddings.map((wedding) => attachWeddingGroupNames(wedding, activeGroups));
        namedWeddings.sort((a, b) => a.dateGregorian.localeCompare(b.dateGregorian));
        setWeddings(namedWeddings.filter((wedding) => wedding.dateGregorian >= getTodayIsoDate()));
        if (!snapshot.metadata.fromCache || !snapshot.empty) {
          setHasLoadedUpcomingWeddings(true);
        }
      },
      (error) => {
        setWeddingsLoadFailed(true);
        handleFirestoreError(error, OperationType.GET, 'weddings');
      }
    );

    // 2. Sync Events collection from Firestore
    const unsubEvents = onSnapshot(
      collection(db, 'events'),
      (snapshot) => {
        const remoteEvents: GeneralEvent[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<GeneralEvent, 'id'>;
          remoteEvents.push({
            ...data,
            id: docSnap.id,
            dateHebrew: sanitizeHebrewDateDisplay(data.dateHebrew, data.dateGregorian),
          });
        });
        remoteEvents.sort((a, b) => a.dateGregorian.localeCompare(b.dateGregorian));
        setEvents(remoteEvents);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'events');
      }
    );

    const unsubNewsPosts = onSnapshot(
      collection(db, 'news'),
      (snapshot) => {
        setNewsPostsLoadError(null);
        const posts = snapshot.docs.map((postDoc) => {
          const data = postDoc.data();
          const link = typeof data.link === 'string' ? data.link.trim() : '';
          let safeLink: string | undefined;
          if (link) {
            try {
              const url = new URL(link);
              if (url.protocol === 'https:' || url.protocol === 'http:') {
                safeLink = url.toString();
              }
            } catch {
              safeLink = undefined;
            }
          }
          return {
            id: postDoc.id,
            title: typeof data.title === 'string' ? data.title : '',
            content: typeof data.content === 'string' ? data.content : '',
            ...(safeLink ? { link: safeLink } : {}),
            createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
          };
        });
        posts.sort((first, second) => second.createdAt.localeCompare(first.createdAt));
        setNewsPosts(posts);
      },
      (error) => {
        console.error('Failed to load news posts from Firestore:', error);
        setNewsPostsLoadError('טעינת העדכונים נכשלה. בדוק חיבור והרשאות.');
      }
    );

    const unsubBlockedDates = onSnapshot(
      collection(db, 'blockedDates'),
      (snapshot) => {
        const remoteBlockedDates: BlockedDate[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<BlockedDate, 'id'>;
          return {
            ...data,
            id: docSnap.id,
            dateHebrew: sanitizeHebrewDateDisplay(data.dateHebrew, data.dateGregorian),
          };
        });
        remoteBlockedDates.sort((a, b) => a.dateGregorian.localeCompare(b.dateGregorian));
        setBlockedDates(remoteBlockedDates);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'blockedDates');
      }
    );

    const unsubHalls = onSnapshot(
      collection(db, 'halls'),
      (snapshot) => {
        if (!snapshot.empty) {
          setHalls(
            snapshot.docs.map((docSnap) => ({
              ...(docSnap.data() as Omit<HallPreset, 'id'>),
              id: docSnap.id,
            }))
          );
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'halls');
      }
    );

    const unsubWeddingGroups = onSnapshot(
      doc(db, 'config', 'groups'),
      (docSnap) => {
        activeGroups = normalizeWeddingGroups(docSnap.exists() ? docSnap.data().groups : []);
        weddingGroupsRef.current = activeGroups;
        setWeddingGroupsState(activeGroups);
        setWeddings((current) => current.map((wedding) => attachWeddingGroupNames(wedding, activeGroups)));
        setArchivedWeddings((current) => current.map((wedding) => attachWeddingGroupNames(wedding, activeGroups)));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/groups');
      }
    );

    const unsubWeddingLabels = onSnapshot(
      doc(db, 'config', 'labels'),
      (docSnap) => {
        setWeddingLabelsState(normalizeWeddingLabels(docSnap.exists() ? docSnap.data().labels : []));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/labels');
      }
    );

    // Sync General Configuration (Logo and Construction notice)
    const unsubConfig = onSnapshot(
      doc(db, 'config', 'general'),
      { includeMetadataChanges: true },
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.logoDataUrl !== undefined) setCustomLogoState(data.logoDataUrl);
          if (data.showConstructionNotice !== undefined) setShowConstructionNotice(data.showConstructionNotice);
          if (typeof data.emailSignupDisabled === 'boolean') {
            setEmailSignupDisabled(data.emailSignupDisabled);
          }
          if (typeof data.feedbackReplyEmail === 'string') {
            setFeedbackReplyEmailState(data.feedbackReplyEmail.trim());
          }
          if (data.constructionNoticeText !== undefined) {
            setConstructionNoticeText(normalizeConstructionNoticeText(data.constructionNoticeText));
          }
          if (Array.isArray(data.constructionNoticeActions)) {
            setConstructionNoticeActionsState(
              normalizeConstructionNoticeActions(data.constructionNoticeActions)
            );
          } else if (
            typeof data.constructionNoticeActionLink === 'string' &&
            typeof data.constructionNoticeActionLabel === 'string'
          ) {
            const { constructionNoticeActionLink, constructionNoticeActionLabel } = data;
            setConstructionNoticeActionsState(
              constructionNoticeActionLink && constructionNoticeActionLabel
                ? [{
                    id: 'legacy-notice-action',
                    link: constructionNoticeActionLink,
                    label: constructionNoticeActionLabel,
                  }]
                : []
            );
          }
          if (Array.isArray(data.groomResources)) {
            const resources = normalizeGroomResources(data.groomResources);
            setGroomResourcesState(resources);
            try {
              localStorage.setItem(STORAGE_KEYS.groomResources, JSON.stringify(resources));
            } catch (error) {
              console.error('Failed to cache groom resources:', error);
            }
          }
        }
        if (!docSnap.metadata.fromCache) {
          setGeneralConfigLoadStatus('ready');
        }
      },
      (error) => {
        setGeneralConfigLoadStatus('error');
        handleFirestoreError(error, OperationType.GET, 'config/general');
      }
    );

    return () => {
      unsubWeddings();
      unsubEvents();
      unsubNewsPosts();
      unsubBlockedDates();
      unsubHalls();
      unsubWeddingGroups();
      unsubWeddingLabels();
      unsubConfig();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'archivedWeddings'),
      { includeMetadataChanges: true },
      (snapshot) => {
        const archive = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<Wedding, 'id'>;
          return {
            ...data,
            id: docSnap.id,
            dateHebrew: sanitizeHebrewDateDisplay(data.dateHebrew, data.dateGregorian),
            groomShiur: data.groomShiur || '',
            groomCycle: data.groomCycle || undefined,
            groomYeshiva: data.groomYeshiva || DEFAULT_GROOM_YESHIVA,
            groupIds: Array.isArray(data.groupIds) ? data.groupIds : [],
            weddingLabelIds: Array.isArray(data.weddingLabelIds) ? data.weddingLabelIds : [],
            groupNames: [],
          };
        });
        archive.sort((a, b) => b.dateGregorian.localeCompare(a.dateGregorian));
        setArchivedWeddings(archive.map((wedding) => attachWeddingGroupNames(wedding, weddingGroupsRef.current)));
        if (!snapshot.metadata.fromCache || !snapshot.empty) {
          setHasLoadedArchivedWeddings(true);
        }
      },
      (error) => {
        setWeddingsLoadFailed(true);
        handleFirestoreError(error, OperationType.GET, 'archivedWeddings');
      }
    );

    if (!currentAdmin || activeTab !== 'admin') return unsubscribe;

    const migratePastWeddings = async () => {
      const snapshot = await getDocs(collection(db, 'weddings'));
      const pastDocs = snapshot.docs.filter(
        (weddingDoc) => String(weddingDoc.data().dateGregorian || '') < getTodayIsoDate()
      );

      for (let index = 0; index < pastDocs.length; index += 250) {
        const batch = writeBatch(db);
        pastDocs.slice(index, index + 250).forEach((weddingDoc) => {
          batch.set(doc(db, 'archivedWeddings', weddingDoc.id), {
            ...weddingDoc.data(),
            id: weddingDoc.id,
          });
          batch.delete(weddingDoc.ref);
        });
        await batch.commit();
      }
    };

    migratePastWeddings().catch((error) => {
      handleFirestoreError(error, OperationType.WRITE, 'archivedWeddings');
    });

    return unsubscribe;
  }, [currentAdmin, activeTab]);

  // Listen to Auth State Changes & Sync Admin / Feedback
  useEffect(() => {
    let unsubFeedback: (() => void) | null = null;
    let unsubAdmins: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubFeedback?.();
      unsubAdmins?.();
      unsubFeedback = null;
      unsubAdmins = null;
      setFeedbackMessages([]);

      if (user) {
        setAdminSignInError(null);
        const email = user.email?.toLowerCase() || '';
        const isOwner = isOwnerEmail(email);

        let activeAdmin: AdminUser | null = null;

        if (isOwner) {
          activeAdmin = {
            id: user.uid,
            email: user.email || PRIMARY_OWNER_EMAIL,
            fullName: user.displayName || 'מנהל ראשי (בעלים)',
            role: 'בעלים',
            isOwner: true,
            photoURL: user.photoURL || undefined,
            createdAt: new Date().toISOString(),
          };
          setCurrentAdmin(activeAdmin);

          // Ensure owner doc is recorded in Firestore
          try {
            await setDoc(
              doc(db, 'admins', user.uid),
              {
                email: user.email,
                fullName: user.displayName || 'מנהל ראשי',
                role: 'בעלים',
                isOwner: true,
                createdAt: new Date().toISOString(),
              },
              { merge: true }
            );
          } catch (e) {
            console.warn('Could not sync owner doc to Firestore:', e);
          }
        } else {
          try {
            const adminDoc = email ? await getDoc(doc(db, 'admins', email)) : null;
            if (adminDoc?.exists()) {
              const data = normalizeLegacyAdminUser(adminDoc.data() as AdminUser);
              activeAdmin = {
                ...data,
                id: adminDoc.id,
                photoURL: user.photoURL || undefined,
              };
              setCurrentAdmin(activeAdmin);
            } else {
              setCurrentAdmin(null);
              setAdminSignInError(
                `התחברת לחשבון ${user.email || 'Google'}, אך הוא אינו רשום כמנהל באתר. יש לפנות למנהל הראשי כדי לאשר את החשבון.`
              );
            }
          } catch (e) {
            console.error('Error fetching admin doc:', e);
            setCurrentAdmin(null);
            setAdminSignInError(
              'Google זיהה את החשבון, אך לא הצלחנו לבדוק את הרשאת הניהול. בדקו את החיבור ונסו שוב.'
            );
          }
        }

        if (activeAdmin) {
          const canAccessAdminSettings =
            activeAdmin.isOwner ||
            isOwnerEmail(activeAdmin.email) ||
            activeAdmin.role === 'מנהל תוכן';
          if (canAccessAdminSettings) {
            unsubFeedback = onSnapshot(
              collection(db, 'feedback'),
              (snapshot) => {
                const msgs: FeedbackMessage[] = [];
                snapshot.forEach((snap) => {
                  msgs.push(normalizeFeedbackMessage(snap.id, snap.data()));
                });
                msgs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
                setFeedbackMessages(msgs);
              },
              (error) => {
                console.error('Feedback sync failed:', error);
              }
            );
          }
        }

        if (isOwner) {
          unsubAdmins = onSnapshot(
            collection(db, 'admins'),
            (snapshot) => {
              const remoteAdmins: AdminUser[] = [];
              snapshot.forEach((snap) => {
                remoteAdmins.push(
                  normalizeLegacyAdminUser({
                    id: snap.id,
                    ...(snap.data() as Omit<AdminUser, 'id'>),
                  })
                );
              });
              const owners = OWNER_USERS.map((owner) =>
                remoteAdmins.find((admin) => admin.email?.toLowerCase() === owner.email.toLowerCase()) ||
                owner
              );
              const others = remoteAdmins.filter((admin) => !admin.isOwner && !isOwnerEmail(admin.email));
              setAdminUsers([...owners, ...others]);
            },
            (error) => {
              console.error('Administrator roster sync failed:', error);
            }
          );
        }
      } else {
        setCurrentAdmin(null);
        sessionStorage.removeItem(STORAGE_KEYS.currentAdmin);
        localStorage.removeItem(STORAGE_KEYS.currentAdmin);
      }
    });

    const redirectWasPending =
      sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === 'true';
    getRedirectResult(auth)
      .then((result) => {
        if (!redirectWasPending) return;

        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
        if (!result && !auth.currentUser) {
          setAdminSignInError(
            'Google החזיר אתכם לאתר, אך Firebase לא השלים את ההתחברות. בדקו ש־localhost מורשה ב־Firebase Authentication ונסו שוב.'
          );
        }
      })
      .catch((error: unknown) => {
        if (redirectWasPending) {
          sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
        }
        console.error('Google sign-in redirect failed:', error);
        setAdminSignInError(
          error instanceof Error
            ? `ההתחברות באמצעות Google נכשלה: ${error.message}`
            : 'ההתחברות באמצעות Google נכשלה. נסו שוב.'
        );
      });

    return () => {
      unsubAuth();
      unsubFeedback?.();
      unsubAdmins?.();
    };
  }, []);

  // Helper to seed initial data to Firestore
  const seedInitialDataToFirestore = async () => {
    try {
      const hallsSnap = await getDocs(collection(db, 'halls'));
      if (hallsSnap.empty) {
        for (const hall of INITIAL_HALLS) {
          await setDoc(doc(db, 'halls', hall.id), hall);
        }
      }
      // General config
      await setDoc(
        doc(db, 'config', 'general'),
        {
          showConstructionNotice,
          constructionNoticeText,
          constructionNoticeActions,
          groomResources,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Initial seeding note:', e);
    }
  };

  // Google Sign-In Method
  const loginWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    setAdminSignInError(null);
    try {
      const user = await signInWithGoogle();
      if (!user) return { success: true };

      const email = user.email?.toLowerCase() || '';

      // Check if Primary Owner
      if (isOwnerEmail(email)) {
        const ownerUser: AdminUser = {
          id: user.uid,
          email: user.email || PRIMARY_OWNER_EMAIL,
          fullName: user.displayName || 'מנהל ראשי (בעלים)',
          role: 'בעלים',
          isOwner: true,
          photoURL: user.photoURL || undefined,
          createdAt: new Date().toISOString(),
        };
        setCurrentAdmin(ownerUser);

        // Sync owner doc to Firestore and seed initial data if needed
        try {
          await setDoc(
            doc(db, 'admins', user.uid),
            {
              email: user.email,
              fullName: user.displayName || 'מנהל ראשי',
              role: 'בעלים',
              isOwner: true,
              createdAt: new Date().toISOString(),
            },
            { merge: true }
          );
          await seedInitialDataToFirestore();
        } catch (e) {
          console.warn('Sync on login warning:', e);
        }

        return { success: true };
      }

      // Check if authorized admin in Firestore
      try {
        const adminDoc = email ? await getDoc(doc(db, 'admins', email)) : null;
        if (adminDoc?.exists()) {
          const data = normalizeLegacyAdminUser(adminDoc.data() as AdminUser);
          const userObj: AdminUser = {
            ...data,
            id: adminDoc.id,
            photoURL: user.photoURL || undefined,
          };
          setCurrentAdmin(userObj);
          return { success: true };
        }
      } catch (err) {
        console.warn('Error reading admin doc:', err);
      }

      // If email does not match any admin:
      await signOutUser();
      return {
        success: false,
        error: `חשבון Google זה (${user.email}) אינו מורשה כמנהל במערכת. לכניסה יש לפנות למנהל הראשי (${PRIMARY_OWNER_EMAIL} או ${OWNER_EMAILS[1]}).`,
      };
    } catch (err: any) {
      console.error('Google sign in error:', err);
      return {
        success: false,
        error: err.message || 'שגיאה בהתחברות באמצעות Google. אנא נסו שוב.',
      };
    }
  };

  const logoutAdmin = async () => {
    setCurrentAdmin(null);
    setAdminSignInError(null);
    sessionStorage.removeItem(STORAGE_KEYS.currentAdmin);
    localStorage.removeItem(STORAGE_KEYS.currentAdmin);
    try {
      await signOutUser();
    } catch (e) {
      console.error('Sign out error:', e);
    }
  };

  // Notice settings
  const handleSetShowConstructionNotice = (show: boolean) => {
    setShowConstructionNotice(show);
    try {
      localStorage.setItem(STORAGE_KEYS.constructionNoticeVisible, String(show));
    } catch (e) {}

    setDoc(
      doc(db, 'config', 'general'),
      { showConstructionNotice: show, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, 'config/general');
    });
  };

  const handleSetEmailSignupDisabled = (disabled: boolean) => {
    setEmailSignupDisabled(disabled);
    setDoc(
      doc(db, 'config', 'general'),
      { emailSignupDisabled: disabled, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch((error) => {
      handleFirestoreError(error, OperationType.UPDATE, 'config/general');
    });
  };

  const handleSetFeedbackReplyEmail = (email: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    setFeedbackReplyEmailState(normalizedEmail);
    setDoc(
      doc(db, 'config', 'general'),
      { feedbackReplyEmail: normalizedEmail, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch((error) => {
      setFeedbackReplyEmailState('');
      handleFirestoreError(error, OperationType.UPDATE, 'config/general');
    });
  };

  const handleSetConstructionNoticeText = (text: string) => {
    setConstructionNoticeText(text);
    try {
      localStorage.setItem(STORAGE_KEYS.constructionNoticeText, text);
    } catch (e) {}

    setDoc(
      doc(db, 'config', 'general'),
      { constructionNoticeText: text, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, 'config/general');
    });
  };

  const handleSetConstructionNoticeActions = (actions: ConstructionNoticeAction[]) => {
    setConstructionNoticeActionsState(actions);
    try {
      localStorage.setItem(STORAGE_KEYS.constructionNoticeActions, JSON.stringify(actions));
    } catch (e) {
      console.error('Failed to save construction notice actions:', e);
    }

    setDoc(
      doc(db, 'config', 'general'),
      {
        constructionNoticeActions: actions,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, 'config/general');
    });
  };

  const handleSetGroomResources = (resources: GroomResource[]) => {
    const normalizedResources = normalizeGroomResources(resources);
    setGroomResourcesState(normalizedResources);
    try {
      localStorage.setItem(STORAGE_KEYS.groomResources, JSON.stringify(normalizedResources));
    } catch (error) {
      console.error('Failed to cache groom resources:', error);
    }

    setDoc(
      doc(db, 'config', 'general'),
      { groomResources: normalizedResources, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch((error) => {
      handleFirestoreError(error, OperationType.UPDATE, 'config/general');
    });
  };

  const setCustomLogo = (logoDataUrl: string | null) => {
    setCustomLogoState(logoDataUrl);
    try {
      if (logoDataUrl) {
        localStorage.setItem(STORAGE_KEYS.logo, logoDataUrl);
      } else {
        localStorage.removeItem(STORAGE_KEYS.logo);
      }
    } catch (e) {}

    setDoc(
      doc(db, 'config', 'general'),
      { logoDataUrl: logoDataUrl || null, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, 'config/general');
    });
  };

  const handleSetWeddingGroups = async (groups: WeddingGroup[]) => {
    const normalizedGroups = normalizeWeddingGroups(groups);
    await setDoc(doc(db, 'config', 'groups'), {
      groups: normalizedGroups,
      updatedAt: new Date().toISOString(),
    });
    weddingGroupsRef.current = normalizedGroups;
    setWeddingGroupsState(normalizedGroups);
    setWeddings((current) => current.map((wedding) => attachWeddingGroupNames(wedding, normalizedGroups)));
    setArchivedWeddings((current) =>
      current.map((wedding) => attachWeddingGroupNames(wedding, normalizedGroups))
    );
  };

  const handleSetWeddingLabels = async (labels: WeddingLabel[]) => {
    const normalizedLabels = normalizeWeddingLabels(labels);
    await setDoc(doc(db, 'config', 'labels'), {
      labels: normalizedLabels,
      updatedAt: new Date().toISOString(),
    });
    setWeddingLabelsState(normalizedLabels);
  };

  // Wedding Methods
  const addWedding = async (weddingData: Omit<Wedding, 'id' | 'createdAt'>): Promise<Wedding> => {
    const isPast = weddingData.dateGregorian < getTodayIsoDate();
    const collectionName = isPast ? 'archivedWeddings' : 'weddings';
    const weddingRef = doc(collection(db, collectionName));
    const { groomCycle, wazeUrl, mapsUrl, ...weddingFields } = weddingData;
    const newWedding: Wedding = {
      ...weddingFields,
      ...(groomCycle === undefined ? {} : { groomCycle }),
      ...(wazeUrl === undefined ? {} : { wazeUrl }),
      ...(mapsUrl === undefined ? {} : { mapsUrl }),
      groupIds: [...new Set(weddingData.groupIds || [])],
      weddingLabelIds: [...new Set(weddingData.weddingLabelIds || [])],
      groomShiur: weddingData.groomShiur || '',
      groomTitle: weddingData.groomTitle || 'החתן המופלג',
      groomYeshiva: weddingData.groomYeshiva || DEFAULT_GROOM_YESHIVA,
      dateHebrew: sanitizeHebrewDateDisplay(weddingData.dateHebrew, weddingData.dateGregorian),
      id: weddingRef.id,
      createdAt: new Date().toISOString(),
    };
    newWedding.groupNames = attachWeddingGroupNames(newWedding, weddingGroups).groupNames;

    try {
      await setDoc(weddingRef, newWedding);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${collectionName}/${newWedding.id}`);
    }

    if (isPast) {
      setArchivedWeddings((prev) => prev.some((wedding) => wedding.id === newWedding.id)
        ? prev.map((wedding) => wedding.id === newWedding.id ? newWedding : wedding)
        : [newWedding, ...prev]);
    } else {
      setWeddings((prev) => prev.some((wedding) => wedding.id === newWedding.id)
        ? prev.map((wedding) => wedding.id === newWedding.id ? newWedding : wedding)
        : [newWedding, ...prev]);
    }

    return newWedding;
  };

  const updateWedding = (updatedWedding: Wedding) => {
    const { groomCycle, wazeUrl, mapsUrl, ...weddingFields } = updatedWedding;
    const normalized: Wedding = {
      ...weddingFields,
      ...(groomCycle === undefined ? {} : { groomCycle }),
      ...(wazeUrl === undefined ? {} : { wazeUrl }),
      ...(mapsUrl === undefined ? {} : { mapsUrl }),
      groupIds: [...new Set(updatedWedding.groupIds || [])],
      weddingLabelIds: [...new Set(updatedWedding.weddingLabelIds || [])],
      groomShiur: updatedWedding.groomShiur || '',
      groomTitle: updatedWedding.groomTitle || 'החתן המופלג',
      groomYeshiva: updatedWedding.groomYeshiva || DEFAULT_GROOM_YESHIVA,
      dateHebrew: sanitizeHebrewDateDisplay(updatedWedding.dateHebrew, updatedWedding.dateGregorian),
    };
    normalized.groupNames = attachWeddingGroupNames(normalized, weddingGroups).groupNames;
    const wasArchived = archivedWeddings.some((wedding) => wedding.id === normalized.id);
    const shouldBeArchived = normalized.dateGregorian < getTodayIsoDate();
    const sourceCollection = wasArchived ? 'archivedWeddings' : 'weddings';
    const destinationCollection = shouldBeArchived ? 'archivedWeddings' : 'weddings';

    if (sourceCollection === destinationCollection) {
      if (shouldBeArchived) {
        setArchivedWeddings((prev) => prev.map((w) => (w.id === normalized.id ? normalized : w)));
      } else {
        setWeddings((prev) => prev.map((w) => (w.id === normalized.id ? normalized : w)));
      }
      setDoc(doc(db, destinationCollection, normalized.id), normalized, { merge: true }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `${destinationCollection}/${normalized.id}`);
      });
    } else {
      const batch = writeBatch(db);
      batch.set(doc(db, destinationCollection, normalized.id), normalized);
      batch.delete(doc(db, sourceCollection, normalized.id));
      batch.commit().then(() => {
        setWeddings((prev) => prev.filter((w) => w.id !== normalized.id));
        setArchivedWeddings((prev) =>
          shouldBeArchived
            ? [normalized, ...prev.filter((w) => w.id !== normalized.id)]
            : prev.filter((w) => w.id !== normalized.id)
        );
        if (!shouldBeArchived) {
          setWeddings((prev) => [normalized, ...prev.filter((w) => w.id !== normalized.id)]);
        }
      }).catch((err) => {
        handleFirestoreError(err, OperationType.WRITE, `${sourceCollection}/${normalized.id}`);
      });
    }

  };

  const deleteWedding = async (id: string): Promise<void> => {
    const collectionName = archivedWeddings.some((wedding) => wedding.id === id)
      ? 'archivedWeddings'
      : 'weddings';
    try {
      await deleteDoc(doc(db, collectionName, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
    }

    setWeddings((prev) => prev.filter((wedding) => wedding.id !== id));
    setArchivedWeddings((prev) => prev.filter((wedding) => wedding.id !== id));

    try {
      await deleteWeddingCardImage(id);
    } catch (error) {
      console.error('Could not delete wedding card image from Drive:', error);
      const deleteError = new Error(
        'החתונה הוסרה מהלוח, אך מחיקת הכרטיסייה מ-Google Drive נכשלה. אפשר ללחוץ שוב כדי לנסות להשלים את המחיקה.'
      );
      deleteError.name = 'WeddingCardImageDeletionError';
      throw deleteError;
    }
  };

  // Halls preset methods
  const addHall = (hallData: Omit<HallPreset, 'id'>): HallPreset => {
    const newHall: HallPreset = {
      ...hallData,
      id: `hall-${Date.now()}`,
    };
    setHalls((prev) => [...prev, newHall]);
    setDoc(doc(db, 'halls', newHall.id), newHall).catch((err) => {
      handleFirestoreError(err, OperationType.CREATE, `halls/${newHall.id}`);
    });
    return newHall;
  };

  const updateHall = (id: string, updated: Partial<HallPreset>) => {
    setHalls((prev) =>
      prev.map((h) => (h.id === id ? { ...h, ...updated } : h))
    );
    setDoc(doc(db, 'halls', id), updated, { merge: true }).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, `halls/${id}`);
    });
  };

  const deleteHall = (id: string) => {
    setHalls((prev) => prev.filter((h) => h.id !== id));
    deleteDoc(doc(db, 'halls', id)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `halls/${id}`);
    });
  };

  const resetHallsToDefault = () => {
    setHalls(INITIAL_HALLS);
    const defaultHallIds = new Set(INITIAL_HALLS.map((hall) => hall.id));
    Promise.all([
      ...halls
        .filter((hall) => !defaultHallIds.has(hall.id))
        .map((hall) => deleteDoc(doc(db, 'halls', hall.id))),
      ...INITIAL_HALLS.map((hall) => setDoc(doc(db, 'halls', hall.id), hall)),
    ]).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'halls');
    });
  };

  // Blocked dates methods
  const addBlockedDate = async (data: Omit<BlockedDate, 'id' | 'createdAt'>): Promise<BlockedDate> => {
    const { note: _note, ...dateData } = data;
    const cleanNote =
      data.note && (data.note.includes('הנחיית') || data.note.includes('הנהלת הישיבה'))
        ? undefined
        : data.note?.trim() || undefined;
    const newBlocked: BlockedDate = {
      ...dateData,
      ...(cleanNote ? { note: cleanNote } : {}),
      dateHebrew: sanitizeHebrewDateDisplay(data.dateHebrew, data.dateGregorian),
      id: `blocked-${data.dateGregorian.replace(/-/g, '')}`,
      createdAt: new Date().toISOString(),
    };
    try {
      const batch = writeBatch(db);
      blockedDates
        .filter((entry) => entry.dateGregorian === newBlocked.dateGregorian && entry.id !== newBlocked.id)
        .forEach((entry) => batch.delete(doc(db, 'blockedDates', entry.id)));
      batch.set(doc(db, 'blockedDates', newBlocked.id), newBlocked);
      await batch.commit();
      setBlockedDates((prev) => [...prev.filter((item) => item.dateGregorian !== newBlocked.dateGregorian), newBlocked]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `blockedDates/${newBlocked.id}`);
    }
    return newBlocked;
  };

  const addBlockedDatesBatch = async (
    items: Array<Omit<BlockedDate, 'id' | 'createdAt'>>
  ): Promise<BlockedDate[]> => {
    const uniqueItems = Array.from(new Map(items.map((item) => [item.dateGregorian, item])).values());
    const newEntries: BlockedDate[] = uniqueItems.map((data) => {
      const { note: _note, ...dateData } = data;
      const cleanNote =
        data.note && (data.note.includes('הנחיית') || data.note.includes('הנהלת הישיבה'))
          ? undefined
          : data.note?.trim() || undefined;
      return {
        ...dateData,
        ...(cleanNote ? { note: cleanNote } : {}),
        dateHebrew: sanitizeHebrewDateDisplay(data.dateHebrew, data.dateGregorian),
        id: `blocked-${data.dateGregorian.replace(/-/g, '')}`,
        createdAt: new Date().toISOString(),
      };
    });

    const entriesByDate = new Map(newEntries.map((entry) => [entry.dateGregorian, entry]));
    const actions: Array<
      | { type: 'delete'; id: string }
      | { type: 'set'; entry: BlockedDate }
    > = [];
    blockedDates
      .filter((entry) => {
        const replacement = entriesByDate.get(entry.dateGregorian);
        return replacement && replacement.id !== entry.id;
      })
      .forEach((entry) => actions.push({ type: 'delete', id: entry.id }));
    newEntries.forEach((entry) => actions.push({ type: 'set', entry }));

    try {
      for (let index = 0; index < actions.length; index += 450) {
        const batch = writeBatch(db);
        actions.slice(index, index + 450).forEach((action) => {
          if (action.type === 'delete') {
            batch.delete(doc(db, 'blockedDates', action.id));
          } else {
            batch.set(doc(db, 'blockedDates', action.entry.id), action.entry);
          }
        });
        await batch.commit();
      }
      setBlockedDates((prev) => {
        const updated = new Map(prev.map((entry) => [entry.dateGregorian, entry]));
        newEntries.forEach((entry) => updated.set(entry.dateGregorian, entry));
        return Array.from(updated.values());
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'blockedDates');
    }

    return newEntries;
  };

  const updateBlockedDate = async (id: string, updated: Partial<BlockedDate>): Promise<void> => {
    try {
      const firestoreUpdate = {
        ...updated,
        ...(Object.hasOwn(updated, 'note') && updated.note === undefined
          ? { note: deleteField() }
          : {}),
      };
      await setDoc(doc(db, 'blockedDates', id), firestoreUpdate, { merge: true });
      setBlockedDates((prev) => prev.map((b) => (b.id === id ? { ...b, ...updated } : b)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `blockedDates/${id}`);
    }
  };

  const deleteBlockedDate = (id: string) => {
    setBlockedDates((prev) => prev.filter((b) => b.id !== id));
    deleteDoc(doc(db, 'blockedDates', id)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `blockedDates/${id}`);
    });
  };

  const deleteBlockedDatesBatch = (ids: string[]) => {
    const idSet = new Set(ids);
    setBlockedDates((prev) => prev.filter((b) => !idSet.has(b.id)));
    Promise.all(ids.map((id) => deleteDoc(doc(db, 'blockedDates', id)))).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, 'blockedDates');
    });
  };

  const clearBlockedDates = async (): Promise<void> => {
    try {
      const snapshot = await getDocs(collection(db, 'blockedDates'));
      for (let index = 0; index < snapshot.docs.length; index += 450) {
        const batch = writeBatch(db);
        snapshot.docs.slice(index, index + 450).forEach((entry) => {
          batch.delete(entry.ref);
        });
        await batch.commit();
      }
      setBlockedDates([]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'blockedDates');
    }
  };

  // Event Methods
  const addEvent = (eventData: Omit<GeneralEvent, 'id' | 'createdAt'>): GeneralEvent => {
    const newEvent: GeneralEvent = {
      ...eventData,
      dateHebrew: sanitizeHebrewDateDisplay(eventData.dateHebrew, eventData.dateGregorian),
      id: `evt-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setEvents((prev) => [newEvent, ...prev]);

    setDoc(doc(db, 'events', newEvent.id), newEvent).catch((err) => {
      handleFirestoreError(err, OperationType.CREATE, `events/${newEvent.id}`);
    });

    return newEvent;
  };

  const deleteEvent = (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));

    deleteDoc(doc(db, 'events', id)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `events/${id}`);
    });
  };

  const handleAddNewsPost = async (
    post: Omit<NewsPost, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    const id = doc(collection(db, 'news')).id;
    const now = new Date().toISOString();
    const newsPost: NewsPost = {
      ...post,
      title: post.title.trim(),
      content: post.content.trim(),
      id,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'news', id), newsPost);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `news/${id}`);
    }
  };

  const handleUpdateNewsPost = async (
    id: string,
    post: Omit<NewsPost, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    const existingPost = newsPosts.find((item) => item.id === id);
    if (!existingPost) {
      throw new Error(`News post ${id} was not found.`);
    }
    const updatedPost: NewsPost = {
      id: existingPost.id,
      title: post.title.trim(),
      content: post.content.trim(),
      ...(post.link ? { link: post.link } : {}),
      createdAt: existingPost.createdAt,
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'news', id), updatedPost);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `news/${id}`);
    }
  };

  const handleDeleteNewsPost = async (id: string): Promise<void> => {
    try {
      await deleteDoc(doc(db, 'news', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `news/${id}`);
    }
  };

  // Feedback Methods
  const addFeedbackMessage = async (
    msg: Omit<FeedbackMessage, 'id' | 'createdAt' | 'isRead'>
  ): Promise<void> => {
    const newMsg: FeedbackMessage = {
      senderName: msg.senderName.trim(),
      ...(msg.senderPhone?.trim() ? { senderPhone: msg.senderPhone.trim() } : {}),
      ...(msg.senderEmail?.trim() ? { senderEmail: msg.senderEmail.trim() } : {}),
      subject: msg.subject.trim(),
      content: msg.content.trim(),
      id: doc(collection(db, 'feedback')).id,
      createdAt: new Date().toISOString(),
      isRead: false,
    };

    try {
      await setDoc(doc(db, 'feedback', newMsg.id), newMsg);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `feedback/${newMsg.id}`);
    }
  };

  const saveFeedbackReplyDraft = async (id: string, text: string, requestId: string): Promise<void> => {
    try {
      await setDoc(doc(db, 'feedback', id), {
        replyDraftText: text.trim(),
        replyRequestId: requestId,
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `feedback/${id}`);
    }
  };

  const markFeedbackReplySent = async (id: string, text: string, sentAt: string): Promise<void> => {
    try {
      await setDoc(doc(db, 'feedback', id), {
        replyText: text.trim(),
        replySentAt: sentAt,
        replyDraftText: deleteField(),
        replyRequestId: deleteField(),
      }, { merge: true });
      setFeedbackMessages((previous) =>
        previous.map((message) => message.id === id
          ? { ...message, replyText: text.trim(), replySentAt: sentAt, replyDraftText: undefined, replyRequestId: undefined }
          : message)
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `feedback/${id}`);
    }
  };

  const markFeedbackRead = (id: string) => {
    setFeedbackMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isRead: true } : m))
    );

    setDoc(doc(db, 'feedback', id), { isRead: true }, { merge: true }).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, `feedback/${id}`);
    });
  };

  const markFeedbackUnread = (id: string) => {
    setFeedbackMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isRead: false } : m))
    );

    setDoc(doc(db, 'feedback', id), { isRead: false }, { merge: true }).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, `feedback/${id}`);
    });
  };

  const deleteFeedbackMessage = (id: string) => {
    setFeedbackMessages((prev) => prev.filter((m) => m.id !== id));

    deleteDoc(doc(db, 'feedback', id)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `feedback/${id}`);
    });
  };

  const unreadFeedbackCount = feedbackMessages.filter((m) => !m.isRead).length;

  // Admin User Methods
  const addAdminUser = async (
    userData: {
      email: string;
      fullName: string;
      role: AssignableAdminRole;
    }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!currentAdmin?.isOwner && !isOwnerEmail(currentAdmin?.email)) {
      return { success: false, error: 'רק בעלים יכולים להוסיף מנהלים למערכת' };
    }

    const email = userData.email.trim().toLowerCase();
    if (!email) return { success: false, error: 'יש להזין כתובת אימייל של חשבון Google' };
    if (!userData.fullName.trim()) return { success: false, error: 'יש להזין שם מלא' };

    if (adminUsers.some((u) => u.email?.toLowerCase() === email)) {
      return { success: false, error: 'כתובת אימייל זו כבר מוגדרת כמנהל במערכת' };
    }

    const newAdmin: AdminUser = {
      id: email,
      email,
      fullName: userData.fullName.trim(),
      role: userData.role,
      isOwner: false,
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'admins', email), newAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admins/${newAdmin.id}`);
    }

    setAdminUsers((prev) => [...prev, newAdmin]);
    return { success: true };
  };

  const deleteAdminUser = (id: string): { success: boolean; error?: string } => {
    if (!currentAdmin?.isOwner && !isOwnerEmail(currentAdmin?.email)) {
      return { success: false, error: 'רק בעלים יכולים למחוק מנהלים מהמערכת' };
    }

    const target = adminUsers.find((u) => u.id === id);
    if (!target) return { success: false, error: 'משתמש לא נמצא' };

    if (target.isOwner || isOwnerEmail(target.email)) {
      return { success: false, error: 'לא ניתן למחוק את משתמש הבעלים והמנהל הראשי.' };
    }

    setAdminUsers((prev) => prev.filter((u) => u.id !== id));

    deleteDoc(doc(db, 'admins', id)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `admins/${id}`);
    });

    return { success: true };
  };

  // Date helper queries
  const todayStr = getTodayIsoDate();

  const getUpcomingWeddings = () => {
    return weddings
      .filter((w) => w.dateGregorian >= todayStr)
      .sort((a, b) => a.dateGregorian.localeCompare(b.dateGregorian));
  };

  const getPastWeddings = () => {
    return archivedWeddings;
  };

  const getClosestWedding = () => {
    const upcoming = getUpcomingWeddings();
    return upcoming.length > 0 ? upcoming[0] : null;
  };

  const getClosestWeddings = (): Wedding[] => {
    const upcoming = getUpcomingWeddings();
    if (upcoming.length === 0) return [];
    const firstDate = upcoming[0].dateGregorian;
    return upcoming.filter((w) => w.dateGregorian === firstDate);
  };

  const getUpcomingEvents = () => {
    return events
      .filter((e) => e.dateGregorian >= todayStr)
      .sort((a, b) => a.dateGregorian.localeCompare(b.dateGregorian));
  };

  return (
    <WeddingsContext.Provider
      value={{
        weddings,
        weddingsLoadStatus,
        archivedWeddings,
        weddingGroups,
        weddingLabels,
        setWeddingGroups: handleSetWeddingGroups,
        setWeddingLabels: handleSetWeddingLabels,
        addWedding,
        updateWedding,
        deleteWedding,
        getClosestWedding,
        getClosestWeddings,
        getUpcomingWeddings,
        getPastWeddings,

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
        getUpcomingEvents,
        newsPosts,
        newsPostsLoadError,
        addNewsPost: handleAddNewsPost,
        updateNewsPost: handleUpdateNewsPost,
        deleteNewsPost: handleDeleteNewsPost,

        feedbackMessages,
        addFeedbackMessage,
        saveFeedbackReplyDraft,
        markFeedbackReplySent,
        markFeedbackRead,
        markFeedbackUnread,
        deleteFeedbackMessage,
        unreadFeedbackCount,

        customLogo,
        setCustomLogo,
        showConstructionNotice,
        setShowConstructionNotice: handleSetShowConstructionNotice,
        generalConfigLoadStatus,
        emailSignupDisabled,
        setEmailSignupDisabled: handleSetEmailSignupDisabled,
        feedbackReplyEmail,
        setFeedbackReplyEmail: handleSetFeedbackReplyEmail,
        constructionNoticeText,
        setConstructionNoticeText: handleSetConstructionNoticeText,
        constructionNoticeActions,
        setConstructionNoticeActions: handleSetConstructionNoticeActions,
        groomResources,
        setGroomResources: handleSetGroomResources,

        adminUsers,
        currentAdmin,
        adminSignInError,
        loginWithGoogle,
        logoutAdmin,
        addAdminUser,
        deleteAdminUser,
        seedInitialDataToFirestore,

        activeTab,
        setActiveTab,
        downloadCardWedding,
        setDownloadCardWedding,
        selectedWedding,
        setSelectedWedding,
        isFeedbackModalOpen,
        setIsFeedbackModalOpen,
        isPhoneSignupOpen,
        setIsPhoneSignupOpen,
        legalModalType,
        setLegalModalType,

        isDarkMode,
        toggleDarkMode,
      }}
    >
      {children}
    </WeddingsContext.Provider>
  );
};

export const useWeddings = () => {
  const context = useContext(WeddingsContext);
  if (!context) {
    throw new Error('useWeddings must be used within a WeddingsProvider');
  }
  return context;
};
