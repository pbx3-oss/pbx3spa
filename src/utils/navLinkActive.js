/**
 * Normalize a nav or route path for prefix matching.
 * @param {string|undefined|null} path
 */
export function normalizeNavPath(path) {
  const raw = String(path || '')
    .split('?')[0]
    .split('#')[0]
  if (!raw || raw === '/') return '/'
  return raw.replace(/\/+$/, '') || '/'
}

/**
 * Keep the sidebar item current on its list route and nested create/detail routes.
 * Home (`/`) stays exact so it does not match every panel.
 * @param {string} linkTo
 * @param {string} currentPath
 */
export function isNavLinkActive(linkTo, currentPath) {
  const link = normalizeNavPath(linkTo)
  const path = normalizeNavPath(currentPath)
  if (link === '/') return path === '/'
  return path === link || path.startsWith(`${link}/`)
}
