# sail65 → pbx3spa Panel & Variable Gap Audit

**Date:** 2026-12-18  
**Status:** Pass 1 triaged (2026-12-18); remaining Erroneous fixes implemented (2026-12-19). **Pass 2 (§2–§6) triaged 2026-12-20.** Pass 2 Erroneous fixes implemented 2026-12-20, including `cluster.countrycode` → `indications.conf` on Commit. `sarkfail2ban` pulled out as product TODO **0aa** (2026-12-19). Network Static IPv4 host apply + header Commit implemented 2026-12-21 (product **0x**). Queue `greetnum` relabelled **Pre-queue greeting** with sail65 `preannounce` help (2026-12-22). Queue `strategy` relabelled **Queue Strategy** with help key `queuestrategy` (2026-12-22). Unused `globals.operator`/`sysop` SPA round-trip and GenAst export dropped (2026-12-23). Multicast paging (`sarkmcast` / `page`) will not be ported (2026-12-23). Extension voicemail `vdelete`/`vreset`, phone **Reboot** / **Sync** (`notify`/`sync`), and Extensions/Custom Apps `xref` implemented (2026-12-23). Custom extension (`cdialstring`) will not be ported. **Deferred keep-list triaged 2026-12-23** (see §9). **Users / authorization / privileges** pulled out of 0y (2026-12-23) into **`INSTANCE_USER_PRIVILEGES_REQUIREMENTS.md`**. **0y to-do slice implemented 2026-12-23** (phone passwords, day-timer month/date, bulk create, LE Remove, Agents/Conferences list extras, factory reset).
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
- **Users** (`UsersListView` / `UserEditView`) — list-level `resetpwd` stays Deliberate. **`users.endpoint` / user authorization / privileges** are **out of 0y** (2026-12-23) — mini-project **`INSTANCE_USER_PRIVILEGES_REQUIREMENTS.md`**.
- **Agents & Conferences (List views)** (`AgentsListView`, `ConferencesListView`) — Agents list **Q3–Q6**, **PIN**, and live **state** **done (2026-12-23)**. Conferences live **status** **done (2026-12-23)**. Conference PINs stay off the list. Detail views are complete.
- **Extensions (actions & Create extras)** — `vdelete`/`vreset`/`notify`/`sync`/`xref` **done (2026-12-23)**. Bulk create (`blksize`, `macblock`) **done (2026-12-23)**. `adopt` **Deliberate** — no adopt (2026-12-23). `rlse`/`vxtdevice` (VXT gone); `Custom`/`cdialstring` (**Deliberate** — will not port); `extalert`/`sndcreds` on Create (schema defaults; both on Detail).
- **Custom Apps** (`CustomAppDetailView`) — `xref` **done (2026-12-23)**.
- **Class of Service** (`ClassOfServiceDetailView` / `ClassOfServiceCreateView`) — `defaultopen`/`defaultclosed` are intentionally replaced by `CosProfile*`; low-priority cleanup of unused Vue refs and API allowlist only.
- **Unported / parked panels (§6)** — `sarkldap` (plus parked `LDAP_FIELDS` on Tenant) stays parked. `sarkfail2ban` is **0aa**. `sarkshell` deferred. `sarkfreset` **done (2026-12-23)** (System → Factory reset). `sarkwallboard` **Deliberate** — no separate panel; live board features belong on Instance **Home**. `sark3pcerts` deferred until provisioning is offered. Multicast paging `sarkmcast` / leftover `page` table: **Deliberate** — will not port.
- **Sanity-check last (§2 unused, §3 removed, §6 retired)** — confirms nothing was dropped accidentally; no urgent UI work expected.

---

## 1. Active in `pbx3` backend & DB, missing from `pbx3spa`

Highest priority: these exist in `pbx3` SQLite **and** are actively referenced at runtime, but have no editable control in `pbx3spa`.

| Panel (`sail65` → `pbx3spa`) | Variable / directive | Table | Runtime / API status | Notes | Verdict |
|---|---|---|---|---|---|
| `sarknetwork` → `NetworkView` | `edomain` | `globals` | Active in `GenClass.php:405, 546, 567` (overrides auto-detected external IP when `sendedomain=YES`; FQDN fallback). On `Sysglobal` model and `SysglobalController::$updateableColumns` (validated IP/hostname). | Exposed as **Override Public IP** alongside **Send Domain** (`sendedomain`) in `NetworkView`. | Erroneous — **done (2026-12-18)** (`pbx3api` `SysglobalController`, `pbx3spa` `NetworkView`; `sendedomain` moved from `SysglobalsEditView` → `NetworkView`) |
| `sarkglobal` → `SysglobalsEditView` | `operator` | `globals` | Unused at runtime (`pbx3cagi` does not read `globals.operator`). API allowlist kept. SPA no longer loads or `PUT`s it. GenAst no longer writes `OPERATOR`. | Per-tenant `cluster.operator` remains editable on Tenant. Cleanup **done (2026-12-23)**. | Deliberate (globals should not hold extensions; use `cluster.operator`) |
| `sarkglobal` → `SysglobalsEditView` | `sysop` | `globals` | Unused at runtime (`pbx3cagi` does not read `globals.sysop`). API allowlist kept. SPA no longer loads or `PUT`s it. GenAst no longer writes `SYSOP`. | Per-tenant `cluster.sysop` remains editable on Tenant. Cleanup **done (2026-12-23)**. | Deliberate (globals should not hold extensions; use `cluster.sysop`) |
| `sarknetwork` → `NetworkView` | `hostname` | OS directive | `PUT syscommands/hostname` exists in `pbx3api`. | Read-only in `NetworkView`. | Deliberate (locked in `NETWORK_SYSGLOBALS_OVERLAP.md`; does not update `globals.fqdn`) |
| `sarkglobal` → `TenantDetailView` / `Create` | `int_ring_delay` | `cluster` | Active in `pbx3cagi.c:2072` / `agi_sqlite.c:174` (ring time before voicemail, default `20`). Updateable in `TenantController`. | Exposed as **Ring time before voicemail** in Tenant Timers (`tenantAdvanced.js`). Distinct from tenant **Ring delay** (`cluster.ringdelay`). | Erroneous — **done (2026-12-19)** (`pbx3spa` `tenantAdvanced.js`) |
| `sarkglobal` → `TenantDetailView` / `Create` | `blind_busy` | `cluster` | Active in `pbx3cagi.c:1931` / `agi_sqlite.c:174` (blind-transfer busy bounce destination). Updateable in `TenantController`. | Missing from `tenantAdvanced.js`. | Deferred (2026-12-23 — for now) |
| `sarkglobal` → `TenantDetailView` / `Create` | `bounce_alert` | `cluster` | Active in `pbx3cagi.c:1883, 1919` / `agi_sqlite.c:174` (Alert-Info on blind-transfer bounce). Updateable in `TenantController`. | Missing from `tenantAdvanced.js`. | Deferred (2026-12-23 — for now) |
| `sarkglobal` → `TenantDetailView` / `Create` | `dynamicfeatures` | `cluster` | Active in `pbx3cagi.c:1073, 2712` / `agi_sqlite.c:176` (`__DYNAMIC_FEATURES`). Updateable in `TenantController`. | Missing from `tenantAdvanced.js`. | Deliberate — will not port to SPA (2026-12-23). Runtime/API still read a non-empty DB value. |
| `sarkcluster` → `TenantDetailView` / `Create` | `devicerec` | `cluster` | **Unused on `cluster`** (audit misattributed `queue.devicerec` in `GenClass.php:1693` and `ipphone`/`queue.devicerec` in `pbx3cagi.c:2228, 2240`; `agi_sqlite.c` reads `cluster.callrecord_1`, not `cluster.devicerec`). Updateable in `TenantController`. | Missing from `tenantAdvanced.js` (`callrecord_1` is the active tenant setting). | Deliberate (unused at runtime; `cluster.callrecord_1` owns tenant default) |
| `sarkglobal` → `TenantDetailView` / `Create` | `padminpass`, `puserpass` | `cluster` | Active in `ProvisionKernel.php:452–453, 763` and stock provisioning streams (`snom*`, `yealink*`, `fanvil*`, `grandstream*`, `Panasonic`). Updateable in `TenantController`. | Exposed as **Phone admin password** / **Phone user password** on Tenant Create/Detail Advanced (defaults 44068 / 31524). | **Done (2026-12-23)** |
| `sarkglobal` → `TenantDetailView` / `Create` | `ldapbase`, `ldaphost`, `ldapou`, `ldapuser`, `ldappass`, `ldapanonbind`, `ldaptls` | `cluster` | `ldapbase`/`ldaphost`/`ldapou` read by `ProvisionKernel.php` and streams; `ldapuser`/`ldappass` by `LDAPHelperClass.php`. Updateable in `TenantController`. | Defined in `tenantAdvanced.js` (`LDAP_FIELDS`), intentionally parked/unrendered (see `LDAP_TENANT_PANEL_PARKED.md`). | Deferred — leave parked (2026-12-23) |
| `sarkroute` → `RouteDetailView` / `Create` | `auth` | `route` | Active in `pbx3cagi.c:1118, 1128` (PIN-protected outbound route). Updateable in `RouteController`. | Missing from SPA. | Deliberate (not implementing unless customer requirement) |
| `sarkroute` → `RouteDetailView` / `Create` | `alternate` | `route` | Active in `pbx3cagi.c:1118, 1229` (alternate dial). Updateable in `RouteController`. | Missing from SPA *(also schema-only in `sail65`, not exposed in `sarkroute` UI)*. | Deliberate (not implementing unless customer requirement) |
| `sarkextension` → `ExtensionDetailView` / `Create` | `provisionwith` (`IP` \| `FQDN`) | `ipphone` | Active in `ProvisionKernel.php:729, 860` (solo LAN vs DNS `$sipdomain`/`$provurl`; ignored on fleet). Updateable in `ExtensionController`. | Exposed as **Provision with** (`IP` \| `FQDN`) on solo SIP create/detail; hidden on fleet and WebRTC. Create still seeds from `globals.fqdnprov` when omitted. | Erroneous — **done (2026-12-19)** (`pbx3api` create honors explicit value; `pbx3spa` solo SIP panels) |
| `sarkextension` → `ExtensionDetailView` / `Create` | `abstimeout` | `ipphone` | Active in `pbx3cagi.c:1099` (`0` = bar extension, e.g. billing spend limit; `NULL` = inherit `cluster.abstimeout`). Now in `Extension::$fillable` (default `null`, overriding legacy `DEFAULT 1440`), `ExtensionController::$updateableColumns`, and `save()` (`nullable\|integer\|min:0\|max:99999`). Schema default in `sqlite_create_tenant.sql:242` and `full_schema.sql:358` changed to `NULL`. | Exposed as **Call timeout (seconds)** on `ExtensionDetailView` and `ExtensionCreateView`. | Erroneous — **done (2026-12-18)** (`pbx3`, `pbx3api`, `pbx3spa`; existing DB rows with `1440` need one-shot `UPDATE ipphone SET abstimeout = NULL WHERE abstimeout = 1440` where appropriate) |
| `sarkextension` → `ExtensionDetailView` | `pkey` (rename / `newkey`) | `ipphone` | Updateable in `ExtensionController::$updateableColumns`. | Editable on `ExtensionDetailView` as **Ext Dial**. API enforces tenant `ext_len` + uniqueness and rewrites same-tenant mailbox/destination/queue/operator refs. | Erroneous — **done (2026-12-19)** (`pbx3api` `ExtensionPkeyRename`; `pbx3spa` `ExtensionDetailView`) |

---

## 2. In `pbx3` DB, missing from `pbx3spa` (unused, parked, moved, or replaced)

| Table | Column(s) | Current status / prior lock | Verdict |
|---|---|---|---|
| `globals` | `fqdninspect` | Legacy `installer.sh` / `update-fqdn-inline.sh` only (UFW replaced Shorewall). | Deliberate (UFW retired STRING / `fqdninspect`; **F2**) |
| `globals` | `fqdnprov`, `natdefault`, `natparams`, `pwdlen`, `sipdriver`, `logopts` | Unused in `pbx3` runtime (`pwdlen` deprecated; `sipdriver` is PJSIP-only). | Deliberate |
| `globals` | `bindaddr` | `GenClass.php` reads `staticipv4`, not `bindaddr`. | Deliberate |
| `globals` | `abstimeout` | Exported in `GenClass.php:1360`, unused at runtime (`pbx3cagi` reads `cluster.abstimeout` and `ipphone.abstimeout`; schema notes `**MOVED**`). Removed from `SysglobalsEditView` (2026-12-18). | Deliberate (moved to `cluster` / `ipphone`) |
| `globals` | `syspass` | Schema default `4444` (`**MOVED**`). Create seeds `cluster.syspass` from `globals.syspass` when empty. Runtime CAGI and generated `*30*`/`*31*` `${SYSPASS}` use tenant / default-tenant `cluster.syspass`. | Erroneous — **implemented 2026-12-20** (seed at create; runtime uses `cluster.syspass`) |
| `globals` | `sipflood` | Help says retired under UFW; installer forces `NO`. Hidden from `SysglobalsEditView` so SPA PUT cannot flip an unused column. | Erroneous — **implemented 2026-12-20** (hidden from System Globals) |
| `globals` | `userotp` | Referenced in `HelperClass.php` only. | Deliberate |
| `globals` | `vcl` | Referenced in `installer.sh` only. | Deliberate |
| `globals` | `voipmax` | Intentionally hidden; replaced by `maxin`/`maxout` (`CALL_CONCURRENCY_LIMITS_REQUIREMENTS.md`). | Deliberate (locked) |
| `globals` | `fqdn` | Read-only in `SysglobalsEditView` (was editable in `sarknetwork`). | Deliberate (install-time identity) |
| `cluster` | `monitor_out`, `monitor_stage`, `leasedhdtime` | Unused Monitor-path / hot-desk lease columns. Hidden from Tenant Create (Detail already omitted them). MixMonitor writes `/var/spool/asterisk/monitor/{tenant}/`. | Deliberate — **0z** (2026-12-22) |
| `cluster` | `chanmax`, `voip_max` | Intentionally hidden; replaced by `maxin`/`maxout`. | Deliberate (locked) |
| `cluster` | `include` | Replaced by `dialalias` / Site Groups. | Deliberate (locked) |
| `cluster` | `pickupgroup` | Replaced by `ipphone.named_call_group` / `named_pickup_group`. | Deliberate (locked) |
| `cluster` | `active` | API accepts YES/NO. Create/Detail expose Active (default tenant stays YES). Inactive tenants are skipped in generation. | Erroneous — **implemented 2026-12-20** |
| `cluster` | `cname`, `domain` | `domain` is the system-owned apex copied from `globals.domain` at create and used to mint FQDN. `cname` is leftover FQDN fallback, not a third tenant friendly name (identity is `pkey` / Description). | Deliberate — keep hidden. |
| `cluster` | `acl`, `camp_on_q_onoff`, `camp_on_q_opt`, `cfwdextern_rule`, `emailalert`, `extblklist`, `ext_lim`, `fqdninspect`, `mixmonitor`, `number_range_regex`, `rec_mount`, `vxt` | Unused in runtime; not in SPA. | Deliberate |
| `cluster` | `countrycode` | SPA Tenant Advanced edits numeric dial code (`44`). On Commit, GenAst maps the **default tenant** dial code to an Asterisk tone zone and writes `country=` in `/etc/asterisk/indications.conf`. | Erroneous — **implemented 2026-12-20** (Commit writer; instance-wide tones follow default tenant). |
| `cluster` | `VDELAY` | Referenced only in `ignoresAndDrops.php`. | Deliberate |
| `cluster` | `routeoverride`, `holiday_force_mode`, `holiday_force_dest` | Runtime state written by `pbx3timer.php` (not user-edited). | Deliberate |
| `ipphone` | `firstseen`, `first_provisioned_at` | Only `Last seen` and `Last provisioned` are displayed. | Deliberate |
| `ipphone` | `pjsipuser` | Deprecated; replaced by `pjsip_overlay` (exposed). | Deliberate (locked) |
| `ipphone` | `tls`, `stolen`, `stealtime`, `basemacaddr` | Unused in runtime (`transport` covers `tls`). | Deliberate |
| `ipphone` | `cellphone`, `celltwin` → AstDB `srktwin` | SPA exposes Cell phone / Cell twin. Extension create/update writes or clears AstDB `srktwin/{shortuid}` from those fields. Existing twins apply on next Save. | Erroneous — **implemented 2026-12-20** |
| `ipphonecosopen`, `ipphonecosclosed` | *(junction tables)* | Intentionally replaced by `cos_profile`. | Deliberate (locked) |
| `trunks` | `transport` | Editable on `TrunkCreateView`, **read-only on `TrunkDetailView`** (was editable in `sarktrunk`). Create-only / read-only on Detail per `PANEL_PATTERN.md`. | Deliberate |
| `trunks` | `openroute`, `closeroute`, `tag`, `moh`, `alertinfo`, `swoclip` | Inbound fields moved to `inroutes` in `pbx3`. | Deliberate (locked) |
| `trunks` | `disa`, `disapass`, `callback` | Intentionally retired (`DISA_CALLBACK_REQUIREMENTS.md`). | Deliberate (locked) |
| `trunks` | `register`, `iaxreg` | Legacy chan_sip / IAX2. | Deliberate |
| `trunks` | `cluster` | Locked to `default` (instance-owned; see `TRUNK_ROUTE_MULTITENANCY.md`). | Deliberate (locked) |
| `inroutes` | `trunkname` | Missing on both Create and Detail (`sarkddi` exposed it on both). API defaults `trunkname` to the DiD. SPA Name is `cname`. CAGI does not read `inroutes.trunkname`. | Deliberate |
| `inroutes` | `disa`, `disapass`, `callback` | Intentionally retired / hidden. | Deliberate (locked) |
| `inroutes` | `callerid`, `callprogress`, `host`, `peername`, `username`, `password`, `register`, `pjsipreg`, `iaxreg`, `privileged`, `match`, `transform`, `transport` | Trunk-table leftovers still present in `inroutes` schema; not shown. | Deliberate |
| `cos` | `defaultopen`, `defaultclosed` | Still in schema, `ClassOfServiceController::$updateableColumns`, and Vue `<script setup>` refs (`editDefaultopen`/`editDefaultclosed`); intentionally removed from template (replaced by `CosProfile*` default profile). | Deliberate (locked) |
| `agent` | `conf` | Not shown in `sarkagent` either. | Deliberate |
| `dateseg` | `datemonth`, `month` | DayTimer API accepts `datemonth` 1–31/`*` and `month` jan–dec/`*`. SPA Day timers expose Month and Date on Create/Detail/List (default `*`). Runtime matches month / day-of-week / date-of-month (`TIME_BASED_ROUTING_REQUIREMENTS.md`). | **Done (2026-12-23)** |
| `users` | `endpoint` | Leftover sail65-shaped desk number on the Sanctum user. Login key is email. | Deliberate — **out of 0y** (2026-12-23). Desk FK, privileges, and leftover cleanup live in **`INSTANCE_USER_PRIVILEGES_REQUIREMENTS.md`**. |
| `users` | `role` | Deprecated; replaced by `abilities`. | Deliberate (locked) |
| `page` | `pkey`, `pagegroup`, `active`, `cluster`, `cname`, `description` | Table still exists in `sqlite_create_tenant.sql`; no SPA panel or API route. Schema leftover stays; no panel. | Deliberate — multicast paging will not be ported (2026-12-23) |

---

## 3. Removed from `pbx3` DB (existed in `sail65` only)

Reported for completeness so nothing accidentally dropped is missed.

| `sail65` table | Removed columns / tables | Verdict |
|---|---|---|
| `globals` | `AGENTSTART`, `SIPIAXSTART`, `SUPEMAIL`, `SIPMULTICAST`, `ZTP`, `CLUSTER` (always multi-tenant), `PROXY`, `RUNFOP`, `FOPPASS`, `EURL`, `CALLPARKING`, `MONITORTYPE`, `FAX`, `FAXDETECT`, `USERCREATE`, `ASTDLIM`, `CONFTYPE`, `CFEXTRN` (superseded by `cfwdextern_rule`), `FQDNDROPBUFF`, `FQDNHTTP`, `FQDNTRUST`, `LACL`, `VCLFULL`, `HACLUSTERIP`, `HAUSECLUSTER`, `HAAUTOFAILBACK`, `HAENCRYPT`, `HAMODE`, `HAPRINODE`, `HASECNODE`, `HASYNCH` | Deliberate |
| `globals` *(unused in SARK 4.x)* | `ALERT`, `ATTEMPTRESTART`, `CDR`, `DIGITS`, `EXTLIM`, `G729`, `LKEY`, `MEETMEDIAL`, `MISDNRUN`, `NUMGROUPS`, `ONBOARDMENU`, `OPRT`, `PCICARDS`, `PKTINSPECT`, `PROXYIGNORE`, `RECRSYNCPARMS`, `RESTART`, `RHINOSPF`, `SMSALERT`, `SMSC`, `SNO`, `TFTP`, `UNDO`, `UNDONUM`, `UNDOONOFF`, `USBRECDISK`, `VLIBS`, `XMPP`, `XMPPSERV` | Deliberate |
| `Cluster` | `callgroup`, `ldapropwd`, `routeclassoverride` | Deliberate |
| `IPphone` | `location` (`local`/`remote`), `sipiaxfriend`, `channel`, `dialstring`, `externalip`, `newformat`, `openfirewall`, `twin` | Deliberate — sail65 `ipphone.twin` was unused. Live twinning is `cellphone` + `celltwin` (already in SPA). Missing AstDB `srktwin` write is the §2 Erroneous gap. |
| `IPphone_FKEY` | Entire table (per-extension BLF/DSS keys) | Deliberate |
| `Device`, `Device_FKEY` | Entire tables (dropped 2026-08-25; partially replaced by `provision_stream`, no BLF templates) | Deliberate |
| `lineIO` | `predial`, `postdial`, `custom`, `sipiaxpeer`, `sipiaxuser`, `pjsipuser` (replaced by `pjsip_overlay`), `carrier`, `carriertype`, `channel`, `closegreet`, `opengreet`, `didnumber`, `faxdetect`, `remotenum`, `routeable`, `routeclassopen`, `routeclassclosed`, `zapcaruser` | Deliberate |
| `lineIO` *(unused legacy)* | `closecallback`, `closecustom`, `closedisa`, `closeext`, `closeivr`, `closequeue`, `closesibling`, `closespeed`, `ext`, `forceivr`, `lcl`, `macaddr`, `method`, `monitor`, `openfirewall`, `opensibling`, `pat`, `provision`, `queue`, `service`, `speed`, `transformclip`, `trunk` | Deliberate |
| `Queue` | `conf` (raw `queues.conf` textarea — replaced by structured columns + `queue_overlay`) | Deliberate |
| `speed` | Entire Ring Groups table (replaced by `queue`) | Deliberate |
| `callback` | Entire table (retired) | Deliberate |
| `Carrier`, `mfgmac` | Entire tables | Deliberate |
| `ivrmenu` | `routeclass0`–`11`, `timeoutrouteclass` | Deliberate |
| `Holiday` | `routeclass` | Deliberate |
| `UserPanel`, `Panel`, `PanelGroup`, `PanelGroupPanel` | Entire tables (replaced by `users.abilities` + `allowed_clusters`) | Deliberate |
| `clid_blacklist` | Replaced by greenfield `clid_block` | Deliberate |

---

## 4. Missing panel-level directives, actions, & create-time fields

| Panel | Item / directive | `sail65` | `pbx3spa` | Verdict |
|---|---|---|---|---|
| Extensions (Detail) | Voicemail actions (`vdelete`, `vreset`) | Toggle on edit to delete messages / reset PIN | **Delete voicemail** / **Reset voicemail PIN** on Detail. API `POST extensions/{id}/voicemail-delete` and `voicemail-reset-pin`. Context is tenant shortuid; mailbox is extension pkey. | Done (2026-12-23) |
| Extensions (Detail) | Phone control (`notify`, `sync`) | Action bar buttons when qualified | **Reboot** / **Sync** on SIP desks when registered. Operator label is Reboot; the API action remains `phone-notify`. **Sync** asks the desk to reprovision in place from the provision URL the phone already knows. PJSIP `pjsip send notify <type> endpoint <peer>` via `phone-notify.sh` (Asterisk 20 CLI). Template follows harvested handset vendor when known; otherwise `general-check-cfg`. Lab reboot proven on Snom D717 and Yealink T46U (2026-12-23). | Done (2026-12-23) |
| Extensions (Detail) | VXT `rlse` | Action bar when VXT | Missing | Deliberate (VXT gone) |
| Extensions (Detail) | Cross-reference (`xref`) | Read-only reference list | Same-tenant reference list on Detail (`GET extensions/{id}/xref`). | Done (2026-12-23) |
| Extensions (Create) | Bulk create (`blksize`, `macblock`) | Supported on Create | Create **Quantity** (max 64) and optional MAC list. `POST extensions/bulk` increments start pkey. Adopt is not ported. | **Done (2026-12-23)** |
| Extensions (Create) | `adopt` | Supported on Create | Missing | Deliberate — no adopt (2026-12-23) |
| Extensions (Create) | `vxtdevice` | Supported on Create | Missing | Deliberate (VXT gone) |
| Extensions (Create) | `Custom` extension (`cdialstring`) | Supported | Missing (SIP \| WebRTC only) | Deliberate — will not port (2026-12-23) |
| Extensions (Create) | `extalert`, `sndcreds` | Present | Detail only (not on Create) | Deliberate (schema defaults; both on Detail) |
| Trunks (Create) | Separate `username`, `peername`, `privileged` | Present on Create | Detail only; Create hard-sets `username = pkey` | Deliberate (Create defaults; Detail edits all three; `privileged` is live in GenClass) |
| Trunks (Create) | `IAX2` | Supported | SIP only (`SND` / `RCV` / trusted); Detail shows leftover IAX2 as unsupported | Deferred (2026-12-23) — needed later for older-system migrate; GenClass still generates IAX |
| Trunks (Create) | `Custom`, `DAHDI` trunk types | Supported | SIP only | Deliberate |
| Inbound Routes (Create) | `description` | Detail (and often Create) | Detail-only | Deliberate (Detail has Description and Name/`cname`) |
| Inbound Routes | `trunkname`, `smartlink` | `trunkname` + `smartlink` on Create | Missing | Deliberate (`smartlink` gone; API defaults `trunkname` to the DiD; SPA Name is `cname`) |
| Network | Static IP/CIDR (`lanipaddr`), `gatewayip` | Editable | Read-only `Local IP`; editable **Static IPv4** | Erroneous — **implemented 2026-12-21**. Primary LAN stays install/netplan. Save/Commit run `apply-staticipv4.php`; boot unit re-adds the `/32`. Local IP stays the primary LAN address. Network shows header **Commit** so Save can be applied on the same panel. |
| Network | IPv4 DHCP server (`dhcpd` toggle, `dhcpstart`, `dhcpend`) | Editable | Missing | Deliberate (no PBX DHCP product; opt66 is assist-only) |
| Network | IPv6 addresses (`IPV6GUA`, `IPV6LLA`, `IPV6ULA`) | Displayed | Missing | Deferred (2026-12-23) |
| Network | `sshport` | Supported | Missing | Deliberate (Firewall panel owns :22) |
| Globals / Logs | Clear PCAP logs (`sipcapClear`) | Button in `sarkglobal` | Missing | Deferred (2026-12-23; retention ages files; Logs already arms/disarms and downloads) |
| Logs | Interactive SIP PCAP filter (`logsipfilter`) | Input in `sarkpcap` | Missing | Deliberate — keep the SIP text/pcap **list**, download, and archive for test review. Interactive filter / browser live follow is out of v1 (`HOME_SIP_LOGGING_REQUIREMENTS.md`). |
| Globals / Tenants | `countrycode` → `/etc/asterisk/indications.conf` | ISO alpha code; `sed` updates `country=` on save | Numeric dial code (`44`) on `cluster`; Commit maps default tenant code → Asterisk zone and writes `country=` | Erroneous — **implemented 2026-12-20** (same as §2 `cluster.countrycode`) |
| Certificates | Remove Let's Encrypt cert (`endLeRemove`) | Button in `sarkcert` | **Remove** on the Let's Encrypt section. `DELETE /certificates/letsencrypt` runs `le-remove.sh` then `apply-active-cert.sh`. | **Done (2026-12-23)** |
| Certificates | Custom cert input | Textarea paste | File upload | Deliberate |
| Backup | Password re-confirmation on restore | Required | No password prompt (all 5 restore checkboxes exist) | Deliberate (Sanctum session + confirm modal) |
| Firewall | Shorewall columns (`connrate`, editable `action`, `fwdest`, `fwsport`, `fworigdest`) | Separate IPv4/IPv6 Shorewall tables | Unified UFW view (`from`, `port`, `proto`, `comment`) | Deliberate (UFW allow-list; `connrate` dropped in **F10**) |
| Custom Apps (Detail) | Cross-reference (`xref`) | Read-only reference list | Same-tenant reference list on Detail (`GET customapps/{id}/xref`). | Done (2026-12-23) |
| Users (List) | One-click `resetpwd` column | On list | On `UserEditView` only | Deliberate (force-password on User Edit with confirmation) |
| Agents (List) | `Q3`–`Q6`, `PIN`, live `state` | Shown on list | List shows Q1–Q6, PIN, and live state (AstDB `{tenant}/dAgent`; **Unknown** if the PBX CLI is unavailable). | **Done (2026-12-23)** |
| Conferences (List) | `pin`, `adminpin` | Shown on list | Omitted from list (`pin`/`adminpin` editable on Detail) | Deliberate (PINs stay off the list) |
| Conferences (List) | live `status` | Shown on list | List **Status** from `confbridge list` (Idle / N parties; **Unknown** if the PBX CLI is unavailable). | **Done (2026-12-23)** |

---

## 5. Option / enum divergences

| Field | `sail65` options | `pbx3spa` options / behavior | Verdict |
|---|---|---|---|
| `cluster.callrecord_1` | `None`, `OTR`, `OTRR`, `In`, `Out`, `Both` | `None`, `Inbound`, `Outbound`, `Both` (`OTR`/`OTRR` removed; legacy `In`/`Out` normalised on load/save) | Deliberate — **0z** (2026-12-22) |
| `devicerec` (Extension) | Includes `OTR`, `OTRR` | Coerces `OTR`/`OTRR` → `Both` | Deliberate (`OTR`/`OTRR` gone) |
| `devicerec` (Queue) | Includes `OTR`, `OTRR` | Coerces `OTR`/`OTRR` → `default` | Deliberate (`OTR`/`OTRR` gone) |
| `devicerec` (Trunk / Inbound Route) | Includes `OTR`, `OTRR` | Hidden — CAGI/GenAst do not read these columns | Deliberate — **0z** (2026-12-22) |
| `cluster.play_busy`, `cluster.play_congested` | 3-way: `YES`, `NO`, `SIGNAL` | Binary: `YES`, `NO` (`1` / `0`) | Deliberate (`SIGNAL` is not supported in `pbx3cagi`). Help `SIGNAL` sentence stripped 2026-12-20 (`sqlite_message.sql` + `sqlite_update_0y_pass2_help.sql`). |

---

## 6. Whole `sail65` panels not in `pbx3spa`

### Active, parked, or partially replaced

| `sail65` panel | Purpose | `pbx3` status | Verdict |
|---|---|---|---|
| `sarkmcast` | Multicast paging | `page` table still exists; no UI or API route | Deliberate — will not port (2026-12-23). Leftover `page` table stays in schema. |
| `sarkldap` | Directory CRUD | Parked | Deferred — leave parked (2026-12-23) (`LDAP_TENANT_PANEL_PARKED.md`) |
| `sarkfail2ban` | Instance Fail2Ban status / unban / whitelist / mail toggle | **0aa** System → Fail2ban (status, unban, whitelist, Asterisk jail enable). Mail toggle not in this slice. SBC admin Fail2ban unchanged. | **0aa** on `main`; px1 solo panel look OK 2026-12-23. |
| `sarkfqdnwlist` | Dynamic FQDN whitelist (`pbx3_inline_fqdn`) | No UI | Deliberate (UFW retired STRING / `fqdninspect`; **F2**) |
| `sarkipblacklist` | IP blacklist | No UI *(distinct from `clid_block` / `ClidBlocks*`)* | Deliberate (Shorewall blacklist dropped; CLID blocks are a separate panel; host bans go through Fail2ban **0aa**) |
| `sarkpcap` | SIP PCAP log viewer / filter | Partial: arm/disarm, list/download, and archive in `LogsListView` | Deliberate — keep the Logs list for test review. Interactive viewer is out of v1. |
| `sarkshell` | Web console | Parked | Deferred (2026-12-23) |
| `sarkfreset` | Factory reset | System → Factory reset | Password confirm + pbx3 checkboxes (db, firewall baseline, backups, snaps, greets, vmail, recordings, cdrs, logs). DHCP/SSH/LDAP/hostname skipped. `POST /factory-reset`. | **Done (2026-12-23)** |
| `sarkwallboard` | AMI wallboard | Parked | Deliberate — will not port a separate panel (2026-12-23). Live board features belong on Instance **Home**. |

### Replaced, retired, deferred, or won't-do

| `sail65` panel | `pbx3` disposition | Verdict |
|---|---|---|
| `sarkcallgroup` | Replaced by `Queues*` | Deliberate (locked) |
| `sarkdevice` | Partially replaced by `ProvisionStreams*` (no BLF key templates) | Deliberate (locked) |
| `sarkreport` | Replaced by inline CSV/PDF exports on selected list views | Deliberate (locked) |
| `sarkcallback` | Retired | Deliberate (locked) |
| `sark3pcerts` | Ops-held vendor CA bundle for provision mTLS; no SPA panel today | Deferred until provisioning is offered (2026-12-23). If built: **limited scope** view / add-or-replace / remove a vendor CA. Fleet mutate stays on the SBC; the instance SPA is not the fleet CA home of record. |
| `sarkpci` | DAHDI/PCI hardware — not ported | Deliberate (locked) |
| `sarkdiscover`, `sarkphone`, `sarkreception`, `sarksupt` | Not ported / retired | Deliberate (locked) |
| `sarksplash` | Replaced by Instance **Home** (`DashboardView`). Do **not** port a separate Dashboard panel. Load graphs (when scheduled) extend Home — `HOME_CDR_LOAD_REQUIREMENTS.md`. | Deliberate (locked 2026-12-21) |

---

## 7. Moved / renamed items (not missing)

Reference only — these are present in `pbx3spa` under a different screen:

- `globals.sendedomain`: moved back from `SysglobalsEditView` → `NetworkView` alongside `globals.edomain` (2026-12-18) so both NAT/network fields live in one panel
- `globals.sitename`: `sarkglobal` → `NetworkView` (editable on solo only; read-only on fleet)
- `start` / `stop` / `reboot`: `sarkglobal` / `sarknetwork` → `DashboardView`
- SIP capture on/off (`sipcapIsOn` / `sipcapIsOff`): `sarkglobal` → `LogsListView` (`armSip` / `disarmSip`)
- Detail views at full field parity (or beyond): `Greeting`, `IVR`, `DayTimer`, `HolidayTimer`, `Conference`, `Queue`, `CustomApp`.
- `queue.greetnum`: sail65 **Preannounce** → SPA **Pre-queue greeting** (Create/Detail). Stored column and API stay `greetnum`. Help key `preannounce` (2026-12-22; operator lab OK on px1 solo).
- `queue.strategy`: SPA **Queue Strategy** (Create/Detail/List). Stored column and API stay `strategy`. Help key `queuestrategy` so Queue `?` is not the outbound-route hunt/balance text (2026-12-22; Vite lab OK against px1 solo).

---

## 8. Pass 2 Erroneous backlog

Implemented 2026-12-20. Deferred items stay listed above for later test review.

1. ~~`globals.syspass` — seed tenant syspass at create is OK; runtime CAGI and generated `*30*`/`*31*` must use `cluster.syspass`; globals must not participate.~~
2. ~~Hide `globals.sipflood` on System Globals.~~
3. ~~Expose/update `cluster.active`; Inactive suppresses generation.~~
4. ~~`cluster.countrycode` — Commit maps default tenant dial code to Asterisk zone and writes `indications.conf` `country=`.~~
5. ~~Extension Save writes/clears AstDB `srktwin` from `cellphone` + `celltwin`.~~
6. ~~Strip stale `SIGNAL` help for `play_busy` / `play_congested`.~~

---

## 9. Deferred keep-list triage (2026-12-23)

Operator verdicts on the remaining Deferred items. **To do** was the implement list; the 2026-12-23 slice is now implemented on the 0y feature branches.

| # | Item | Verdict |
|---|---|---|
| 1 | Tenant `blind_busy` | Deferred for now |
| 2 | Tenant `bounce_alert` | Deferred for now |
| 3 | Tenant `dynamicfeatures` | Deliberate — will not port to SPA |
| 4 | Tenant `padminpass` / `puserpass` | Done (2026-12-23) |
| 5 | LDAP (tenant fields + `sarkldap`) | Leave parked |
| 6 | Day timers `datemonth` / `month` | Done (2026-12-23) |
| 7 | `users.endpoint` | Out of 0y — mini-project **`INSTANCE_USER_PRIVILEGES_REQUIREMENTS.md`** |
| 8 | Extensions bulk create; `adopt` | Bulk create done (2026-12-23); adopt will not port |
| 9 | Trunks IAX2 | Deferred — needed later for older-system migrate |
| 10 | Network IPv6 display | Deferred |
| 11 | `sipcapClear` | Deferred |
| 12 | Certificates LE Remove | Done (2026-12-23) |
| 13 | Agents list extras | Done (2026-12-23) |
| 14 | Conferences live status | Done (2026-12-23) |
| 15 | `sarkshell` | Deferred |
| 16 | `sarkfreset` | Done (2026-12-23) |
| 17 | `sarkwallboard` | Won't do as a panel — features move to Home |
| 18 | `sark3pcerts` | Deferred until provisioning is offered |
