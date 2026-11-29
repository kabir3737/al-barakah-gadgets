/**
 * Brand assets (Step 7) — the official logo and banner are the
 * original uploads and must never be replaced by accident.
 *
 * The admin branding page can set an override, but only after a
 * typed confirmation ("REPLACE") that warns the original files in
 * the project repo are the source of truth. Overrides live in
 * localStorage and can be cleared to restore the originals.
 */
import { useEffect, useState } from 'react'
import { brand } from '../styles/tokens'

const LOGO_OVERRIDE_KEY = 'abg-brand-logo-override'
const BANNER_OVERRIDE_KEY = 'abg-brand-banner-override'

export function getLogoUrl(): string {
  try {
    return localStorage.getItem(LOGO_OVERRIDE_KEY) ?? brand.logo
  } catch {
    return brand.logo
  }
}

export function getBannerUrl(): string {
  try {
    return localStorage.getItem(BANNER_OVERRIDE_KEY) ?? brand.banner
  } catch {
    return brand.banner
  }
}

export function hasBrandOverride(): boolean {
  try {
    return Boolean(localStorage.getItem(LOGO_OVERRIDE_KEY) || localStorage.getItem(BANNER_OVERRIDE_KEY))
  } catch {
    return false
  }
}

export function setLogoOverride(dataUrl: string): void {
  try {
    localStorage.setItem(LOGO_OVERRIDE_KEY, dataUrl)
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('abg-brand-change'))
}

export function setBannerOverride(dataUrl: string): void {
  try {
    localStorage.setItem(BANNER_OVERRIDE_KEY, dataUrl)
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('abg-brand-change'))
}

export function clearBrandOverrides(): void {
  try {
    localStorage.removeItem(LOGO_OVERRIDE_KEY)
    localStorage.removeItem(BANNER_OVERRIDE_KEY)
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('abg-brand-change'))
}

/** Live brand assets — re-reads when an admin changes an override. */
export function useBrandAssets(): { logo: string; banner: string } {
  const [assets, setAssets] = useState({ logo: getLogoUrl(), banner: getBannerUrl() })
  useEffect(() => {
    const handler = () => setAssets({ logo: getLogoUrl(), banner: getBannerUrl() })
    window.addEventListener('abg-brand-change', handler)
    return () => window.removeEventListener('abg-brand-change', handler)
  }, [])
  return assets
}
