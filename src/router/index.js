import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AppLayout from '../layouts/AppLayout.vue'
import LoginView from '../views/LoginView.vue'
import TenantsListView from '../views/TenantsListView.vue'
import TenantDetailView from '../views/TenantDetailView.vue'
import TenantCreateView from '../views/TenantCreateView.vue'
import ExtensionsListView from '../views/ExtensionsListView.vue'
import ExtensionCreateView from '../views/ExtensionCreateView.vue'
import ExtensionDetailView from '../views/ExtensionDetailView.vue'
import TrunksListView from '../views/TrunksListView.vue'
import TrunkCreateView from '../views/TrunkCreateView.vue'
import TrunkDetailView from '../views/TrunkDetailView.vue'
import QueuesListView from '../views/QueuesListView.vue'
import QueueCreateView from '../views/QueueCreateView.vue'
import QueueDetailView from '../views/QueueDetailView.vue'
import ConferencesListView from '../views/ConferencesListView.vue'
import ConferenceCreateView from '../views/ConferenceCreateView.vue'
import ConferenceDetailView from '../views/ConferenceDetailView.vue'
import ClassOfServiceListView from '../views/ClassOfServiceListView.vue'
import ClassOfServiceCreateView from '../views/ClassOfServiceCreateView.vue'
import ClassOfServiceDetailView from '../views/ClassOfServiceDetailView.vue'
import CosProfilesListView from '../views/CosProfilesListView.vue'
import CosProfileCreateView from '../views/CosProfileCreateView.vue'
import CosProfileDetailView from '../views/CosProfileDetailView.vue'
import DayTimersListView from '../views/DayTimersListView.vue'
import DayTimerCreateView from '../views/DayTimerCreateView.vue'
import DayTimerDetailView from '../views/DayTimerDetailView.vue'
import RouteProfilesListView from '../views/RouteProfilesListView.vue'
import RouteProfileCreateView from '../views/RouteProfileCreateView.vue'
import RouteProfileDetailView from '../views/RouteProfileDetailView.vue'
import HolidayTimersListView from '../views/HolidayTimersListView.vue'
import HolidayTimerCreateView from '../views/HolidayTimerCreateView.vue'
import HolidayTimerDetailView from '../views/HolidayTimerDetailView.vue'
import GreetingsListView from '../views/GreetingsListView.vue'
import GreetingCreateView from '../views/GreetingCreateView.vue'
import GreetingDetailView from '../views/GreetingDetailView.vue'
import AgentsListView from '../views/AgentsListView.vue'
import AgentCreateView from '../views/AgentCreateView.vue'
import AgentDetailView from '../views/AgentDetailView.vue'
import RoutesListView from '../views/RoutesListView.vue'
import FleetLayout from '../layouts/FleetLayout.vue'
import FleetTenantsView from '../views/FleetTenantsView.vue'
import FleetInstancesView from '../views/FleetInstancesView.vue'
import FleetSiteGroupsView from '../views/FleetSiteGroupsView.vue'
import FleetSiteGroupDetailView from '../views/FleetSiteGroupDetailView.vue'
import FleetJobsView from '../views/FleetJobsView.vue'
import FleetReconcileView from '../views/FleetReconcileView.vue'
import FleetDidsView from '../views/FleetDidsView.vue'
import FleetUsersView from '../views/FleetUsersView.vue'
import FleetAccountSecurityView from '../views/FleetAccountSecurityView.vue'
import FleetEdgeView from '../views/FleetEdgeView.vue'
import FleetVelocityPolicyView from '../views/FleetVelocityPolicyView.vue'
import FleetTenantMoveWizardView from '../views/FleetTenantMoveWizardView.vue'
import FleetTenantMoveJobView from '../views/FleetTenantMoveJobView.vue'
import FleetTenantDeleteJobView from '../views/FleetTenantDeleteJobView.vue'
import { useFleetModeStore } from '@/stores/fleetMode'
import { isFleetGatekeeperEnabled } from '@/config/fleetGatekeeper'
import RouteCreateView from '../views/RouteCreateView.vue'
import RouteDetailView from '../views/RouteDetailView.vue'
import CustomAppsListView from '../views/CustomAppsListView.vue'
import CustomAppCreateView from '../views/CustomAppCreateView.vue'
import CustomAppDetailView from '../views/CustomAppDetailView.vue'
import DialAliasesListView from '../views/DialAliasesListView.vue'
import DialAliasCreateView from '../views/DialAliasCreateView.vue'
import DialAliasDetailView from '../views/DialAliasDetailView.vue'
import HelpMessagesListView from '../views/HelpMessagesListView.vue'
import HelpMessageCreateView from '../views/HelpMessageCreateView.vue'
import HelpMessageDetailView from '../views/HelpMessageDetailView.vue'
import IvrsListView from '../views/IvrsListView.vue'
import IvrCreateView from '../views/IvrCreateView.vue'
import IvrDetailView from '../views/IvrDetailView.vue'
import InboundRoutesListView from '../views/InboundRoutesListView.vue'
import InboundRouteCreateView from '../views/InboundRouteCreateView.vue'
import InboundRouteDetailView from '../views/InboundRouteDetailView.vue'
import ClidBlocksListView from '../views/ClidBlocksListView.vue'
import ClidBlockCreateView from '../views/ClidBlockCreateView.vue'
import ClidBlockDetailView from '../views/ClidBlockDetailView.vue'
import ProvisionStreamsListView from '../views/ProvisionStreamsListView.vue'
import ProvisionStreamCreateView from '../views/ProvisionStreamCreateView.vue'
import ProvisionStreamDetailView from '../views/ProvisionStreamDetailView.vue'
import SupportLineTestView from '../views/SupportLineTestView.vue'
import SysglobalsEditView from '../views/SysglobalsEditView.vue'
import FirewallView from '../views/FirewallView.vue'
import Fail2banView from '../views/Fail2banView.vue'
import FactoryResetView from '../views/FactoryResetView.vue'
import BackupView from '../views/BackupView.vue'
import SnapshotsView from '../views/SnapshotsView.vue'
import CertificatesView from '../views/CertificatesView.vue'
import NetworkView from '../views/NetworkView.vue'
import AsteriskFilesListView from '../views/AsteriskFilesListView.vue'
import AsteriskFileDetailView from '../views/AsteriskFileDetailView.vue'
import LogsListView from '../views/LogsListView.vue'
import RecordingsListView from '../views/RecordingsListView.vue'
import CdrListView from '../views/CdrListView.vue'
import DashboardView from '../views/DashboardView.vue'
import MyDeskView from '../views/MyDeskView.vue'
import NoAccessView from '../views/NoAccessView.vue'
import UsersListView from '../views/UsersListView.vue'
import UserCreateView from '../views/UserCreateView.vue'
import UserEditView from '../views/UserEditView.vue'
import AccountPasswordView from '../views/AccountPasswordView.vue'
import AccountSecurityView from '../views/AccountSecurityView.vue'
import { getApiClient } from '@/api/client'

/** Routes that require neither login nor admin. Add e.g. '/register' here when adding self-service sign-up. */
const PUBLIC_ROUTES = ['/login']

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView
    },
    {
      path: '/',
      component: AppLayout,
      children: [
        { path: '', name: 'dashboard', component: DashboardView },
        { path: 'my-desk', name: 'my-desk', component: MyDeskView },
        { path: 'no-access', name: 'no-access', component: NoAccessView },
        { path: 'account/password', name: 'account-password', component: AccountPasswordView },
        { path: 'account/security', name: 'account-security', component: AccountSecurityView },
        { path: 'tenants', name: 'tenants', component: TenantsListView },
        { path: 'tenants/new', name: 'tenant-create', component: TenantCreateView },
        { path: 'tenants/:pkey', name: 'tenant-detail', component: TenantDetailView },
        { path: 'extensions', name: 'extensions', component: ExtensionsListView },
        { path: 'extensions/new', name: 'extension-create', component: ExtensionCreateView },
        { path: 'extensions/:shortuid', name: 'extension-detail', component: ExtensionDetailView },
        { path: 'trunks', name: 'trunks', component: TrunksListView },
        { path: 'trunks/new', name: 'trunk-create', component: TrunkCreateView },
        { path: 'trunks/:shortuid', name: 'trunk-detail', component: TrunkDetailView },
        { path: 'queues', name: 'queues', component: QueuesListView },
        { path: 'queues/new', name: 'queue-create', component: QueueCreateView },
        { path: 'queues/:shortuid', name: 'queue-detail', component: QueueDetailView },
        { path: 'conferences', name: 'conferences', component: ConferencesListView },
        { path: 'conferences/new', name: 'conference-create', component: ConferenceCreateView },
        {
          path: 'conferences/:shortuid',
          name: 'conference-detail',
          component: ConferenceDetailView
        },
        { path: 'cosrules', name: 'cosrules', component: ClassOfServiceListView },
        { path: 'cosrules/new', name: 'cosrule-create', component: ClassOfServiceCreateView },
        { path: 'cosrules/:shortuid', name: 'cosrule-detail', component: ClassOfServiceDetailView },
        { path: 'cosprofiles', name: 'cosprofiles', component: CosProfilesListView },
        {
          path: 'cosprofiles/new',
          name: 'cosprofile-create',
          component: CosProfileCreateView
        },
        {
          path: 'cosprofiles/:shortuid',
          name: 'cosprofile-detail',
          component: CosProfileDetailView
        },
        { path: 'daytimers', name: 'daytimers', component: DayTimersListView },
        { path: 'daytimers/new', name: 'daytimer-create', component: DayTimerCreateView },
        { path: 'daytimers/:shortuid', name: 'daytimer-detail', component: DayTimerDetailView },
        { path: 'routeprofiles', name: 'routeprofiles', component: RouteProfilesListView },
        { path: 'routeprofiles/new', name: 'routeprofile-create', component: RouteProfileCreateView },
        {
          path: 'routeprofiles/:shortuid',
          name: 'routeprofile-detail',
          component: RouteProfileDetailView
        },
        { path: 'holidaytimers', name: 'holidaytimers', component: HolidayTimersListView },
        {
          path: 'holidaytimers/new',
          name: 'holidaytimer-create',
          component: HolidayTimerCreateView
        },
        {
          path: 'holidaytimers/:shortuid',
          name: 'holidaytimer-detail',
          component: HolidayTimerDetailView
        },
        { path: 'greetings', name: 'greetings', component: GreetingsListView },
        { path: 'greetings/new', name: 'greeting-create', component: GreetingCreateView },
        { path: 'greetings/:shortuid', name: 'greeting-detail', component: GreetingDetailView },
        { path: 'agents', name: 'agents', component: AgentsListView },
        { path: 'agents/new', name: 'agent-create', component: AgentCreateView },
        { path: 'agents/:shortuid', name: 'agent-detail', component: AgentDetailView },
        { path: 'routes', name: 'routes', component: RoutesListView },
        { path: 'routes/new', name: 'route-create', component: RouteCreateView },
        { path: 'routes/:shortuid', name: 'route-detail', component: RouteDetailView },
        { path: 'dialaliases', name: 'dialaliases', component: DialAliasesListView },
        { path: 'dialaliases/new', name: 'dialalias-create', component: DialAliasCreateView },
        {
          path: 'dialaliases/:shortuid',
          name: 'dialalias-detail',
          component: DialAliasDetailView
        },
        { path: 'customapps', name: 'customapps', component: CustomAppsListView },
        { path: 'customapps/new', name: 'customapp-create', component: CustomAppCreateView },
        { path: 'customapps/:shortuid', name: 'customapp-detail', component: CustomAppDetailView },
        { path: 'help-messages', name: 'help-messages', component: HelpMessagesListView },
        {
          path: 'help-messages/new',
          name: 'help-message-create',
          component: HelpMessageCreateView
        },
        {
          path: 'help-messages/:pkey',
          name: 'help-message-detail',
          component: HelpMessageDetailView
        },
        { path: 'ivrs', name: 'ivrs', component: IvrsListView },
        { path: 'ivrs/new', name: 'ivr-create', component: IvrCreateView },
        { path: 'ivrs/:shortuid', name: 'ivr-detail', component: IvrDetailView },
        { path: 'inbound-routes', name: 'inbound-routes', component: InboundRoutesListView },
        {
          path: 'inbound-routes/new',
          name: 'inbound-route-create',
          component: InboundRouteCreateView
        },
        {
          path: 'inbound-routes/:shortuid',
          name: 'inbound-route-detail',
          component: InboundRouteDetailView
        },
        { path: 'clidblocks', name: 'clidblocks', component: ClidBlocksListView },
        { path: 'clidblocks/new', name: 'clidblock-create', component: ClidBlockCreateView },
        {
          path: 'clidblocks/:shortuid',
          name: 'clidblock-detail',
          component: ClidBlockDetailView
        },
        { path: 'provision-streams', name: 'provision-streams', component: ProvisionStreamsListView },
        {
          path: 'provision-streams/new',
          name: 'provision-stream-create',
          component: ProvisionStreamCreateView
        },
        {
          path: 'provision-streams/:name',
          name: 'provision-stream-detail',
          component: ProvisionStreamDetailView
        },
        { path: 'tools/line-test', name: 'support-line-test', component: SupportLineTestView },
        { path: 'users', name: 'users', component: UsersListView },
        { path: 'users/new', name: 'user-create', component: UserCreateView },
        { path: 'users/:id', name: 'user-edit', component: UserEditView },
        { path: 'sysglobals', name: 'sysglobals', component: SysglobalsEditView },
        { path: 'firewall', name: 'firewall', component: FirewallView },
        { path: 'fail2ban', name: 'fail2ban', component: Fail2banView },
        { path: 'factory-reset', name: 'factory-reset', component: FactoryResetView },
        { path: 'certificates', name: 'certificates', component: CertificatesView },
        { path: 'ip-settings', name: 'ip-settings', component: NetworkView },
        { path: 'backup', name: 'backup', component: BackupView },
        { path: 'snapshots', name: 'snapshots', component: SnapshotsView },
        { path: 'asterisk-files', name: 'asterisk-files', component: AsteriskFilesListView },
        {
          path: 'asterisk-files/:filename',
          name: 'asterisk-file-detail',
          component: AsteriskFileDetailView
        },
        { path: 'logs', name: 'logs', component: LogsListView },
        { path: 'recordings', name: 'recordings', component: RecordingsListView },
        { path: 'cdr', name: 'cdr', component: CdrListView }
      ]
    },
    {
      path: '/fleet',
      component: FleetLayout,
      meta: { fleet: true },
      children: [
        { path: '', redirect: { name: 'fleet-tenants' } },
        { path: 'instances', name: 'fleet-instances', component: FleetInstancesView },
        { path: 'tenants', name: 'fleet-tenants', component: FleetTenantsView },
        { path: 'site-groups', name: 'fleet-site-groups', component: FleetSiteGroupsView },
        {
          path: 'site-groups/:id',
          name: 'fleet-site-group-detail',
          component: FleetSiteGroupDetailView
        },
        { path: 'dids', name: 'fleet-dids', component: FleetDidsView },
        { path: 'jobs', name: 'fleet-jobs', component: FleetJobsView },
        { path: 'reconcile', name: 'fleet-reconcile', component: FleetReconcileView },
        { path: 'edge', name: 'fleet-edge', component: FleetEdgeView },
        { path: 'velocity', name: 'fleet-velocity', component: FleetVelocityPolicyView },
        { path: 'users', name: 'fleet-users', component: FleetUsersView },
        { path: 'security', name: 'fleet-security', component: FleetAccountSecurityView },
        {
          path: 'tenants/move',
          name: 'fleet-tenant-move',
          component: FleetTenantMoveWizardView
        },
        {
          path: 'tenants/move/:jobId',
          name: 'fleet-tenant-move-job',
          component: FleetTenantMoveJobView
        },
        {
          path: 'tenants/delete/:jobId',
          name: 'fleet-tenant-delete-job',
          component: FleetTenantDeleteJobView
        }
      ]
    }
  ]
})

router.beforeEach(async (to, from) => {
  const auth = useAuthStore()
  const fleetMode = useFleetModeStore()

  if (PUBLIC_ROUTES.includes(to.path)) {
    return
  }

  const isFleetRoute = Boolean(to.matched.some((r) => r.meta?.fleet))

  // S10.8 — Fleet console is gatekeeper-only; Sanctum not required.
  if (isFleetRoute) {
    if (!isFleetGatekeeperEnabled()) {
      return auth.isLoggedIn ? { name: 'dashboard' } : { path: '/login' }
    }
    if (!fleetMode.isFleetMode) {
      const ret =
        auth.isLoggedIn && from.fullPath && !from.fullPath.startsWith('/fleet')
          ? from.fullPath
          : '/'
      fleetMode.enterFleet(ret)
    }
    return
  }

  if (!auth.isLoggedIn) {
    return { path: '/login' }
  }

  if (to.path === '/no-access') {
    return
  }

  if (!auth.user) {
    try {
      const user = await getApiClient().get('auth/whoami')
      auth.setUser(user)
    } catch {
      auth.clearCredentials()
      void fleetMode.reset()
      return { path: '/login' }
    }
  }

  if (!auth.canAccessPanels) {
    return { name: 'no-access' }
  }

  const path = to.path.replace(/\/$/, '') || '/'
  if (auth.deskOnly) {
    const allowed =
      path === '/' ||
      path === '/my-desk' ||
      path === '/account/password' ||
      path === '/account/security' ||
      path === '/no-access'
    if (!allowed) return { name: 'my-desk' }
    if (path === '/') return { name: 'my-desk' }
  }
  if ((path === '/my-desk' || path.startsWith('/my-desk/')) && !auth.canMyDesk) {
    return { name: 'no-access' }
  }
  const adminOnlyPrefixes = [
    '/tenants',
    '/trunks',
    '/routes',
    '/dialaliases',
    '/asterisk-files',
    '/backup',
    '/snapshots',
    '/certificates',
    '/customapps',
    '/firewall',
    '/fail2ban',
    '/factory-reset',
    '/help-messages',
    '/sysglobals',
    '/logs',
    '/ip-settings',
    '/users'
  ]
  if (adminOnlyPrefixes.some((p) => path === p || path.startsWith(p + '/'))) {
    if (!auth.isAdmin) return { name: 'no-access' }
  }
  if (path === '/recordings' || path.startsWith('/recordings/')) {
    if (!auth.canRecordings) return { name: 'no-access' }
  }

  if (fleetMode.isFleetMode) {
    return { path: '/fleet/tenants' }
  }
})

export default router
