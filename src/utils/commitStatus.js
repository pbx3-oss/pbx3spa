import { getApiClient } from '@/api/client'

/** Dispatched after Save that marks globals.mycommit dirty so CommitButton refreshes. */
export const COMMIT_STATUS_REFRESH_EVENT = 'pbx3:commit-status-refresh'

export function refreshCommitStatusUi() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COMMIT_STATUS_REFRESH_EVENT))
  }
}

async function fetchCommitDirty() {
  try {
    const response = await getApiClient().get('syscommands/commitstatus')
    return response?.dirty === true
  } catch {
    // Config-save paths should still cue Commit if status cannot be read.
    return true
  }
}

/** Success toast after a config mutation. Adds the Commit cue only when the instance is dirty. */
export async function notifyConfigSaved(toast, message) {
  const original = String(message ?? 'Saved').trim()
  refreshCommitStatusUi()
  const dirty = await fetchCommitDirty()
  if (!dirty) {
    toast.show(original)
    return
  }
  const base = original.replace(/[.]+$/, '')
  toast.show(`${base}. Commit to apply.`)
}
