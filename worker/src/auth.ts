// Đăng nhập ATLAS: băm mật khẩu PBKDF2-SHA256 và token phiên ngẫu nhiên, dùng Web Crypto (có trên Workers và Node).

export const PBKDF2_ITER = 100000; // trần của Cloudflare Workers
export const SESSION_DAYS = 30;

const enc = new TextEncoder();

export function b64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}
export function b64url(bytes: Uint8Array): string {
  return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64(s: string): Uint8Array {
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function randomBytes(n: number): Uint8Array {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

export async function hashPassword(password: string, saltB64?: string, iter: number = PBKDF2_ITER): Promise<{ hash: string; salt: string; iter: number }> {
  const salt = saltB64 ? unb64(saltB64) : randomBytes(16);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
  return { hash: b64(new Uint8Array(bits)), salt: b64(salt), iter };
}

export function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function verifyPassword(password: string, hash: string, salt: string, iter: number): Promise<boolean> {
  const h = await hashPassword(password, salt, iter);
  return sameString(h.hash, hash);
}

export async function sha256(text: string): Promise<string> {
  return b64(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))));
}

export function newToken(): string {
  return b64url(randomBytes(32));
}

export function normEmail(x: unknown): string {
  return typeof x === 'string' ? x.trim().toLowerCase() : '';
}
export function validEmail(e: string): boolean {
  return e.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
}
export function validPassword(p: unknown): p is string {
  return typeof p === 'string' && p.length >= 8 && p.length <= 200;
}

// Giờ Việt Nam
export function vnIso(ms: number): string {
  return new Date(ms + 7 * 3600000).toISOString().replace('Z', '+07:00');
}
export function vnDay(ms: number): string {
  return new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
}
