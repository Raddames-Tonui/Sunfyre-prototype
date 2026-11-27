import { CONFIG } from "@/utils/constants";

const SECRET = CONFIG.ENCRYPTION_TOKEN;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/**
 * secureStorage, rewritten on the browser's native Web Crypto API
 * (window.crypto.subtle)
 *
 *   - AES-256-GCM for the stored VALUE (authenticated encryption - a
 *     tampered ciphertext fails to decrypt rather than silently
 *     returning garbage).
 *   - HMAC-SHA256 for the storage KEY name, so "userProfile" never
 *     appears as plaintext in the browser's Application/Storage
 *     devtools panel - only an opaque hex digest does.
 *
 * The one real consequence of this swap: SubtleCrypto is Promise-based
 * with no synchronous escape hatch (browsers deliberately never expose
 * synchronous crypto on the main thread). Every function below is
 * therefore async, and every call site - route guards, initial React
 * state - had to be updated to await it. See AuthContext.tsx and the
 * route beforeLoad hooks for how that's handled.
 */

let cachedAesKey: Promise<CryptoKey> | null = null;
let cachedHmacKey: Promise<CryptoKey> | null = null;

function getAesKey(): Promise<CryptoKey> {
  if (!cachedAesKey) {
    cachedAesKey = crypto.subtle
        .digest("SHA-256", textEncoder.encode(SECRET))
        .then((keyMaterial) => crypto.subtle.importKey("raw", keyMaterial, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]));
  }
  return cachedAesKey;
}

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKey) {
    cachedHmacKey = crypto.subtle.importKey(
        "raw",
        textEncoder.encode(SECRET),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
    );
  }
  return cachedHmacKey;
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
}

/** Deterministic HMAC of the storage key name - same key always hashes to the same digest. */
async function hashKey(key: string): Promise<string> {
  const hmacKey = await getHmacKey();
  const signature = await crypto.subtle.sign("HMAC", hmacKey, textEncoder.encode(key));
  return bufferToHex(signature);
}

/** AES-GCM encrypt with a fresh random 12-byte IV per call, stored alongside the ciphertext. */
async function encryptValue(value: unknown): Promise<string> {
  const aesKey = await getAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = textEncoder.encode(JSON.stringify(value));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plaintext);

  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return bufferToBase64(combined);
}

async function decryptValue<T>(payload: string): Promise<T | null> {
  try {
    const aesKey = await getAesKey();
    const combined = base64ToBytes(payload);
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);
    const plaintextBuffer = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, ciphertext);
    return JSON.parse(textDecoder.decode(plaintextBuffer)) as T;
  } catch {
    // Wrong key, corrupted payload, or tampered ciphertext - GCM's auth
    // tag check fails closed here rather than returning garbage data.
    return null;
  }
}

type Backend = "local" | "session";
const backendOf = (b: Backend) => (b === "local" ? localStorage : sessionStorage);

export const secureStorage = {
  async set(key: string, value: unknown, backend: Backend = "local"): Promise<void> {
    try {
      const hashedKey = await hashKey(key);
      const encrypted = await encryptValue(value);
      backendOf(backend).setItem(hashedKey, encrypted);
    } catch (e) {
      console.error(`secureStorage: failed to set "${key}"`, e);
    }
  },

  async get<T>(key: string, backend: Backend = "local"): Promise<T | null> {
    try {
      const hashedKey = await hashKey(key);
      const raw = backendOf(backend).getItem(hashedKey);
      if (!raw) return null;
      const value = await decryptValue<T>(raw);
      if (value === null) backendOf(backend).removeItem(hashedKey);
      return value;
    } catch {
      return null;
    }
  },

  async remove(key: string, backend: Backend = "local"): Promise<void> {
    const hashedKey = await hashKey(key);
    backendOf(backend).removeItem(hashedKey);
  },

  async has(key: string, backend: Backend = "local"): Promise<boolean> {
    const hashedKey = await hashKey(key);
    return backendOf(backend).getItem(hashedKey) !== null;
  },
};


export interface UserProfile {
  user_id: number;
  user_uuid?: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  initials?: string | null;
  email: string;
  phone_primary?: string | null;
  avatar_url?: string | null;
  user_type: "SUPER_ADMIN" | "ADMIN" | "STANDARD" | "SERVICE" | "EXTERNAL" | "GUEST";
  status?: string;
  must_change_password?: boolean;
  password_expires_at?: string | null;
  mfa_enabled?: boolean;
  mfa_method?: "TOTP" | "EMAIL" | "SMS" | "NONE" | null;
  timezone?: string | null;
  timezone_source?: "AUTO" | "USER";
  time_format?: "12H" | "24H" | null;
  company_time_zone?: string | null;
  /** IANA zone every timestamp should be displayed in (user, else company, else UTC). */
  effective_time_zone: string;
  locale?: string;
  language?: string;
  theme?: "LIGHT" | "DARK" | "SYSTEM";
  permissions: string[];
  product_codes: string[];
}

export interface Product {
  product_id: number;
  product_code: string;
  product_name: string;
  product_icon_url?: string | null;
  product_color?: string | null;
  base_url?: string | null;
  license_status?: "VALID" | "GRACE" | "EXPIRED" | "INACTIVE" | "MISSING" | "INVALID";
}

export interface SelectablePermissionSet {
  permission_set_id: number;
  role_code: string;
}

export interface EffectivePermission {
  module_code: string;
  permission_code: string;
  can_read: boolean;
  can_write: boolean;
  can_delete: boolean;
  can_admin: boolean;
}

export interface RoleCentre {
  product_id: number;
  product_code: string;
  active_permission_set_id: number | null;
  active_role_code: string | null;
  panel_ids: string[];
  dashboard_config: Record<string, unknown>;
  selectable_permission_sets: SelectablePermissionSet[];
  effective_permissions: EffectivePermission[];
  /** A SUPER_ADMIN passes by identity: show every control enabled. */
  is_super_admin: boolean;
}

export const getStoredUserProfile = (): Promise<UserProfile | null> =>
    secureStorage.get<UserProfile>("userProfile", "local");

export const setStoredUserProfile = (profile: UserProfile): Promise<void> =>
    secureStorage.set("userProfile", profile, "local");

export const clearStoredUserProfile = (): Promise<void> => secureStorage.remove("userProfile", "local");