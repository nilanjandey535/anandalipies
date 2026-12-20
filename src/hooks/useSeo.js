import { useEffect } from 'react'

/* Canonical origin — must match index.html (canonical / og:url / JSON-LD). */
export const SITE_URL = 'https://www.anandalipies.com'

const JSONLD_ATTR = 'data-page-jsonld'

/** Create or update a <meta> tag; removing it when content is empty. */
function setMeta(attribute, key, content) {
  const selector = `meta[${attribute}="${key}"]`
  const existing = document.head.querySelector(selector)
  if (!content) {
    if (existing) existing.remove()
    return
  }
  const tag = existing ?? document.createElement('meta')
  if (!existing) {
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

/** Create or update a <link> tag. */
function setLink(rel, href) {
  const tag = document.head.querySelector(`link[rel="${rel}"]`) ?? document.createElement('link')
  tag.setAttribute('rel', rel)
  tag.setAttribute('href', href)
  if (!tag.parentNode) document.head.appendChild(tag)
}

/** BreadcrumbList structured data for a sub-page (home is always item 1). */
export function breadcrumbJsonLd(name, path) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name, item: `${SITE_URL}${path}` },
    ],
  }
}

/**
 * Per-page SEO — keeps <head> in sync with the active route.
 *
 * Titles, descriptions and keywords carry both English and Bengali terms so the
 * site surfaces for searches in either language. The canonical link, Open Graph
 * and Twitter tags are updated in place, and an optional page-level JSON-LD
 * block is injected while the page is mounted.
 *
 * @param {{
 *   title: string,
 *   description?: string,
 *   keywords?: string,
 *   path?: string,
 *   type?: string,
 *   robots?: string,
 *   jsonLd?: object|null,
 * }} options
 */
export function useSeo({ title, description, keywords, path = '/', type = 'website', robots, jsonLd }) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : ''

  useEffect(() => {
    const url = `${SITE_URL}${path}`

    if (title) document.title = title

    setMeta('name', 'description', description)
    setMeta('name', 'keywords', keywords)
    if (robots) setMeta('name', 'robots', robots)

    setLink('canonical', url)

    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:type', type)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)

    let script = null
    if (jsonLdString) {
      script = document.createElement('script')
      script.type = 'application/ld+json'
      script.setAttribute(JSONLD_ATTR, 'true')
      script.textContent = jsonLdString
      document.head.appendChild(script)
    }

    return () => {
      if (script) script.remove()
    }
  }, [title, description, keywords, path, type, robots, jsonLdString])
}
