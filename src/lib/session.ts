const ACCESS_KEY = 'vasl.access';
const EMAIL_KEY = 'vasl.email';

export type AccessMap = Record<string, string>;

export type Session = {
  email: string;
  access: AccessMap;
};

export type FirstSignupPayload = {
  first_signup?: boolean;
};

export type SessionPayload = {
  authenticated?: boolean;
  user?: {
    id?: number;
    email?: string;
    firstName?: string;
    lastName?: string;
    apps?: string[];
  };
  email?: string;
  access?: unknown;
  scope?: unknown;
  message?: string;
};

function isSystemScope(scope: string | null | undefined) {
  return scope == null || scope === '' || scope === 'null' || scope === 'system';
}

function parseAccessMessage(message: string): AccessMap {
  if (!message) return {};
  if (message.trim().startsWith('{')) {
    const parsed = JSON.parse(message) as AccessMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  }
  if (message.includes('/')) {
    const [rawScope, userType] = message.split('/');
    const scope = isSystemScope(rawScope) ? 'system' : rawScope;
    return userType ? { [scope]: userType } : { [scope]: '' };
  }
  return isSystemScope(message) ? { system: '' } : { [message]: '' };
}

function normalizeAccess(value: unknown): AccessMap {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as AccessMap;
  if (typeof value === 'string') return parseAccessMessage(value);
  return {};
}

function accessFromApps(apps: unknown): AccessMap {
  if (!Array.isArray(apps)) return {};
  const access: AccessMap = {};
  for (const app of apps) {
    if (typeof app === 'string' && app) access[app] = '';
  }
  return access;
}

export function sessionFromPayload(
  payload: SessionPayload | null | undefined,
  fallbackEmail = ''
): Session {
  const access = normalizeAccess(payload?.access ?? payload?.scope);
  const hasApps = Array.isArray(payload?.user?.apps);
  const apps = accessFromApps(payload?.user?.apps);
  const email = String(payload?.user?.email || payload?.email || fallbackEmail || '');
  const resolved = Object.keys(access).length
    ? access
    : hasApps
      ? apps
      : normalizeAccess(payload?.message);
  return { email, access: resolved };
}

export function readSession(): Session | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(ACCESS_KEY);
  if (raw == null) return null;
  let access: AccessMap = {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    access = normalizeAccess(parsed);
  } catch {
    access = {};
  }
  return {
    email: localStorage.getItem(EMAIL_KEY) || '',
    access
  };
}

export function writeSession(email: string, access: AccessMap) {
  localStorage.setItem(EMAIL_KEY, email);
  localStorage.setItem(ACCESS_KEY, JSON.stringify(access));
}

export function clearSession() {
  localStorage.removeItem(EMAIL_KEY);
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem('authenticated');
}

export function isHostedPreview() {
  return process.env.NEXT_PUBLIC_HOSTED_PREVIEW === 'true';
}

export function hasSystemAccess(access: AccessMap) {
  return Object.prototype.hasOwnProperty.call(access, 'system');
}

export function firstApp(access: AccessMap) {
  return Object.keys(access).find((key) => key !== 'system') || '';
}
