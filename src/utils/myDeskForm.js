/**
 * My desk settings form mapping.
 * DND is stored as a cfim sentinel equal to the desk shortuid or pkey;
 * empty Cell phone forces Cell twin OFF.
 */

/**
 * @param {unknown} value
 * @param {{ shortuid?: unknown, pkey?: unknown }|null|undefined} desk
 * @returns {boolean}
 */
export function isMyDeskDndSentinel(value, desk) {
  const v = String(value ?? '').trim()
  if (!v || !desk) return false
  return v === String(desk.shortuid || '') || v === String(desk.pkey || '')
}

/**
 * @param {object|null|undefined} payload GET/PUT my-desk response
 * @returns {{
 *   cfim: string,
 *   cfbs: string,
 *   ringdelay: string,
 *   dnd: boolean,
 *   cellphone: string,
 *   celltwin: string,
 *   vmailfwd: string
 * }}
 */
export function applyMyDeskForm(payload) {
  const desk = payload?.desk
  const dnd = Boolean(payload?.dnd)
  const nextCfim = payload?.cfim ?? ''
  const cellphone = payload?.cellphone ?? ''
  return {
    cfim: dnd || isMyDeskDndSentinel(nextCfim, desk) ? '' : String(nextCfim),
    cfbs: payload?.cfbs ?? '',
    ringdelay: payload?.ringdelay != null ? String(payload.ringdelay) : '',
    dnd,
    cellphone,
    celltwin: String(cellphone).trim() ? payload?.celltwin || 'OFF' : 'OFF',
    vmailfwd: payload?.vmailfwd ?? ''
  }
}

/**
 * @param {{
 *   dnd: boolean,
 *   cfim: string,
 *   cfbs: string,
 *   ringdelay: string,
 *   cellphone: string,
 *   celltwin: string,
 *   vmailfwd: string
 * }} form
 * @param {{ shortuid?: unknown, pkey?: unknown }|null|undefined} desk
 * @returns {Record<string, unknown>}
 */
export function myDeskSaveBody(form, desk) {
  const cellphone = String(form?.cellphone ?? '').trim()
  const body = {
    dnd: Boolean(form?.dnd),
    cfbs: String(form?.cfbs ?? '').trim() || null,
    ringdelay: form?.ringdelay === '' ? null : Number.parseInt(form?.ringdelay, 10),
    cellphone: cellphone || null,
    celltwin: cellphone ? form?.celltwin : 'OFF',
    vmailfwd: String(form?.vmailfwd ?? '').trim() || null
  }
  if (!body.dnd) {
    const nextCfim = String(form?.cfim ?? '').trim()
    body.cfim = !nextCfim || isMyDeskDndSentinel(nextCfim, desk) ? null : nextCfim
  }
  return body
}
