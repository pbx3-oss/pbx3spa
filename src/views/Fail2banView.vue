<script setup>
import { ref, computed, onMounted } from 'vue'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import FieldHelpIcon from '@/components/FieldHelpIcon.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import {
  FAIL2BAN_ASTERISK_JAIL_HELP,
  FAIL2BAN_WHITELIST_HELP
} from '@/constants/helpPkeys'

const toast = useToastStore()
const loading = ref(true)
const error = ref('')
const busy = ref(false)
const hydrating = ref(false)

const serviceRunning = ref(false)
const fleet = ref(false)
const asteriskJail = ref('NO')
const jails = ref([])
const banned = ref([])
const whitelist = ref([])
const ignoreip = ref([])

const unbanIp = ref('')
const whitelistIp = ref('')

const fleetEnableConfirm = ref(false)
const pendingEnable = ref(false)

const asteriskHint = computed(() => {
  if (fleet.value) {
    return 'Fleet SIP is SBC-only. Leave this off unless this home accepts SIP from sources other than the SBC.'
  }
  return 'Solo / direct SIP should turn this on so failed REGISTER and INVITE sources can be banned.'
})

function applyPayload(data) {
  hydrating.value = true
  serviceRunning.value = Boolean(data?.service_running)
  fleet.value = Boolean(data?.fleet)
  asteriskJail.value = data?.asterisk_jail_enabled ? 'YES' : 'NO'
  jails.value = Array.isArray(data?.jails) ? data.jails : []
  banned.value = Array.isArray(data?.banned) ? data.banned : []
  whitelist.value = Array.isArray(data?.whitelist) ? data.whitelist : []
  ignoreip.value = Array.isArray(data?.ignoreip) ? data.ignoreip : []
  hydrating.value = false
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await getApiClient().get('fail2ban')
    applyPayload(data)
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load Fail2ban status')
  } finally {
    loading.value = false
  }
}

async function runAction(fn, okMessage) {
  busy.value = true
  error.value = ''
  try {
    const data = await fn()
    applyPayload(data)
    if (okMessage) toast.show(okMessage)
  } catch (err) {
    error.value = firstErrorMessage(err, 'Fail2ban action failed')
    toast.show(error.value, 'error')
    await load()
  } finally {
    busy.value = false
  }
}

async function setAsteriskJail(enabled) {
  await runAction(
    () => getApiClient().put('fail2ban/jails/asterisk', { enabled }),
    enabled ? 'Asterisk jail enabled' : 'Asterisk jail disabled'
  )
}

function onAsteriskToggle(val) {
  if (hydrating.value || busy.value) return
  const enabled = val === 'YES'
  if (enabled && fleet.value) {
    pendingEnable.value = true
    fleetEnableConfirm.value = true
    asteriskJail.value = 'NO'
    return
  }
  asteriskJail.value = enabled ? 'YES' : 'NO'
  void setAsteriskJail(enabled)
}

function cancelFleetEnable() {
  fleetEnableConfirm.value = false
  pendingEnable.value = false
  asteriskJail.value = 'NO'
}

async function confirmFleetEnable() {
  fleetEnableConfirm.value = false
  pendingEnable.value = false
  asteriskJail.value = 'YES'
  await setAsteriskJail(true)
}

async function unban(ip) {
  const target = String(ip || '').trim()
  if (!target) return
  await runAction(
    () => getApiClient().post('fail2ban/unban', { ip: target }),
    `Unbanned ${target}`
  )
  unbanIp.value = ''
}

async function addWhitelist() {
  const ip = whitelistIp.value.trim()
  if (!ip) return
  await runAction(
    () => getApiClient().post('fail2ban/whitelist', { ip }),
    `Whitelisted ${ip}`
  )
  whitelistIp.value = ''
}

async function removeWhitelist(ip) {
  await runAction(
    () => getApiClient().post('fail2ban/whitelist/remove', { ip }),
    `Removed ${ip}`
  )
}

onMounted(load)
</script>

<template>
  <div class="fail2ban-view">
    <h1>Fail2ban</h1>
    <p class="list-legend">
      Instance bans for SSH, API scanners, and (when enabled) Asterisk.
      Edge SIP bans stay on the SBC admin panel.
      Live log: <strong>System → Logs → fail2ban.log</strong>.
    </p>

    <p v-if="loading" class="loading">Loading Fail2ban status…</p>
    <p v-else-if="error && !jails.length" class="error">{{ error }}</p>

    <template v-else>
      <p v-if="error" class="error">{{ error }}</p>
      <p v-if="!serviceRunning" class="fail2ban-warn" role="status">
        Fail2ban is not running on this node.
      </p>
      <p v-else class="fail2ban-ok">Service: <strong>running</strong></p>

      <h2 class="detail-heading heading-with-help">
        <span>Asterisk jail</span>
        <FieldHelpIcon :pkey="FAIL2BAN_ASTERISK_JAIL_HELP" />
      </h2>
      <p v-if="fleet" class="fail2ban-warn" role="status">
        This is a fleet member. Enabling the Asterisk jail can ban SBC signalling IPs
        and break the trunk unless those addresses are whitelisted.
      </p>
      <div class="form-fields">
        <FormToggle
          id="fail2ban-asterisk-jail"
          :model-value="asteriskJail"
          label="Ban failed SIP authentication"
          yes-value="YES"
          no-value="NO"
          :hint="asteriskHint"
          hide-help
          @update:model-value="onAsteriskToggle"
        />
      </div>

      <h2 class="detail-heading">Jails</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Jail</th>
              <th>Enabled</th>
              <th>Failed</th>
              <th>Banned</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="jails.length === 0">
              <td colspan="4">No jail status</td>
            </tr>
            <tr v-for="j in jails" :key="j.name">
              <td>{{ j.name }}</td>
              <td>{{ j.enabled ? 'Yes' : 'No' }}</td>
              <td>{{ j.currently_failed ?? 0 }}</td>
              <td>{{ j.currently_banned ?? 0 }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="detail-heading">Currently banned</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>IP</th>
              <th>Jails</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="banned.length === 0">
              <td colspan="3">No banned IPs</td>
            </tr>
            <tr v-for="row in banned" :key="row.ip">
              <td>{{ row.ip }}</td>
              <td>{{ (row.jails || []).join(', ') }}</td>
              <td>
                <button
                  type="button"
                  class="action-unban"
                  :disabled="busy"
                  @click="unban(row.ip)"
                >
                  Unban
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <form class="inline-form" @submit.prevent="unban(unbanIp)">
        <FormField
          id="fail2ban-unban-ip"
          v-model="unbanIp"
          label="Unban IPv4"
          type="text"
          placeholder="203.0.113.10"
          hide-help
        />
        <button type="submit" :disabled="busy || !unbanIp.trim()">Unban</button>
      </form>

      <h2 class="detail-heading heading-with-help">
        <span>Whitelist</span>
        <FieldHelpIcon :pkey="FAIL2BAN_WHITELIST_HELP" />
      </h2>
      <p class="list-legend">
        Always ignored: {{ ignoreip.length ? ignoreip.join(', ') : 'localhost, LAN, multicast' }}.
      </p>
      <ul v-if="whitelist.length" class="whitelist">
        <li v-for="ip in whitelist" :key="ip">
          <span>{{ ip }}</span>
          <button type="button" class="action-unban" :disabled="busy" @click="removeWhitelist(ip)">
            Remove
          </button>
        </li>
      </ul>
      <p v-else class="list-legend">No extra whitelist entries.</p>
      <form class="inline-form" @submit.prevent="addWhitelist">
        <FormField
          id="fail2ban-whitelist-ip"
          v-model="whitelistIp"
          label="Add IPv4 or CIDR"
          type="text"
          placeholder="203.0.113.10 or 10.0.0.0/8"
          :help-pkey="FAIL2BAN_WHITELIST_HELP"
        />
        <button type="submit" :disabled="busy || !whitelistIp.trim()">Add</button>
      </form>

      <div class="fail2ban-actions">
        <button type="button" :disabled="busy" @click="load">Refresh</button>
      </div>
    </template>

    <ConfirmModal
      :show="fleetEnableConfirm"
      title="Enable Asterisk jail on a fleet member?"
      body-text="Fleet homes normally leave this jail off because SIP arrives only from the SBC. Enable it only if this node accepts SIP from other sources, and whitelist the SBC addresses first."
      confirm-label="Enable jail"
      cancel-label="Keep off"
      :loading="busy && pendingEnable"
      @cancel="cancelFleetEnable"
      @confirm="confirmFleetEnable"
    />
  </div>
</template>

<style scoped>
.fail2ban-view {
  max-width: 52rem;
}
.list-legend {
  color: #64748b;
  margin: 0 0 1rem;
}
.heading-with-help {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.detail-heading {
  margin: 1.25rem 0 0.75rem;
}
.fail2ban-warn {
  background: #fff7ed;
  border: 1px solid #fdba74;
  color: #9a3412;
  padding: 0.75rem 1rem;
  border-radius: 0.375rem;
  margin: 0 0 1rem;
}
.fail2ban-ok {
  color: #334155;
}
.table-wrap {
  overflow-x: auto;
  margin-bottom: 1rem;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
}
.data-table th,
.data-table td {
  text-align: left;
  padding: 0.4rem 0.5rem;
  border-bottom: 1px solid #e2e8f0;
}
.inline-form {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: end;
  margin: 0.75rem 0 1.25rem;
}
.inline-form button,
.fail2ban-actions button {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 0.375rem;
  padding: 0.5rem 0.9rem;
  cursor: pointer;
}
.inline-form button:disabled,
.fail2ban-actions button:disabled,
.action-unban:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.whitelist {
  list-style: none;
  padding: 0;
  margin: 0 0 0.75rem;
}
.whitelist li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.35rem 0;
  border-bottom: 1px solid #e2e8f0;
}
.action-unban {
  background: none;
  border: none;
  color: #dc2626;
  cursor: pointer;
  font: inherit;
}
.fail2ban-actions {
  margin-top: 1rem;
}
.error {
  color: #b91c1c;
}
</style>
