"use client";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:4000";
export const API_PROXY_PREFIX = "/api/backend";
const SESSION_TOKEN_COOKIE = "jpmwoms_admin_access_token";

export const ADMIN_SESSION_KEY = "jpmwoms_admin_session";
export const DRIVER_QUEUE_KEY = "jpmwoms_driver_offline_queue";
export const BRANDING_CACHE_KEY = "jpmwoms_branding_cache";
export const THEME_MODE_KEY = "jpmwoms_theme_mode";

export type Role =
  | "SUPER_ADMIN"
  | "OPERATIONS_MANAGER"
  | "CLIENT_SERVICE_OFFICER"
  | "ACCOUNTANT"
  | "DRIVER"
  | "HOSPITAL_ADMIN";

export type SessionUser = {
  id: string;
  email: string;
  username?: string | null;
  fullName: string;
  role: Role;
  permissions?: string[];
  facilityId?: string | null;
  phone?: string | null;
  status?: string;
  lastLoginAt?: string | Date | null;
};

export type Session = {
  accessToken: string;
  user: SessionUser;
  rememberMe: boolean;
  expiresAt: number;
};

export const PERMISSIONS = {
  SETTINGS_VIEW: "SETTINGS_VIEW",
  SETTINGS_UPSERT: "SETTINGS_UPSERT",
  USERS_VIEW: "USERS_VIEW",
  USERS_CREATE: "USERS_CREATE",
  USERS_UPDATE: "USERS_UPDATE",
  USERS_SET_STATUS: "USERS_SET_STATUS",
  USERS_DELETE: "USERS_DELETE",
  DOCUMENTS_VIEW: "DOCUMENTS_VIEW",
  DOCUMENTS_UPLOAD: "DOCUMENTS_UPLOAD",
  INVOICES_VIEW: "INVOICES_VIEW",
  INVOICES_CREATE: "INVOICES_CREATE",
  INVOICES_UPDATE: "INVOICES_UPDATE",
  INVOICES_SEND: "INVOICES_SEND",
  PAYMENTS_VIEW: "PAYMENTS_VIEW",
  PAYMENTS_CREATE: "PAYMENTS_CREATE",
  PAYMENTS_REVIEW: "PAYMENTS_REVIEW",
  RECEIPTS_VIEW: "RECEIPTS_VIEW",
  RECEIPTS_SEND: "RECEIPTS_SEND",
  BANK_ACCOUNTS_VIEW: "BANK_ACCOUNTS_VIEW",
  BANK_ACCOUNTS_UPSERT: "BANK_ACCOUNTS_UPSERT",
  FACILITIES_VIEW: "FACILITIES_VIEW",
  COLLECTIONS_VIEW: "COLLECTIONS_VIEW",
  VISITS_VIEW: "VISITS_VIEW",
  ROUTES_VIEW: "ROUTES_VIEW",
  DRIVERS_VIEW: "DRIVERS_VIEW",
  MANIFESTS_VIEW: "MANIFESTS_VIEW",
  COMPLAINTS_VIEW: "COMPLAINTS_VIEW",
  APPROVALS_VIEW: "APPROVALS_VIEW",
  REPORTS_DASHBOARD_SUMMARY: "REPORTS_DASHBOARD_SUMMARY",
  REPORTS_OPERATIONAL: "REPORTS_OPERATIONAL",
  REPORTS_FINANCE_SUMMARY: "REPORTS_FINANCE_SUMMARY",
  NOTIFICATIONS_VIEW: "NOTIFICATIONS_VIEW",
  ACCESS_ROLES_VIEW: "ACCESS_ROLES_VIEW",
  ACCESS_ROLES_MANAGE: "ACCESS_ROLES_MANAGE",
  ACCESS_PERMISSIONS_VIEW: "ACCESS_PERMISSIONS_VIEW",
  ACCESS_ROLE_PERMISSIONS_MANAGE: "ACCESS_ROLE_PERMISSIONS_MANAGE",
  ACCESS_USER_ROLES_MANAGE: "ACCESS_USER_ROLES_MANAGE",
  AI_OPTIMIZE_ROUTE: "AI_OPTIMIZE_ROUTE",
  AI_PREDICT_WASTE: "AI_PREDICT_WASTE",
  AI_MISSING_COLLECTIONS: "AI_MISSING_COLLECTIONS",
  AI_INVOICE_MONITORING: "AI_INVOICE_MONITORING",
  AI_PAYMENT_MONITORING: "AI_PAYMENT_MONITORING",
  AI_RISK_DETECTION: "AI_RISK_DETECTION",
  AI_ASSISTANT_DAILY: "AI_ASSISTANT_DAILY",
  AI_ASSISTANT_WEEKLY: "AI_ASSISTANT_WEEKLY",
  AI_ASSISTANT_MONTHLY: "AI_ASSISTANT_MONTHLY",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export type ThemeMode = "light" | "dark";

export type BrandingConfig = {
  companyName: string;
  systemName: string;
  tagline: string;
  primaryLogo?: string | null;
  secondaryLogo?: string | null;
  governmentLogo?: string | null;
  partnerLogo?: string | null;
  adminHeroImage?: string | null;
  clientHeroImage?: string | null;
  invoiceTemplateUrl?: string | null;
  receiptTemplateUrl?: string | null;
  digitalSignature?: string | null;
  invoiceFooter?: string | null;
  receiptFooter?: string | null;
  colorTheme?: string | null;
};

export type ApiError = {
  message?: string | string[];
  error?: string;
  statusCode?: number;
};

export const defaultBranding: BrandingConfig = {
  companyName: "JP Amota Medical Waste",
  systemName: "JPMWOMS",
  tagline: "Healthcare waste operations and compliance command center",
  primaryLogo: null,
  secondaryLogo: null,
  governmentLogo: null,
  partnerLogo: null,
  adminHeroImage: null,
  clientHeroImage: null,
  invoiceTemplateUrl: null,
  receiptTemplateUrl: null,
  digitalSignature: null,
  invoiceFooter: null,
  receiptFooter: null,
  colorTheme: null,
};

export function loadSession(): Session | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(ADMIN_SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Session;
    if (parsed.expiresAt <= Date.now()) {
      clearSession();
      return null;
    }
    persistSessionCookie(parsed.accessToken, parsed.expiresAt);
    return parsed;
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession(session: Session) {
  window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  persistSessionCookie(session.accessToken, session.expiresAt);
}

export function clearSession() {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    clearSessionCookie();
  }
}

export function loadThemeMode(userId?: string | null): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }

  const key = themeStorageKey(userId);
  const stored = window.localStorage.getItem(key);
  return stored === "dark" ? "dark" : "light";
}

export function saveThemeMode(mode: ThemeMode, userId?: string | null) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(themeStorageKey(userId), mode);
  window.localStorage.setItem(THEME_MODE_KEY, mode);
}

export function applyThemeMode(mode: ThemeMode) {
  if (typeof document === "undefined") {
    return;
  }

  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme = mode;
}

function themeStorageKey(userId?: string | null) {
  return userId ? `${THEME_MODE_KEY}:${userId}` : THEME_MODE_KEY;
}

export function loadBranding(): BrandingConfig {
  if (typeof window === "undefined") {
    return defaultBranding;
  }

  const raw = window.localStorage.getItem(BRANDING_CACHE_KEY);
  if (!raw) {
    return defaultBranding;
  }

  try {
    return normalizeBrandingAssetUrls({
      ...defaultBranding,
      ...(JSON.parse(raw) as Partial<BrandingConfig>),
    });
  } catch {
    return defaultBranding;
  }
}

export function saveBranding(branding: BrandingConfig) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    BRANDING_CACHE_KEY,
    JSON.stringify(normalizeBrandingAssetUrls(branding)),
  );
  window.dispatchEvent(new Event("jpmwoms-branding-update"));
}

export function buildBrandingFromSettings(
  settings?: {
    companyName?: string | null;
    systemName?: string | null;
    tagline?: string | null;
    mainLogo?: string | null;
    secondaryLogo?: string | null;
    tertiaryLogo?: string | null;
    invoiceLogo?: string | null;
    reportLogo?: string | null;
    adminHeroImage?: string | null;
    clientHeroImage?: string | null;
    invoiceTemplateUrl?: string | null;
    receiptTemplateUrl?: string | null;
    digitalSignature?: string | null;
    invoiceFooter?: string | null;
    receiptFooter?: string | null;
    colorTheme?: string | null;
  } | null,
  overrides?: Partial<BrandingConfig>,
): BrandingConfig {
  return normalizeBrandingAssetUrls({
    ...defaultBranding,
    companyName: settings?.companyName || overrides?.companyName || defaultBranding.companyName,
    systemName: settings?.systemName || overrides?.systemName || defaultBranding.systemName,
    tagline: settings?.tagline || overrides?.tagline || defaultBranding.tagline,
    primaryLogo: settings?.mainLogo || overrides?.primaryLogo || null,
    secondaryLogo: settings?.secondaryLogo || overrides?.secondaryLogo || settings?.invoiceLogo || null,
    governmentLogo: settings?.tertiaryLogo || overrides?.governmentLogo || null,
    partnerLogo: overrides?.partnerLogo || settings?.reportLogo || null,
    adminHeroImage: settings?.adminHeroImage || overrides?.adminHeroImage || null,
    clientHeroImage: settings?.clientHeroImage || overrides?.clientHeroImage || null,
    invoiceTemplateUrl:
      settings?.invoiceTemplateUrl || overrides?.invoiceTemplateUrl || null,
    receiptTemplateUrl:
      settings?.receiptTemplateUrl || overrides?.receiptTemplateUrl || null,
    digitalSignature:
      settings?.digitalSignature || overrides?.digitalSignature || null,
    invoiceFooter: settings?.invoiceFooter || overrides?.invoiceFooter || null,
    receiptFooter: settings?.receiptFooter || overrides?.receiptFooter || null,
    colorTheme: settings?.colorTheme || overrides?.colorTheme || null,
  });
}

export function getExpiryMs(rememberMe: boolean) {
  return rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
}

export function getRoleLanding(role: Role) {
  switch (role) {
    case "SUPER_ADMIN":
      return "/admin/dashboard";
    case "OPERATIONS_MANAGER":
      return "/admin/dashboard";
    case "CLIENT_SERVICE_OFFICER":
      return "/admin/dashboard";
    case "ACCOUNTANT":
      return "/admin/dashboard";
    case "DRIVER":
      return "/admin/dashboard";
    default:
      return "/admin/dashboard";
  }
}

export function getUserPermissions(session?: Session | null) {
  return new Set(session?.user.permissions ?? []);
}

export function hasPermission(
  session: Session | null | undefined,
  permission: PermissionCode,
) {
  return getUserPermissions(session).has(permission);
}

export function hasEveryPermission(
  session: Session | null | undefined,
  permissions: PermissionCode[],
) {
  const granted = getUserPermissions(session);
  return permissions.every((permission) => granted.has(permission));
}

export function hasAnyPermission(
  session: Session | null | undefined,
  permissions: PermissionCode[],
) {
  if (!permissions.length) {
    return true;
  }

  if (!Array.isArray(session?.user.permissions)) {
    return true;
  }

  const granted = getUserPermissions(session);
  return permissions.some((permission) => granted.has(permission));
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  token?: string,
): Promise<T> {
  const requestPath = normalizeApiPath(path);
  let response: Response;

  try {
    response = await fetch(buildApiUrl(requestPath), {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(buildNetworkErrorMessage(requestPath));
  }

  const payload = (await safeJson(response)) as ApiError | T | null;
  if (!response.ok) {
    throw new Error(extractApiErrorMessage(payload as ApiError | null, response.status));
  }

  return payload as T;
}

async function safeJson(response: Response) {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return {
      message:
        response.ok
          ? "The server returned an unreadable response."
          : "The server returned an unexpected error response.",
    };
  }
}

function buildApiUrl(path: string) {
  if (typeof window !== "undefined") {
    return `${API_PROXY_PREFIX}${path}`;
  }

  return `${API_BASE_URL}${path}`;
}

export function buildPortalAssetUrl(path?: string | null) {
  if (!path) {
    return "";
  }

  if (/^(https?:|data:|blob:)/i.test(path)) {
    return path;
  }

  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized.startsWith(API_PROXY_PREFIX)) {
    return normalized;
  }

  if (normalized.startsWith("/documents/")) {
    return `${API_PROXY_PREFIX}${normalized}`;
  }

  return normalized;
}

function normalizeApiPath(path: string) {
  return path.startsWith("/") ? path : `/${path}`;
}

function extractApiErrorMessage(payload: ApiError | null, status: number) {
  const message = Array.isArray(payload?.message)
    ? payload.message.join(", ")
    : payload?.message || payload?.error;

  if (message) {
    return message;
  }

  if (status >= 500) {
    return "The server is temporarily unavailable. Please try again shortly.";
  }

  if (status === 404) {
    return "The requested API endpoint could not be reached.";
  }

  return "Request failed.";
}

function buildNetworkErrorMessage(path: string) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "You appear to be offline. Check your internet connection and try again.";
  }

  if (path.startsWith("/auth/login")) {
    return "Unable to reach the sign-in service right now. Confirm the backend is running and try again.";
  }

  return "Unable to reach the server right now. Please try again shortly.";
}

function normalizeBrandingAssetUrls(branding: BrandingConfig): BrandingConfig {
  return {
    ...branding,
    primaryLogo: buildPortalAssetUrl(branding.primaryLogo),
    secondaryLogo: buildPortalAssetUrl(branding.secondaryLogo),
    governmentLogo: buildPortalAssetUrl(branding.governmentLogo),
    partnerLogo: buildPortalAssetUrl(branding.partnerLogo),
    adminHeroImage: buildPortalAssetUrl(branding.adminHeroImage),
    clientHeroImage: buildPortalAssetUrl(branding.clientHeroImage),
    invoiceTemplateUrl: buildPortalAssetUrl(branding.invoiceTemplateUrl),
    receiptTemplateUrl: buildPortalAssetUrl(branding.receiptTemplateUrl),
    digitalSignature: buildPortalAssetUrl(branding.digitalSignature),
  };
}

function persistSessionCookie(accessToken: string, expiresAt: number) {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = [
    `${SESSION_TOKEN_COOKIE}=${encodeURIComponent(accessToken)}`,
    "Path=/",
    `Expires=${new Date(expiresAt).toUTCString()}`,
    "SameSite=Lax",
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "Secure"
      : "",
  ]
    .filter(Boolean)
    .join("; ");
}

function clearSessionCookie() {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = [
    `${SESSION_TOKEN_COOKIE}=`,
    "Path=/",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "SameSite=Lax",
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "Secure"
      : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function formatDateTime(value?: string | Date | null) {
  if (!value) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
}

export function formatDate(value?: string | Date | null) {
  if (!value) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
}

export function formatCurrency(value?: number | string | null) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatNumber(value?: number | string | null) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-NG", {
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export async function filesToDataUrls(fileList: FileList | null) {
  if (!fileList?.length) {
    return [] as string[];
  }

  const files = Array.from(fileList);
  return Promise.all(
    files.map(
      (file) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => reject(new Error(`Failed to read ${file.name}.`));
          reader.readAsDataURL(file);
        }),
    ),
  );
}

export function canManageFacilities(role: Role) {
  return ["SUPER_ADMIN", "OPERATIONS_MANAGER", "CLIENT_SERVICE_OFFICER"].includes(
    role,
  );
}

export function canManageCollections(role: Role) {
  return [
    "SUPER_ADMIN",
    "OPERATIONS_MANAGER",
    "CLIENT_SERVICE_OFFICER",
    "DRIVER",
  ].includes(role);
}

export function canManageFinance(role: Role) {
  return ["SUPER_ADMIN", "ACCOUNTANT", "CLIENT_SERVICE_OFFICER"].includes(role);
}

export function canReviewApprovals(role: Role) {
  return role === "SUPER_ADMIN";
}

export function canManageOnboarding(role: Role) {
  return [
    "SUPER_ADMIN",
    "OPERATIONS_MANAGER",
    "CLIENT_SERVICE_OFFICER",
  ].includes(role);
}

export function canManageSettings(role: Role) {
  return role === "SUPER_ADMIN";
}
