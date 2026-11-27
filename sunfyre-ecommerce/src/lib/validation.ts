export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const isEmail = (v: string) => EMAIL_RE.test(v.trim())
/** Mirrors the API's password policy (8+ characters, a letter and a number). */
export const passwordProblem = (v: string): string | null =>
  v.length < 8 ? 'Password must be at least 8 characters.' : !/[A-Za-z]/.test(v) || !/\d/.test(v) ? 'Password needs a letter and a number.' : null
