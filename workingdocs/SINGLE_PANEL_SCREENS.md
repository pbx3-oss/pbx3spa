# Single-panel screens (no List/Create — one screen per resource)

**Purpose:** Plan and track the single-screen panels ported from the legacy PBX admin UI. These are **singleton** or **single-view** panels: one route, one view, no list/detail/create split. See PANEL_PATTERN.md § "Singleton / edit-only panels" for the pattern (SysglobalsEditView is the reference).

**Open backlog:** **`LEGACY_PBX_PANEL_BACKLOG.md`**

---

## Panel list (11 screens)

| # | Panel name       | previous PBX source    | pbx3api status | Notes |
|---|------------------|----------------|----------------|-------|
| 1 | **Home**         | sarkglobal (part) | ✅ syscommands (pbxrunstate, commitstatus, commit, start, stop, reboot) | **DashboardView** — PBX status + Start/Stop/Reboot; **Commit** also in **AppLayout** topbar on config routes. **Still optional:** expand Dashboard as a **hub** with prominent links to IP Settings, Firewall, Backup, Certificates, Logs, etc. (see § Implementation order). |
| 2 | **IP Settings**  | sarknetwork    | ✅ API + panel | **Done.** Single-screen at `/ip-settings`. Binding (bindaddr, bindport, tlsport, staticipv4), NAT (natdefault, natparams), Site (sitename), System read-only (hostname, local_ip, public_ip, mac from sysnotes). No FQDN/fqdninspect/fqdnprov (moving elsewhere). See NETWORK_AUDIT_PROTOTYPE.md. |
| 3 | **IPv4 Firewall**| Shorewall UI   | ✅ firewalls/ipv4 (GET, POST, PUT restart) | Single screen: load rules array, edit (e.g. textarea or line-by-line), Save, Restart. |
| 4 | **IPv6 Firewall**| Shorewall6 UI  | ✅ firewalls/ipv6 (GET, POST, PUT restart) | Same as IPv4, separate endpoint. |
| 5 | **Backup/restore** | sarkbackup   | ✅ backups + snapshots APIs | **Done.** Single panel with two cascaded sections: Backups (create, upload, download, restore with options, delete) and Snapshots (create, upload, download, restore DB only, delete). Route `/backup`, view `BackupView.vue`. API: backups + snapshots; both use syshelper for privileged file ops. See PANEL_PATTERN § Single-screen panels with cascaded sections. |
| 6 | **Asterisk Files** | sarkedit     | ✅ astfiles (GET list, GET show, PUT update) | **Done.** Two-panel: list (table Filename + Read-only, Commit button) and detail (view/edit one file; read-only files view-only, others editable). Routes `/asterisk-files`, `/asterisk-files/:filename`. Hardcoded read-only list in API. See DATA_DRIVEN_LIST_POLICY_PROJECT.md for future data-driven approach. |
| 7 | **Certificates** | sarkcert       | ✅ API + panel | **Done.** TLS server certs. Route `/certificates`, CertificatesView.vue. API: certificates/active, letsencrypt, letsencrypt/setup, letsencrypt/renew, **DELETE letsencrypt**, custom (GET/POST/DELETE). **Docs (pbx3 repo):** `TLS_AND_CERTIFICATES.md` → `CERTIFICATES_PANEL_AND_API.md`. |
| 8 | **Certs (3rd Party)** | third-party certs panel | ❌ No API   | **Separate panel.** Manufacturer CA certs (e.g. Snom, Yealink) for verifying provisioning streams: back-check that requests come from real phones, not bad actors. View, save, remove bundle. Not part of Certificates panel. |
| 9 | **Factory Reset** | factory reset    | ✅ API + panel | **Done (2026-12-23).** System → Factory reset. Password confirm + checkboxes (db, firewall baseline, backups, snaps, greets, vmail, recordings, cdrs, logs). DHCP / SSH / LDAP / hostname skipped. `POST /factory-reset`. |
| 10| **Logs**         | sarklog        | ⚠️ Partial     | **API:** GET /logs (returns minimal `{ "Log": "Master.csv" }`), GET /logs/cdrs{limit} (CDR CSV download). **previous PBX:** Table of log files (asterisk/messages, asterisk/full, cdr-csv/Master.csv, queue_log, syslog, shorewall.log, siplog, mail.log, fail2ban.log, auth.log) with View tail + Download. To match previous PBX: extend API (list log files, tail endpoint, download per file) or ship with CDR only first. |
| 11| **SIP PCAP logs** | packet capture       | ❌ No API      | **previous PBX:** List files in /var/log/siplog (name, size, modified, Download). SIP capture files. API would need: list siplog files, download file. |

---

## Implementation order (suggested)

1. **Home (Dashboard)** — Build out as hub: keep PBX status + Commit/Start/Stop/Reboot; add a "Single panels" / "System" section with links to: IP Settings, IPv4 Firewall, IPv6 Firewall, Backup/restore, Certificates, Certs (3rd Party), Factory Reset, Logs, SIP PCAP. (Placeholder links for panels without API.)
2. **Panels with existing API:** IPv4 Firewall, IPv6 Firewall, Backup/restore — add routes, nav, and views.
3. **Logs** — Use existing API (CDR download, minimal index); optional later: extend API for full log list/tail/download.
4. **Panels needing API first:** IP Settings, Certificates, Certs (3rd Party), Factory Reset, SIP PCAP — add placeholder views and nav; implement when API is available.

---

## previous PBX reference (file paths)

| Panel       | previous PBX path |
|------------|-----------|
| Home / Globals | `sarkglobal/view.php` |
| Network / IP  | `sarknetwork/view.php` |
| Backup/restore| `sarkbackup/view.php` |
| Asterisk Files | `sarkedit/view.php` |
| Certificates  | `sarkcert/view.php` |
| 3rd Party Certs | `third-party certs panel/view.php` |
| Factory Reset | `factory reset/view.php` |
| Logs        | `sarklog/view.php` (log file list + tail via srkFileTailClass) |
| SIP PCAP    | `packet capture/view.php` (file list in /var/log/siplog + download) |

Firewall: previous PBX uses Shorewall config files; pbx3api FirewallController reads/writes `/etc/shorewall/pbx3_rules` and `/etc/shorewall6/pbx3_rules6`.

---

## Route and nav (pbx3spa)

- **Home:** `/` (DashboardView) — already default.
- **Single panels** (suggested paths):  
  `/ip-settings`, `/firewall/ipv4`, `/firewall/ipv6`, `/asterisk-files`, `/backup`, `/certificates`, `/certificates/3rd-party`, `/factory-reset`, `/logs`, `/logs/sip-pcap`.

Nav: Either group under "System" or "Single panels" in the sidebar, or add each to the main nav. Current nav has Home, Tenants, Extensions, … System Globals; we can add a subsection or separate links for Firewall, Backup, Logs, etc.

---

---

## Old Home (sarkglobal) vs current API

**What the old Home panel shows:**

1. **Action bar:** Reboot, SIP CAP on/off (start/stop siplog service), Start PBX, Stop PBX.
2. **Form actions:** Update (save globals), Commit (run generator + reload).
3. **Full globals form:** General Settings, PBX Services, Continuous SIP PCAP Logging (logsipfilesize, logsipnumfiles, logsipdispsize + “Clear PCAP logs” button), Control, LDAP, SIP driver, Phone Browser Security, User Services — all from `globals` table.

**Covered by current API (no changes needed):**

- **PBX run state** — `GET syscommands/pbxrunstate` (returns `{ pbxrunstate: true|false }`; frontend should map to “Running”/“Stopped”, see note below).
- **Commit status** — `GET syscommands/commitstatus` → `{ dirty: boolean }`.
- **Commit** — `GET syscommands/commit`.
- **Start / Stop / Reboot** — `GET syscommands/start`, `syscommands/stop`, `syscommands/reboot`.
- **All globals form data** — `GET / PUT sysglobals` (already used by System Globals panel). Home does not need to duplicate the full form; link to System Globals for editing.

**Missing from API (would need new syscommands or similar):**

- **SIP CAP (SIP PCAP logging) service state** — previous PBX uses `/opt/<legacy-pbx>/service/srk-ua-siplog/down` (file exists ⇒ service off). Would need e.g. `GET syscommands/sipcapstatus` → `{ running: boolean }`.
- **SIP CAP Start / Stop** — previous PBX: `sv u srk-ua-siplog` / `sv d srk-ua-siplog` and touch/rm `down` file. Would need e.g. `GET syscommands/sipcap?action=start|stop` or separate endpoints.
- **Clear PCAP logs** — previous PBX: stop service, `rm -rf /var/log/siplog/*`. Would need e.g. `GET syscommands/sipcapclear` or include in sipcap action.

**Conclusion:** Everything on the old Home except **SIP CAP on/off** and **Clear PCAP logs** can be done with the current API. For full parity, add 2–3 syscommand-style endpoints (sipcap status, start/stop, clear). Optional: have `pbxrunstate` also expose `running` so the frontend can use one name (or fix DashboardView to use `pbxrunstate`).

---

## References

- **PANEL_PATTERN.md** § Singleton / edit-only panels (SysglobalsEditView).
- **pbx3api/docs/general.md** — Firewalls, Backups, Logs/CDRs, sysglobals.
- **pbx3api/docs/routes-data-vs-operational.md** — Data vs operational split.
