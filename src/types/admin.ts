export type AdminRole = 'בעלים' | 'מנהל תוכן' | 'אחראי עדכונים';
export type LegacyAdminRole = 'גבאי שמחות';
export type AssignableAdminRole = 'מנהל תוכן' | 'אחראי עדכונים';

export interface AdminUser {
  id: string;
  email: string;
  username?: string;
  fullName: string;
  role: AdminRole | LegacyAdminRole;
  isOwner?: boolean;
  photoURL?: string;
  createdAt: string;
}

export const isWeddingOnlyRole = (role?: AdminUser['role'] | null): boolean =>
  role === 'אחראי עדכונים' || role === 'גבאי שמחות';

export const normalizeLegacyAdminUser = (admin: AdminUser): AdminUser =>
  admin.role === 'גבאי שמחות' ? { ...admin, role: 'אחראי עדכונים' } : admin;

export const PRIMARY_OWNER_EMAIL = 'yj330330@gmail.com';
export const OWNER_EMAILS = [
  PRIMARY_OWNER_EMAIL,
  'g0548533206@gmail.com',
  'yj3302006@gmail.com',
];

export const isOwnerEmail = (email?: string | null): boolean =>
  OWNER_EMAILS.includes(email?.trim().toLowerCase() || '');

export const OWNER_USER: AdminUser = {
  id: 'owner-primary',
  email: PRIMARY_OWNER_EMAIL,
  username: PRIMARY_OWNER_EMAIL,
  fullName: 'מנהל ראשי',
  role: 'בעלים',
  isOwner: true,
  createdAt: '2026-09-01T00:00:00Z',
};

export const ADDITIONAL_OWNER_USER: AdminUser = {
  ...OWNER_USER,
  id: 'owner-additional',
  email: OWNER_EMAILS[1],
  username: OWNER_EMAILS[1],
  fullName: 'מנהל שותף',
};

export const THIRD_OWNER_USER: AdminUser = {
  ...OWNER_USER,
  id: 'owner-third',
  email: OWNER_EMAILS[2],
  username: OWNER_EMAILS[2],
  fullName: 'מנהל שותף',
};

export const OWNER_USERS = [OWNER_USER, ADDITIONAL_OWNER_USER, THIRD_OWNER_USER];
