import { useEffect } from 'react'

/**
 * SEO helpers (Step 10, QA).
 * Every page gets a unique title + meta description. Open Graph,
 * canonical and JSON-LD structured data live in the <Seo> component
 * on the pages where they matter most (Home, Shop, ProductDetail).
 * Canonical / og:url are built from the live URL at runtime, so the
 * site works on any host (GitHub Pages included) with no hardcoded
 * domain.
 */

const SITE_NAME = 'Al-Barakah Gadgets'

export function fullTitle(pageTitle: string): string {
  return `${pageTitle} | ${SITE_NAME}`
}

function ensureMeta(attr: 'name' | 'property', key: string, content: string) {
  const selector = `meta[${attr}="${key}"]`
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function ensureLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

export function setJsonLd(id: string, data: Record<string, unknown>) {
  let el = document.head.querySelector<HTMLScriptElement>(`script[data-jsonld="${id}"]`)
  if (!el) {
    el = document.createElement('script')
    el.type = 'application/ld+json'
    el.setAttribute('data-jsonld', id)
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify(data)
}

export function removeJsonLd(id: string) {
  document.head.querySelector(`script[data-jsonld="${id}"]`)?.remove()
}

/** Lightweight per-page title + description (no OG / JSON-LD). */
export function usePageMeta(pageTitle: string, description: string) {
  useEffect(() => {
    document.title = fullTitle(pageTitle)
    ensureMeta('name', 'description', description)
  }, [pageTitle, description])
}

export interface SeoProps {
  title: string
  description: string
  /** Open Graph type: website | product | article … */
  ogType?: string
  /** Relative path to the share image, e.g. './assets/banner.png'. */
  ogImage?: string
  /** JSON-LD structured data (Product, Organization …). */
  jsonLd?: { id: string; data: Record<string, unknown> }
}

/**
 * Full SEO for a page: title, description, canonical, Open Graph
 * and optional JSON-LD. Values come from the page itself, so every
 * product page is unique.
 */
export function Seo({ title, description, ogType = 'website', ogImage, jsonLd }: SeoProps) {
  useEffect(() => {
    document.title = fullTitle(title)
    const url = window.location.href.split('#')[0] + window.location.hash
    ensureMeta('name', 'description', description)
    ensureMeta('property', 'og:title', fullTitle(title))
    ensureMeta('property', 'og:description', description)
    ensureMeta('property', 'og:type', ogType)
    ensureMeta('property', 'og:site_name', SITE_NAME)
    ensureMeta('property', 'og:url', url)
    if (ogImage) {
      ensureMeta('property', 'og:image', new URL(ogImage, window.location.href).href)
    }
    ensureLink('canonical', url)
    if (jsonLd) setJsonLd(jsonLd.id, jsonLd.data)
    return () => {
      if (jsonLd) removeJsonLd(jsonLd.id)
    }
  }, [title, description, ogType, ogImage, jsonLd])
  return null
}
