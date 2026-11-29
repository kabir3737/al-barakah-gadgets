/** Bangladeshi phone + email validation for the checkout form. */

/** Strips spaces/dashes and converts +880 / 880 prefixes to a leading 0. */
export function normalizeBdPhone(input: string): string {
  const digits = input.replace(/[^\d]/g, '')
  if (digits.startsWith('880')) return `0${digits.slice(3)}`
  return digits
}

/** Valid Bangladeshi mobile: 01[3-9] followed by 8 digits (11 digits total). */
export function isValidBdPhone(input: string): boolean {
  return /^01[3-9]\d{8}$/.test(normalizeBdPhone(input))
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
}
