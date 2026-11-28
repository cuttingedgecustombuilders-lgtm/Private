# Weekly Horse on your own equipment (small office)

Decision (2026-11-28): used by one small office, up to 5 people on the office network, on a Windows PC that stays on (confirmed 2026-11-28 after briefly considering a NAS). No public hosting, no Supabase, Stripe or Resend.

## What changes

| Today (demo) | Self-hosted |
| --- | --- |
| Data in each browser (`localStorage`) | One database file on the office PC (SQLite), shared by everyone |
| "Viewing as" switcher, no sign-in | Real accounts: name and password per person, set by the admin. Passwords stored hashed (scrypt) |
| Roles enforced only in the browser | Roles enforced on the server for every change |
| Stripe plans, seat limits | Removed. No billing |
| Invites by email | Admin adds people in Settings and gives them a first password |
| Hosting on Vercel or Netlify | `npm run build` then one start script, reachable at `http://<pc-name>:3000` on the office network |

## How it works (so no screen has to change)

1. The server keeps the workspace data in SQLite, with a revision number.
2. When someone changes something, the browser sends only what changed (the items, cells and so on that differ), not the whole workspace. The server checks the person's role, applies it in one transaction and bumps the revision.
3. Every browser checks for a newer revision every 2 seconds and updates. Two people editing different items never collide; editing the same field, the last save wins.
4. Everyone stays signed in with a cookie. "Who am I" comes from the login, not from a switcher.

## Windows PC setup (what you will do once)

1. Install Node.js LTS from nodejs.org.
2. Copy the `weekly-horse` folder to `C:\WeeklyHorse`.
3. Run `setup.bat` (installs, builds, creates the first admin account).
4. Run `start.bat`, or install it as a Windows service so it starts at boot (`install-service.bat`).
5. Give the PC a fixed address (or a name) in your router, and allow port 3000 in Windows Firewall for the private network only.
6. Other computers open `http://<pc-name>:3000`.

## Safety

- Never forward port 3000 on the router. If people need it from home, use Tailscale (free) instead.
- Backups: a nightly copy of `data\weekly-horse.db` to another drive or cloud folder. `backup.bat` does this and keeps 14 copies.
- HTTP on a private network is acceptable for a small office; for wi-fi you do not trust, add HTTPS later.

## Build steps

1. SQLite data layer, schema, revisions, `/api/sync` (read, write patches, poll).
2. Accounts: login page, password hashing, sessions, admin screen to add, reset and remove people. Roles enforced on the server.
3. Client store: load from the server, send patches, poll, drop the demo switcher and billing screens.
4. Windows scripts: `setup.bat`, `start.bat`, `install-service.bat`, `backup.bat`; one-page guide.
5. Tests: server rules (a viewer cannot write, two people editing at once, restore from backup), browser tests for sign-in and shared data between two browsers.

## Status (2026-11-28): built, tested here, not yet run on your PC

Built and passing: SQLite data and sync (`lib/server/office/`, `lib/sync.ts`), sign-in and first-run setup, roles enforced on the server, People and password screens in Settings, live updates between browsers, Windows scripts and a plain-English guide (`office/README.md`), a backup script tested against a live database.

Tests: 13 office server tests (including a deliberately broken rule that they caught), 5 two-browser tests with accessibility scans (`npm run test:office-e2e`), and the 164 demo browser tests still pass.

Not tested, because it needs a real Windows PC: `setup.bat`, `start.bat`, `allow-network.bat`, `autostart.bat`, `backup.bat`. They are short and standard, but expect to need one fix on first run. Send me any error text.

Left out in office mode on purpose: billing and plans, email invites, public forms (anyone outside the office cannot send into a board), and the "Viewing as" switcher.

Known limits: two people editing the same field at the same moment: the last save wins. No password recovery by email: an admin resets it. HTTP only on the office network.
