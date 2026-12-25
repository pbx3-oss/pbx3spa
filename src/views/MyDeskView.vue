<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import ListLoadingState from '@/components/ListLoadingState.vue'
import NavIcon from '@/components/NavIcon.vue'
import { formatCdrCalldate } from '@/utils/formatCdrCalldate'

const toast = useToastStore()
const loading = ref(true)
const error = ref('')
const desk = ref(null)
const saving = ref(false)
const saveError = ref('')

const cfim = ref('')
const cfbs = ref('')
const ringdelay = ref('')
const dnd = ref(false)
const dndYn = computed({
  get: () => (dnd.value ? 'YES' : 'NO'),
  set: (value) => {
    dnd.value = value === 'YES'
  }
})
const cellphone = ref('')
const celltwin = ref('OFF')
const hasCellphone = computed(() => String(cellphone.value ?? '').trim() !== '')
const vmailfwd = ref('')
const pin = ref('')
const pinConfirm = ref('')
const pinError = ref('')
const pinSaving = ref(false)

const voicemail = ref([])
const vmLoading = ref(false)
const recordings = ref([])
const recLoading = ref(false)
const cdrRows = ref([])
const cdrTz = ref('UTC')
const cdrLoading = ref(false)

const clickNumber = ref('')
const clickBusy = ref(false)
const phoneBusy = ref('')

const audioSrc = ref('')
const nowPlaying = ref('')
let objectUrl = ''

const deskLabel = computed(() => {
  const d = desk.value?.desk
  if (!d) return ''
  const name = d.desc || d.cname || d.pkey || d.shortuid
  return `${name} (${d.pkey || d.shortuid})`
})

function isDndSentinel(value) {
  const d = desk.value?.desk
  const v = String(value ?? '').trim()
  if (!v || !d) return false
  return v === String(d.shortuid || '') || v === String(d.pkey || '')
}

function applyDesk(payload) {
  desk.value = payload
  const nextDnd = Boolean(payload?.dnd)
  const nextCfim = payload?.cfim ?? ''
  cfim.value = nextDnd || isDndSentinel(nextCfim) ? '' : nextCfim
  cfbs.value = payload?.cfbs ?? ''
  ringdelay.value = payload?.ringdelay != null ? String(payload.ringdelay) : ''
  dnd.value = nextDnd
  cellphone.value = payload?.cellphone ?? ''
  celltwin.value = String(cellphone.value).trim() ? payload?.celltwin || 'OFF' : 'OFF'
  vmailfwd.value = payload?.vmailfwd ?? ''
}

async function loadDesk() {
  loading.value = true
  error.value = ''
  try {
    applyDesk(await getApiClient().get('my-desk'))
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load My desk')
  } finally {
    loading.value = false
  }
}

async function saveDesk() {
  saveError.value = ''
  saving.value = true
  try {
    const body = {
      dnd: dnd.value,
      cfbs: cfbs.value.trim() || null,
      ringdelay: ringdelay.value === '' ? null : Number.parseInt(ringdelay.value, 10),
      cellphone: cellphone.value.trim() || null,
      celltwin: hasCellphone.value ? celltwin.value : 'OFF',
      vmailfwd: vmailfwd.value.trim() || null
    }
    if (!dnd.value) {
      const nextCfim = cfim.value.trim()
      body.cfim = !nextCfim || isDndSentinel(nextCfim) ? null : nextCfim
    }
    applyDesk(await getApiClient().put('my-desk', body))
    toast.show('My desk saved')
  } catch (err) {
    saveError.value = firstErrorMessage(err, 'Failed to save My desk')
  } finally {
    saving.value = false
  }
}

async function loadVoicemail() {
  if (!desk.value?.has_mailbox) {
    voicemail.value = []
    return
  }
  vmLoading.value = true
  try {
    const res = await getApiClient().get('my-desk/voicemail')
    voicemail.value = Array.isArray(res?.messages) ? res.messages : []
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Failed to load voicemail'), 'error')
  } finally {
    vmLoading.value = false
  }
}

async function playVoicemail(msg) {
  try {
    const blob = await getApiClient().getBlob(
      `my-desk/voicemail/${encodeURIComponent(msg.folder)}/${encodeURIComponent(msg.msgid)}/play`
    )
    revokeAudio()
    objectUrl = window.URL.createObjectURL(blob)
    audioSrc.value = objectUrl
    nowPlaying.value = `${msg.status === 'new' ? 'New' : 'Old'} · ${msg.callerid || msg.msgid}`
    await loadVoicemail()
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Failed to play voicemail'), 'error')
  }
}

async function downloadVoicemail(msg) {
  try {
    const blob = await getApiClient().getBlob(
      `my-desk/voicemail/${encodeURIComponent(msg.folder)}/${encodeURIComponent(msg.msgid)}/download`
    )
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${msg.msgid}.wav`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Failed to download voicemail'), 'error')
  }
}

async function deleteVoicemail(msg) {
  if (!window.confirm('Delete this voicemail message?')) return
  try {
    await getApiClient().delete(
      `my-desk/voicemail/${encodeURIComponent(msg.folder)}/${encodeURIComponent(msg.msgid)}`
    )
    toast.show('Voicemail deleted')
    await loadVoicemail()
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Failed to delete voicemail'), 'error')
  }
}

async function savePin(e) {
  e.preventDefault()
  pinError.value = ''
  if (pin.value !== pinConfirm.value) {
    pinError.value = 'PIN and confirmation do not match'
    return
  }
  pinSaving.value = true
  try {
    await getApiClient().put('my-desk/voicemail-pin', { pin: pin.value })
    toast.show('Voicemail PIN updated')
    pin.value = ''
    pinConfirm.value = ''
  } catch (err) {
    pinError.value = firstErrorMessage(err, 'Failed to change voicemail PIN')
  } finally {
    pinSaving.value = false
  }
}

async function loadRecordings() {
  recLoading.value = true
  try {
    const res = await getApiClient().get('my-desk/recordings')
    recordings.value = Array.isArray(res) ? res : []
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Failed to load recordings'), 'error')
  } finally {
    recLoading.value = false
  }
}

async function playRecording(rec) {
  try {
    const blob = await getApiClient().getBlob(`my-desk/recordings/${encodeURIComponent(rec.id)}/stream`)
    revokeAudio()
    objectUrl = window.URL.createObjectURL(blob)
    audioSrc.value = objectUrl
    nowPlaying.value = rec.filename || rec.id
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Failed to play recording'), 'error')
  }
}

async function loadCdr() {
  cdrLoading.value = true
  try {
    const res = await getApiClient().get('my-desk/cdr')
    cdrRows.value = Array.isArray(res?.rows) ? res.rows : []
    cdrTz.value = res?.timezone || 'UTC'
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Failed to load call history'), 'error')
  } finally {
    cdrLoading.value = false
  }
}

function deskPartyIds() {
  const d = desk.value?.desk
  return [d?.pkey, d?.shortuid].map((v) => String(v ?? '').trim()).filter(Boolean)
}

function dialableNumber(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return ''
  const angled = text.match(/<([^>]+)>/)
  const candidate = (angled ? angled[1] : text).replace(/[\s\-()]+/g, '')
  return /^\+?[0-9*#]{1,20}$/.test(candidate) ? candidate : ''
}

function callbackNumber(row) {
  const ids = deskPartyIds()
  const src = dialableNumber(row?.src)
  const dst = dialableNumber(row?.dst)
  const clid = dialableNumber(row?.clid)
  const srcSelf = Boolean(src) && ids.includes(src)
  const dstSelf = Boolean(dst) && ids.includes(dst)
  let next = ''
  if (dstSelf && !srcSelf) next = src || clid
  else if (srcSelf && !dstSelf) next = dst
  else if (src && !srcSelf) next = src
  else if (dst && !dstSelf) next = dst
  else next = clid
  if (!next || ids.includes(next)) return ''
  return next
}

async function placeCall(number) {
  const next = dialableNumber(number)
  if (!next) {
    toast.show('Enter a dialable number.', 'error')
    return
  }
  clickBusy.value = true
  try {
    const res = await getApiClient().post('my-desk/click-to-call', { number: next })
    toast.show(res?.message || 'Calling your desk')
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Click-to-call failed'), 'error')
  } finally {
    clickBusy.value = false
  }
}

async function clickToCall(e) {
  e.preventDefault()
  await placeCall(clickNumber.value)
}

async function callbackRow(row) {
  const number = callbackNumber(row)
  if (!number) return
  await placeCall(number)
}

async function phoneAction(kind) {
  phoneBusy.value = kind
  try {
    await getApiClient().post(`my-desk/${kind}`)
    toast.show(kind === 'reboot' ? 'Desk reboot sent' : 'Desk sync sent')
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Phone action failed'), 'error')
  } finally {
    phoneBusy.value = ''
  }
}

function revokeAudio() {
  if (objectUrl) {
    window.URL.revokeObjectURL(objectUrl)
    objectUrl = ''
  }
  audioSrc.value = ''
}

watch(dnd, (on) => {
  if (on || isDndSentinel(cfim.value)) cfim.value = ''
})

watch(cellphone, (val) => {
  if (!String(val ?? '').trim()) celltwin.value = 'OFF'
})

onMounted(async () => {
  await loadDesk()
  await Promise.all([loadVoicemail(), loadRecordings(), loadCdr()])
})

onUnmounted(revokeAudio)
</script>

<template>
  <div class="my-desk">
    <h1>My desk</h1>
    <ListLoadingState v-if="loading" message="Loading My desk…" />
    <p v-else-if="error" class="error">{{ error }}</p>

    <template v-else-if="desk">
      <p class="lede">
        {{ deskLabel }}
        <span v-if="desk.registered" class="ok">Registered</span>
        <span v-else class="warn">Not registered</span>
      </p>

      <section class="card">
        <h2>Click to call</h2>
        <form class="inline" @submit="clickToCall">
          <FormField
            id="click-number"
            v-model="clickNumber"
            label="Number"
            placeholder="Number to call"
            hide-help
          />
          <button type="submit" class="btn" :disabled="clickBusy || !desk.registered">
            {{ clickBusy ? 'Calling…' : 'Call' }}
          </button>
        </form>
        <p v-if="!desk.registered" class="hint">Your desk must be registered before click-to-call.</p>
      </section>

      <section class="card">
        <h2>Desk settings</h2>
        <form @submit.prevent="saveDesk">
          <FormToggle id="dnd" v-model="dndYn" label="Do not disturb" hide-help />
          <FormField id="cfim" v-model="cfim" label="Forward immediate" :disabled="dnd" hide-help />
          <FormField id="cfbs" v-model="cfbs" label="Forward busy / no answer" hide-help />
          <FormField id="ringdelay" v-model="ringdelay" label="Ring delay" hide-help />
          <FormField id="cellphone" v-model="cellphone" label="Cell phone" hide-help />
          <FormToggle
            v-if="hasCellphone"
            id="celltwin"
            v-model="celltwin"
            label="Cell twin"
            yes-value="ON"
            no-value="OFF"
            hide-help
          />
          <FormField id="vmailfwd" v-model="vmailfwd" label="Voicemail email" type="email" hide-help />
          <p v-if="saveError" class="error">{{ saveError }}</p>
          <div class="actions">
            <button type="submit" class="btn" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
            <button
              type="button"
              class="btn-secondary"
              :disabled="!desk.registered || phoneBusy !== ''"
              @click="phoneAction('reboot')"
            >
              {{ phoneBusy === 'reboot' ? 'Rebooting…' : 'Reboot' }}
            </button>
            <button
              type="button"
              class="btn-secondary"
              :disabled="!desk.registered || phoneBusy !== ''"
              @click="phoneAction('sync')"
            >
              {{ phoneBusy === 'sync' ? 'Syncing…' : 'Sync' }}
            </button>
          </div>
        </form>
      </section>

      <section v-if="desk.has_mailbox" class="card">
        <h2>Voicemail</h2>
        <div v-if="audioSrc" class="player">
          <span>{{ nowPlaying }}</span>
          <audio :src="audioSrc" controls autoplay />
        </div>
        <p v-if="vmLoading" class="hint">Loading voicemail…</p>
        <p v-else-if="voicemail.length === 0" class="hint">No messages.</p>
        <table v-else class="table">
          <thead>
            <tr>
              <th>Status</th>
              <th>Caller</th>
              <th>Duration</th>
              <th>Play</th>
              <th>Download</th>
              <th>Delete</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="msg in voicemail" :key="msg.id">
              <td>{{ msg.status === 'new' ? 'New' : 'Old' }}</td>
              <td>{{ msg.callerid || '—' }}</td>
              <td>{{ msg.duration || '—' }}</td>
              <td><button type="button" class="link" @click="playVoicemail(msg)">Play</button></td>
              <td>
                <button type="button" class="link" @click="downloadVoicemail(msg)">Download</button>
              </td>
              <td>
                <button type="button" class="link danger" @click="deleteVoicemail(msg)">Delete</button>
              </td>
            </tr>
          </tbody>
        </table>

        <form class="pin-form" @submit="savePin">
          <h3>Change voicemail PIN</h3>
          <FormField id="pin" v-model="pin" label="New PIN" type="password" hide-help />
          <FormField id="pinConfirm" v-model="pinConfirm" label="Confirm PIN" type="password" hide-help />
          <p v-if="pinError" class="error">{{ pinError }}</p>
          <button type="submit" class="btn" :disabled="pinSaving">
            {{ pinSaving ? 'Saving…' : 'Save PIN' }}
          </button>
        </form>
      </section>

      <section class="card">
        <h2>Recordings</h2>
        <p class="hint">Listen only. Queue recordings that never landed on this desk are hidden.</p>
        <p v-if="recLoading" class="hint">Loading recordings…</p>
        <p v-else-if="recordings.length === 0" class="hint">No recordings.</p>
        <table v-else class="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Caller</th>
              <th>Play</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="rec in recordings" :key="rec.id">
              <td>{{ rec.created_at || rec.epoch }}</td>
              <td>{{ rec.callerid || rec.filename }}</td>
              <td><button type="button" class="link" @click="playRecording(rec)">Play</button></td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="card">
        <h2>Call history</h2>
        <p v-if="cdrLoading" class="hint">Loading calls…</p>
        <p v-else-if="cdrRows.length === 0" class="hint">No calls.</p>
        <table v-else class="table">
          <thead>
            <tr>
              <th>When</th>
              <th>From</th>
              <th>To</th>
              <th>Result</th>
              <th class="callback-col"><span class="sr-only">Call back</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in cdrRows" :key="row.uniqueid || row.calldate + row.src + row.dst">
              <td>{{ formatCdrCalldate(row.calldate, cdrTz) }}</td>
              <td>{{ row.src }}</td>
              <td>{{ row.dst }}</td>
              <td>{{ row.disposition }}</td>
              <td class="callback-col">
                <button
                  v-if="callbackNumber(row)"
                  type="button"
                  class="icon-btn"
                  :disabled="clickBusy || !desk.registered"
                  :title="'Call back ' + callbackNumber(row)"
                  :aria-label="'Call back ' + callbackNumber(row)"
                  @click="callbackRow(row)"
                >
                  <NavIcon name="phone" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </div>
</template>

<style scoped>
.my-desk {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  max-width: 56rem;
}
.lede {
  margin: 0;
  color: #334155;
}
.ok {
  color: #15803d;
  margin-left: 0.5rem;
}
.warn {
  color: #b45309;
  margin-left: 0.5rem;
}
.card {
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  padding: 1rem;
}
.card h2,
.card h3 {
  margin: 0 0 0.75rem;
  font-size: 1rem;
}
.hint {
  color: #64748b;
  font-size: 0.875rem;
}
.error {
  color: #dc2626;
}
.inline,
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: flex-end;
}
.pin-form {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.25rem;
  margin-top: 1rem;
  max-width: 28rem;
}
.pin-form h3 {
  margin-bottom: 0.5rem;
}
.pin-form .btn {
  align-self: flex-start;
  margin-top: 0.25rem;
}
.btn,
.btn-secondary {
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
}
.btn {
  border: none;
  background: #2563eb;
  color: #fff;
}
.btn-secondary {
  border: 1px solid #cbd5e1;
  background: #fff;
}
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9375rem;
}
.table th,
.table td {
  text-align: left;
  padding: 0.4rem 0.5rem;
  border-bottom: 1px solid #e2e8f0;
}
.link {
  background: none;
  border: none;
  color: #2563eb;
  cursor: pointer;
  padding: 0;
}
.link.danger {
  color: #dc2626;
}
.table .callback-col {
  width: 2.5rem;
  text-align: center;
}
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  background: #fff;
  color: #2563eb;
  cursor: pointer;
}
.icon-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.player {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}
</style>
