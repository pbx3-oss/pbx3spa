# sail65 → pbx3spa Panel & Variable Gap Audit

**Date:** 2026-12-18  
**Status:** Pass 1 triaged (2026-12-18); remaining Erroneous fixes implemented (2026-12-19) — Pass 2 pending. `sarkfail2ban` pulled out as product TODO **0aa** (2026-12-19).  
**Companion doc:** `LEGACY_PBX_PANEL_BACKLOG.md` · **Roadmap item:** `pbx3/workingdocs/TODO.md` **#0y**

## Scope & sources compared

- **sail65:** `sail-6/opt/sark/php/sark*/` and `sail-6/opt/sark/db/db_v4_create.sql` (checked at `6.5.0-34`).
- **pbx3spa:** `src/views/*.vue` and `src/constants/tenantAdvanced.js` (non-Fleet views).
- **pbx3 / pbx3api / pbx3cagi:** `pbx3/pbx3-1/opt/pbx3/db/db_sql/sqlite_create_{instance,tenant,laravel}.sql` (+ `sqlite_add_*.sql`), `GenClass.php`, `ProvisionKernel.php`, `pbx3cagi.c` / `agi_sqlite.c`, and `pbx3api` controllers / `routes/api.php`.

> **How to use this sheet:** Fill in the **Verdict** column for each item as we review it:
> - **Deliberate** — intentionally dropped, replaced, hidden, or moved by design.
> - **Erroneous** — accidental omission or mismatch; create a fix.
> - **Deferred** — valid, keep for a later pass (e.g. after remaining panels are finished).

---

## Recommended triage order (two-pass)

You do not need to audit every panel at once. Splitting into two passes catches silent runtime disconnects early without stalling work on the remaining panels.

### Pass 1 — Triage early

These panels have fields that `pbx3` / `pbx3cagi` / `ProvisionKernel` actively read at runtime, fields loaded and sent back by the SPA with no rendered input, or Create-vs-Detail / enum mismatches that can affect live call behaviour:

| Panel | Why early | Key items |
|---|---|---|
| **Tenants** (`TenantDetailView` / `TenantCreateView`) | Largest cluster of active `pbx3cagi` and provisioning variables missing from `tenantAdvanced.js`, plus Create/Detail and enum divergences. | `int_ring_delay`, `blind_busy`, `bounce_alert`, `dynamicfeatures`, `devicerec`, `padminpass`, `puserpass`; `MONITORING_FIELDS` in Create only; `callrecord_1` (`OTR`/`OTRR`) and `play_busy`/`play_congested` (`SIGNAL`). |
| **Instance Globals** (`SysglobalsEditView`) | Confirmed template omission: fields are fetched and sent back on `PUT sysglobals` with no input rendered. | `operator`, `sysop`. |
| **Network** (`NetworkView`) | Active override in `GenClass.php` cannot be set; API endpoint exists for hostname. | `globals.edomain` (when `sendedomain=YES`), `hostname`. *(OS-level `lanipaddr`, `gatewayip`, `dhcpd`, IPv6, and `sshport` can wait for Pass 2.)* |
| **Extensions** (`ExtensionDetailView` / `ExtensionCreateView`) | Active provisioning/runtime variables missing; one is also missing from `ExtensionController::$updateableColumns`. | `provisionwith`, `abstimeout`, `pkey` rename (read-only on Detail). *(Actions like `vdelete`/`vreset`/`notify`/`sync` and bulk create can wait for Pass 2.)* |
| **Outbound Routes** (`RouteDetailView` / `RouteCreateView`) | Active routing controls in `pbx3cagi.c` missing from SPA. | `auth` (PIN dial), `alternate`. |

### Pass 2 — Can wait (after remaining panels are done)

These are mostly Create-time ergonomics, operational directives, list-column omissions, optional dead-code cleanup, or already-parked/replaced features — none of them silently break active call-path settings in the SPA:

- **Trunks** (`TrunkDetailView` / `TrunkCreateView`) — `transport` read-only on Detail; Create lacks separate `username`/`peername`/`privileged` and non-SIP types. (Inbound columns moved to `inroutes`; `disa`/`callback` retired; `register`/`iaxreg` legacy.)
- **Inbound Routes** (`InboundRouteDetailView` / `InboundRouteCreateView`) — `trunkname`, `smartlink`, and Create-time `description`. (Remaining DB columns are trunk-table leftovers or retired.)
- **Certificates** (`CertificatesView`) — missing Remove Let's Encrypt cert; file upload vs textarea paste for custom certs.
- **Backup** (`BackupView`) — password re-confirmation prompt on restore.
- **Firewall** (`FirewallView`) — Shorewall-specific columns (`connrate`, editable `action`, `fwdest`, `fwsport`, `fworigdest`) vs unified UFW view.
- **Logs** (`LogsListView`) — `sipcapClear` button and interactive `logsipfilter` view.
- **Users** (`UsersListView` / `UserEditView`) — `users.endpoint` mapping and list-level `resetpwd`.
- **Agents & Conferences (List views)** (`AgentsListView`, `ConferencesListView`) — list-column omissions only (`Q3`–`Q6`, `PIN`, `adminpin`, live `state`/`status`); detail views are complete.
- **Extensions (actions & Create extras)** — `vdelete`, `vreset`, `notify`, `sync`, `rlse`, `xref`, bulk create (`blksize`, `macblock`), `adopt`, `vxtdevice`, `Custom`, and `extalert`/`sndcreds` on Create.
- **Custom Apps** (`CustomAppDetailView`) — `xref` only.
- **Class of Service** (`ClassOfServiceDetailView` / `ClassOfServiceCreateView`) — `defaultopen`/`defaultclosed` are intentionally replaced by `CosProfile*`; low-priority cleanup of unused Vue refs and API allowlist only.
- **Unported / parked panels (§6)** — `sarkmcast` (`page` table still exists in DB), `sarkldap` (plus parked `LDAP_FIELDS` on Tenant), `sarkfail2ban` (**0aa** — singleton need; fleet if the home accepts traffic from elsewhere), `sarkfqdnwlist`, `sarkipblacklist`, `sarkpcap`, `sarkshell`, `sarkfreset`, `sarkwallboard`.
- **Sanity-check last (§2 unused, §3 removed, §6 retired)** — confirms nothing was dropped accidentally; no urgent UI work expected.

---

## 1. Active in `pbx3` backend & DB, missing from `pbx3spa`

Highest priority: these exist in `pbx3` SQLite **and** are actively referenced at runtime, but have no editable control in `pbx3spa`.

| Panel (`sail65` → `pbx3spa`) | Variable / directive | Table | Runtime / API status | Notes | Verdict |
|---|---|---|---|---|---|
| `sarknetwork` → `NetworkView` | `edomain` | `globals` | Active in `GenClass.php:405, 546, 567` (overrides auto-detected external IP when `sendedomain=YES`; FQDN fallback). On `Sysglobal` model and `SysglobalController::$updateableColumns` (validated IP/hostname). | Exposed as **Override Public IP** alongside **Send Domain** (`sendedomain`) in `NetworkView`. | Erroneous — **done (2026-12-18)** (`pbx3api` `SysglobalController`, `pbx3spa` `NetworkView`; `sendedomain` moved from `SysglobalsEditView` → `NetworkView`) |
| `sarkglobal` → `SysglobalsEditView` | `operator` | `globals` | Exported by `GenClass.php` `$displayglobals` (nothing in `pbx3cagi` reads `globals.operator`). Updateable in `SysglobalController`. | **Template omission:** loaded into `editOperator` and sent back in `PUT sysglobals`, but not rendered in `<template>`. Per-tenant `cluster.operator` is editable on Tenant. *(Minor cleanup: drop unused `editOperator` ref + `GenClass` export.)* | Deliberate (globals should not hold extensions; use `cluster.operator`) |
| `sarkglobal` → `SysglobalsEditView` | `sysop` | `globals` | Exported by `GenClass.php` `$displayglobals` (nothing in `pbx3cagi` reads `globals.sysop`). Updateable in `SysglobalController`. | **Template omission:** loaded into `editSysop` and sent back in `PUT sysglobals`, but not rendered in `<template>`. Per-tenant `cluster.sysop` is editable on Tenant. *(Minor cleanup: drop unused `editSysop` ref + `GenClass` export.)* | Deliberate (globals should not hold extensions; use `cluster.sysop`) |
| `sarknetwork` → `NetworkView` | `hostname` | OS directive | `PUT syscommands/hostname` exists in `pbx3api`. | Read-only in `NetworkView`. | Deliberate (locked in `NETWORK_SYSGLOBALS_OVERLAP.md`; does not update `globals.fqdn`) |
| `sarkglobal` → `TenantDetailView` / `Create` | `int_ring_delay` | `cluster` | Active in `pbx3cagi.c:2072` / `agi_sqlite.c:174` (ring time before voicemail, default `20`). Updateable in `TenantController`. | Exposed as **Ring time before voicemail** in Tenant Timers (`tenantAdvanced.js`). Distinct from tenant **Ring delay** (`cluster.ringdelay`). | Erroneous — **done (2026-12-19)** (`pbx3spa` `tenantAdvanced.js`) |
| `sarkglobal` → `TenantDetailView` / `Create` | `blind_busy` | `cluster` | Active in `pbx3cagi.c:1931` / `agi_sqlite.c:174` (blind-transfer busy bounce destination). Updateable in `TenantController`. | Missing from `tenantAdvanced.js`. | Deferred (future option) |
| `sarkglobal` → `TenantDetailView` / `Create` | `bounce_alert` | `cluster` | Active in `pbx3cagi.c:1883, 1919` / `agi_sqlite.c:174` (Alert-Info on blind-transfer bounce). Updateable in `TenantController`. | Missing from `tenantAdvanced.js`. | Deferred (future option) |
| `sarkglobal` → `TenantDetailView` / `Create` | `dynamicfeatures` | `cluster` | Active in `pbx3cagi.c:1073, 2712` / `agi_sqlite.c:176` (`__DYNAMIC_FEATURES`). Updateable in `TenantController`. | Missing from `tenantAdvanced.js`. | Deferred (future option) |
| `sarkcluster` → `TenantDetailView` / `Create` | `devicerec` | `cluster` | **Unused on `cluster`** (audit misattributed `queue.devicerec` in `GenClass.php:1693` and `ipphone`/`queue.devicerec` in `pbx3cagi.c:2228, 2240`; `agi_sqlite.c` reads `cluster.callrecord_1`, not `cluster.devicerec`). Updateable in `TenantController`. | Missing from `tenantAdvanced.js` (`callrecord_1` is the active tenant setting). | Deliberate (unused at runtime; `cluster.callrecord_1` owns tenant default) |
| `sarkglobal` → `TenantDetailView` / `Create` | `padminpass`, `puserpass` | `cluster` | Active in `ProvisionKernel.php:452–453, 763` and stock provisioning streams (`snom*`, `yealink*`, `fanvil*`, `grandstream*`, `Panasonic`). Updateable in `TenantController`. | Phone browser admin/user passwords. Missing from SPA. | Deferred (future option) |
| `sarkglobal` → `TenantDetailView` / `Create` | `ldapbase`, `ldaphost`, `ldapou`, `ldapuser`, `ldappass`, `ldapanonbind`, `ldaptls` | `cluster` | `ldapbase`/`ldaphost`/`ldapou` read by `ProvisionKernel.php` and streams; `ldapuser`/`ldappass` by `LDAPHelperClass.php`. Updateable in `TenantController`. | Defined in `tenantAdvanced.js` (`LDAP_FIELDS`), intentionally parked/unrendered (see `LDAP_TENANT_PANEL_PARKED.md`). | Deferred (parked) |
| `sarkroute` → `RouteDetailView` / `Create` | `auth` | `route` | Active in `pbx3cagi.c:1118, 1128` (PIN-protected outbound route). Updateable in `RouteController`. | Missing from SPA. | Deliberate (not implementing unless customer requirement) |
| `sarkroute` → `RouteDetailView` / `Create` | `alternate` | `route` | Active in `pbx3cagi.c:1118, 1229` (alternate dial). Updateable in `RouteController`. | Missing from SPA *(also schema-only in `sail65`, not exposed in `sarkroute` UI)*. | Deliberate (not implementing unless customer requirement) |
| `sarkextension` → `ExtensionDetailView` / `Create` | `provisionwith` (`IP` \| `FQDN`) | `ipphone` | Active in `ProvisionKernel.php:729, 860` (solo LAN vs DNS `$sipdomain`/`$provurl`; ignored on fleet). Updateable in `ExtensionController`. | Exposed as **Provision with** (`IP` \| `FQDN`) on solo SIP create/detail; hidden on fleet and WebRTC. Create still seeds from `globals.fqdnprov` when omitted. | Erroneous — **done (2026-12-19)** (`pbx3api` create honors explicit value; `pbx3spa` solo SIP panels) |
| `sarkextension` → `ExtensionDetailView` / `Create` | `abstimeout` | `ipphone` | Active in `pbx3cagi.c:1099` (`0` = bar extension, e.g. billing spend limit; `NULL` = inherit `cluster.abstimeout`). Now in `Extension::$fillable` (default `null`, overriding legacy `DEFAULT 1440`), `ExtensionController::$updateableColumns`, and `save()` (`nullable\|integer\|min:0\|max:99999`). Schema default in `sqlite_create_tenant.sql:242` and `full_schema.sql:358` changed to `NULL`. | Exposed as **Call timeout (seconds)** on `ExtensionDetailView` and `ExtensionCreateView`. | Erroneous — **done (2026-12-18)** (`pbx3`, `pbx3api`, `pbx3spa`; existing DB rows with `1440` need one-shot `UPDATE ipphone SET abstimeout = NULL WHERE abstimeout = 1440` where appropriate) |
| `sarkextension` → `ExtensionDetailView` | `pkey` (rename / `newkey`) | `ipphone` | Updateable in `ExtensionController::$updateableColumns`. | Editable on `ExtensionDetailView` as **Ext Dial**. API enforces tenant `ext_len` + uniqueness and rewrites same-tenant mailbox/destination/queue/operator refs. | Erroneous — **done (2026-12-19)** (`pbx3api` `ExtensionPkeyRename`; `pbx3spa` `ExtensionDetailView`) |

---

## 2. In `pbx3` DB, missing from `pbx3spa` (unused, parked, moved, or replaced)

| Table | Column(s) | Current status / prior lock | Verdict |
|---|---|---|---|
| `globals` | `fqdninspect` | Legacy `installer.sh` / `update-fqdn-inline.sh` only (UFW replaced Shorewall). | Pending |
| `globals` | `fqdnprov`, `natdefault`, `natparams`, `pwdlen`, `sipdriver`, `logopts` | Unused in `pbx3` runtime (`pwdlen` deprecated; `sipdriver` is PJSIP-only). | Pending |
| `globals` | `bindaddr` | `GenClass.php` reads `staticipv4`, not `bindaddr`. | Pending |
| `globals` | `abstimeout` | Exported in `GenClass.php:1360`, unused at runtime (`pbx3cagi` reads `cluster.abstimeout` and `ipphone.abstimeout`; schema notes `**MOVED**`). Removed from `SysglobalsEditView` (2026-12-18). | Deliberate (moved to `cluster` / `ipphone`) |
| `globals` | `syspass` | Exported in `GenClass.php:1307`, but `pbx3cagi` reads `cluster.syspass` (editable on Tenant). | Pending |
| `globals` | `userotp` | Referenced in `HelperClass.php` only. | Pending |
| `globals` | `vcl` | Referenced in `installer.sh` only. | Pending |
| `globals` | `voipmax` | Intentionally hidden; replaced by `maxin`/`maxout` (`CALL_CONCURRENCY_LIMITS_REQUIREMENTS.md`). | Pending (locked) |
| `globals` | `fqdn` | Read-only in `SysglobalsEditView` (was editable in `sarknetwork`). | Pending |
| `cluster` | `monitor_out`, `monitor_stage`, `leasedhdtime` | **Create vs Detail mismatch:** `MONITORING_FIELDS` is rendered on `TenantCreateView`, omitted from `TenantDetailView`. Currently unused in runtime. | Deferred — add `TODO.md` item to review & rationalise call recording/monitoring (Asterisk is `MixMonitor`-only now; legacy `Monitor` complexity no longer needed; also check `trunks.devicerec` / `inroutes.devicerec` which are exposed in SPA but unread by `pbx3cagi`/`GenClass`). **Add SIPp test note** (also mirror to `sipplabs`): verify recording pathways end-to-end — `cluster.callrecord_1` acts as tenant default, and per-device `devicerec` (`default`/`None`/`Inbound`/`Outbound`/`Both`) overrides the tenant default as expected. |
| `cluster` | `chanmax`, `voip_max` | Intentionally hidden; replaced by `maxin`/`maxout`. | Pending (locked) |
| `cluster` | `include` | Replaced by `dialalias` / Site Groups. | Pending (locked) |
| `cluster` | `pickupgroup` | Replaced by `ipphone.named_call_group` / `named_pickup_group`. | Pending (locked) |
| `cluster` | `acl`, `active`, `camp_on_q_onoff`, `camp_on_q_opt`, `cfwdextern_rule`, `cname`, `domain`, `emailalert`, `extblklist`, `ext_lim`, `fqdninspect`, `mixmonitor`, `number_range_regex`, `rec_mount`, `vxt` | Unused in runtime; not in SPA. | Pending |
| `cluster` | `VDELAY` | Referenced only in `ignoresAndDrops.php`. | Pending |
| `cluster` | `routeoverride`, `holiday_force_mode`, `holiday_force_dest` | Runtime state written by `pbx3timer.php` (not user-edited). | Pending |
| `ipphone` | `firstseen`, `first_provisioned_at` | Only `Last seen` and `Last provisioned` are displayed. | Pending |
| `ipphone` | `pjsipuser` | Deprecated; replaced by `pjsip_overlay` (exposed). | Pending (locked) |
| `ipphone` | `tls`, `stolen`, `stealtime`, `basemacaddr` | Unused in runtime (`transport` covers `tls`). | Pending |
| `ipphonecosopen`, `ipphonecosclosed` | *(junction tables)* | Intentionally replaced by `cos_profile`. | Pending (locked) |
| `trunks` | `transport` | Editable on `TrunkCreateView`, **read-only on `TrunkDetailView`** (was editable in `sarktrunk`). | Pending |
| `trunks` | `openroute`, `closeroute`, `tag`, `moh`, `alertinfo`, `swoclip` | Inbound fields moved to `inroutes` in `pbx3`. | Pending (locked) |
| `trunks` | `disa`, `disapass`, `callback` | Intentionally retired (`DISA_CALLBACK_REQUIREMENTS.md`). | Pending (locked) |
| `trunks` | `register`, `iaxreg` | Legacy chan_sip / IAX2. | Pending |
| `trunks` | `cluster` | Locked to `default` (instance-owned; see `TRUNK_ROUTE_MULTITENANCY.md`). | Pending (locked) |
| `inroutes` | `trunkname` | Missing on both Create and Detail (`sarkddi` exposed it on both). | Pending |
| `inroutes` | `disa`, `disapass`, `callback` | Intentionally retired / hidden. | Pending (locked) |
| `inroutes` | `callerid`, `callprogress`, `host`, `peername`, `username`, `password`, `register`, `pjsipreg`, `iaxreg`, `privileged`, `match`, `transform`, `transport` | Trunk-table leftovers still present in `inroutes` schema; not shown. | Pending |
| `cos` | `defaultopen`, `defaultclosed` | Still in schema, `ClassOfServiceController::$updateableColumns`, and Vue `<script setup>` refs (`editDefaultopen`/`editDefaultclosed`); intentionally removed from template (replaced by `CosProfile*` default profile). | Pending (locked) |
| `agent` | `conf` | Not shown in `sarkagent` either. | Pending |
| `dateseg` | `datemonth`, `month` | Read by `pbx3-schedule.php`; not exposed in `sarktimer` either. | Pending |
| `users` | `endpoint` | Extension mapping (`GET users/endpoint/{endpoint}` exists in API); no SPA input. | Pending |
| `users` | `role` | Deprecated; replaced by `abilities`. | Pending (locked) |
| `page` | `pkey`, `pagegroup`, `active`, `cluster`, `cname`, `description` | Table still exists in `sqlite_create_tenant.sql`; no SPA panel or API route. | Pending |

---

## 3. Removed from `pbx3` DB (existed in `sail65` only)

Reported for completeness so nothing accidentally dropped is missed.

| `sail65` table | Removed columns / tables | Verdict |
|---|---|---|
| `globals` | `AGENTSTART`, `SIPIAXSTART`, `SUPEMAIL`, `SIPMULTICAST`, `ZTP`, `CLUSTER` (always multi-tenant), `PROXY`, `RUNFOP`, `FOPPASS`, `EURL`, `CALLPARKING`, `MONITORTYPE`, `FAX`, `FAXDETECT`, `USERCREATE`, `ASTDLIM`, `CONFTYPE`, `CFEXTRN` (superseded by `cfwdextern_rule`), `FQDNDROPBUFF`, `FQDNHTTP`, `FQDNTRUST`, `LACL`, `VCLFULL`, `HACLUSTERIP`, `HAUSECLUSTER`, `HAAUTOFAILBACK`, `HAENCRYPT`, `HAMODE`, `HAPRINODE`, `HASECNODE`, `HASYNCH` | Pending |
| `globals` *(unused in SARK 4.x)* | `ALERT`, `ATTEMPTRESTART`, `CDR`, `DIGITS`, `EXTLIM`, `G729`, `LKEY`, `MEETMEDIAL`, `MISDNRUN`, `NUMGROUPS`, `ONBOARDMENU`, `OPRT`, `PCICARDS`, `PKTINSPECT`, `PROXYIGNORE`, `RECRSYNCPARMS`, `RESTART`, `RHINOSPF`, `SMSALERT`, `SMSC`, `SNO`, `TFTP`, `UNDO`, `UNDONUM`, `UNDOONOFF`, `USBRECDISK`, `VLIBS`, `XMPP`, `XMPPSERV` | Pending |
| `Cluster` | `callgroup`, `ldapropwd`, `routeclassoverride` | Pending |
| `IPphone` | `location` (`local`/`remote`), `sipiaxfriend`, `channel`, `dialstring`, `externalip`, `newformat`, `openfirewall`, `twin` | Pending |
| `IPphone_FKEY` | Entire table (per-extension BLF/DSS keys) | Pending |
| `Device`, `Device_FKEY` | Entire tables (dropped 2026-08-25; partially replaced by `provision_stream`, no BLF templates) | Pending |
| `lineIO` | `predial`, `postdial`, `custom`, `sipiaxpeer`, `sipiaxuser`, `pjsipuser` (replaced by `pjsip_overlay`), `carrier`, `carriertype`, `channel`, `closegreet`, `opengreet`, `didnumber`, `faxdetect`, `remotenum`, `routeable`, `routeclassopen`, `routeclassclosed`, `zapcaruser` | Pending |
| `lineIO` *(unused legacy)* | `closecallback`, `closecustom`, `closedisa`, `closeext`, `closeivr`, `closequeue`, `closesibling`, `closespeed`, `ext`, `forceivr`, `lcl`, `macaddr`, `method`, `monitor`, `openfirewall`, `opensibling`, `pat`, `provision`, `queue`, `service`, `speed`, `transformclip`, `trunk` | Pending |
| `Queue` | `conf` (raw `queues.conf` textarea — replaced by structured columns + `queue_overlay`) | Pending |
| `speed` | Entire Ring Groups table (replaced by `queue`) | Pending |
| `callback` | Entire table (retired) | Pending |
| `Carrier`, `mfgmac` | Entire tables | Pending |
| `ivrmenu` | `routeclass0`–`11`, `timeoutrouteclass` | Pending |
| `Holiday` | `routeclass` | Pending |
| `UserPanel`, `Panel`, `PanelGroup`, `PanelGroupPanel` | Entire tables (replaced by `users.abilities` + `allowed_clusters`) | Pending |
| `clid_blacklist` | Replaced by greenfield `clid_block` | Pending |

---

## 4. Missing panel-level directives, actions, & create-time fields

| Panel | Item / directive | `sail65` | `pbx3spa` | Verdict |
|---|---|---|---|---|
| Extensions (Detail) | Voicemail actions (`vdelete`, `vreset`) | Toggle on edit to delete messages / reset PIN | Missing | Pending |
| Extensions (Detail) | Phone control (`notify`, `sync`, `rlse`) | Action bar buttons when qualified (`notify`, `sync`, VXT `rlse`) | Missing | Pending |
| Extensions (Detail) | Cross-reference (`xref`) | Read-only reference list | Missing | Pending |
| Extensions (Create) | Bulk create (`blksize`, `macblock`), `adopt`, `vxtdevice` | Supported on Create | Missing (single create only) | Pending |
| Extensions (Create) | `Custom` extension (`cdialstring`) | Supported | Missing | Pending |
| Extensions (Create) | `extalert`, `sndcreds` | Present | Detail only (not on Create) | Pending |
| Trunks (Create) | Separate `username`, `peername`, `privileged` | Present on Create | Detail only; Create hard-sets `username = pkey` | Pending |
| Trunks (Create) | `IAX2`, `Custom`, `DAHDI` trunk types | Supported | SIP only (`SND` / `RCV` / trusted) | Pending |
| Inbound Routes (Create) | `description`, `trunkname`, `smartlink` | `trunkname` + `smartlink` on Create | `description` is Detail-only; `trunkname` and `smartlink` missing | Pending |
| Network | Static IP/CIDR (`lanipaddr`), `gatewayip` | Editable | Read-only `Local IP` only | Pending |
| Network | IPv4 DHCP server (`dhcpd` toggle, `dhcpstart`, `dhcpend`) | Editable | Missing | Pending |
| Network | IPv6 addresses (`IPV6GUA`, `IPV6LLA`, `IPV6ULA`) | Displayed | Missing | Pending |
| Network | `sshport` | Supported | Missing | Pending |
| Globals / Logs | Clear PCAP logs (`sipcapClear`) | Button in `sarkglobal` | Missing | Pending |
| Logs | Interactive SIP PCAP filter (`logsipfilter`) | Input in `sarkpcap` | Missing (`LogsListView` has arm/disarm + archive download) | Pending |
| Globals / Tenants | `countrycode` → `/etc/asterisk/indications.conf` | ISO alpha code; `sed` updates `country=` on save | Numeric dial code (`44`) on `cluster`; no `indications.conf` update | Pending |
| Certificates | Remove Let's Encrypt cert (`endLeRemove`) | Button in `sarkcert` | Missing (no `DELETE /certificates/letsencrypt` API route) | Pending |
| Certificates | Custom cert input | Textarea paste | File upload | Pending |
| Backup | Password re-confirmation on restore | Required | No password prompt (all 5 restore checkboxes exist) | Pending |
| Firewall | Shorewall columns (`connrate`, editable `action`, `fwdest`, `fwsport`, `fworigdest`) | Separate IPv4/IPv6 Shorewall tables | Unified UFW view (`from`, `port`, `proto`, `comment`) | Pending |
| Custom Apps (Detail) | Cross-reference (`xref`) | Read-only reference list | Missing | Pending |
| Users (List) | One-click `resetpwd` column | On list | On `UserEditView` only | Pending |
| Agents (List) | `Q3`–`Q6`, `PIN`, live `state` | Shown on list | List shows `Q1`–`Q2` only (`Q3`–`Q6` & `PIN` editable on Detail) | Pending |
| Conferences (List) | `pin`, `adminpin`, live `status` | Shown on list | Omitted from list (`pin`/`adminpin` editable on Detail) | Pending |

---

## 5. Option / enum divergences

| Field | `sail65` options | `pbx3spa` options / behavior | Verdict |
|---|---|---|---|
| `cluster.callrecord_1` | `None`, `OTR`, `OTRR`, `In`, `Out`, `Both` | `None`, `In`, `Out`, `Both` (`OTR`/`OTRR` removed) | Deliberate (`OTR`/`OTRR` gone; `None`/`In`/`Out`/`Both` only) |
| `devicerec` (Extension / Trunk) | Includes `OTR`, `OTRR` | Coerces `OTR`/`OTRR` → `Both` | Deliberate (`OTR`/`OTRR` gone) |
| `devicerec` (Queue / Inbound Route) | Includes `OTR`, `OTRR` | Coerces `OTR`/`OTRR` → `default` | Deliberate (`OTR`/`OTRR` gone) |
| `cluster.play_busy`, `cluster.play_congested` | 3-way: `YES`, `NO`, `SIGNAL` | Binary: `YES`, `NO` (`1` / `0`) | Deliberate (`SIGNAL` is not supported in `pbx3cagi`, `agi_sqlite.c` maps `INTEGER` to `YES`/`NO`, and `pbx3cagi.c` has no `SIGNAL` branch; note: remove stale `SIGNAL` mention from `tt_help_core`) |

---

## 6. Whole `sail65` panels not in `pbx3spa`

### Active, parked, or partially replaced

| `sail65` panel | Purpose | `pbx3` status | Verdict |
|---|---|---|---|
| `sarkmcast` | Multicast paging | `page` table still exists; no UI or API route | Pending |
| `sarkldap` | Directory CRUD | Parked | Pending |
| `sarkfail2ban` | Instance Fail2Ban status / unban / whitelist / mail toggle | Not in instance SPA *(SBC admin has its own)* | Deferred — product TODO **0aa**: needed on singletons; also on a fleet member that accepts traffic from elsewhere. Do not replace SBC admin Fail2ban. |
| `sarkfqdnwlist` | Dynamic FQDN whitelist (`pbx3_inline_fqdn`) | No UI | Pending |
| `sarkipblacklist` | IP blacklist | No UI *(distinct from `clid_block` / `ClidBlocks*`)* | Pending |
| `sarkpcap` | SIP PCAP log viewer / filter | Partial: arm/disarm & archive in `LogsListView` | Pending |
| `sarkshell` | Web console | Parked | Pending |
| `sarkfreset` | Factory reset | Parked | Pending |
| `sarkwallboard` | AMI wallboard | Parked | Pending |

### Replaced, retired, or won't-do

| `sail65` panel | `pbx3` disposition | Verdict |
|---|---|---|
| `sarkcallgroup` | Replaced by `Queues*` | Pending (locked) |
| `sarkdevice` | Partially replaced by `ProvisionStreams*` (no BLF key templates) | Pending (locked) |
| `sarkreport` | Replaced by inline CSV/PDF exports on selected list views | Pending (locked) |
| `sarkcallback` | Retired | Pending (locked) |
| `sark3pcerts` | Won't-do | Pending (locked) |
| `sarkpci` | DAHDI/PCI hardware — not ported | Pending (locked) |
| `sarkdiscover`, `sarkphone`, `sarkreception`, `sarksupt` | Not ported / retired | Pending (locked) |

---

## 7. Moved / renamed items (not missing)

Reference only — these are present in `pbx3spa` under a different screen:

- `globals.sendedomain`: moved back from `SysglobalsEditView` → `NetworkView` alongside `globals.edomain` (2026-12-18) so both NAT/network fields live in one panel
- `globals.sitename`: `sarkglobal` → `NetworkView` (editable on solo only; read-only on fleet)
- `start` / `stop` / `reboot`: `sarkglobal` / `sarknetwork` → `DashboardView`
- SIP capture on/off (`sipcapIsOn` / `sipcapIsOff`): `sarkglobal` → `LogsListView` (`armSip` / `disarmSip`)
- Detail views at full field parity (or beyond): `Greeting`, `IVR`, `DayTimer`, `HolidayTimer`, `Conference`, `Queue`, `CustomApp`.
