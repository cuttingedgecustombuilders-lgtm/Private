# Weekly Horse on your own equipment (small office)

Decision (2026-11-28): used by one small office, up to 5 people on the office network, on a NAS (updated 2026-11-28; first plan was a Windows PC). No public hosting, no Supabase, Stripe or Resend.

## What changes

| Today (demo) | Self-hosted |
| --- | --- |
| Data in each browser (`localStorage`) | One database file on the office PC (SQLite), shared by everyone |
| "Viewing as" switcher, no sign-in | Real accounts: name and password per person, set by the admin. Passwords stored hashed (scrypt) |
| Roles enforced only in the browser | Roles enforced on the server for every change |
| Stripe plans, seat limits | Removed. No billing |
| Invites by email | Admin adds people in Settings and gives them a first password |
| Hosting on Vercel or Netlify | A Docker container on the NAS, reachable at `http://<nas-name>:3000` on the office network |

## How it works (so no screen has to change)

1. The server keeps the workspace data in SQLite, with a revision number.
2. When someone changes something, the browser sends only what changed (the items, cells and so on that differ), not the whole workspace. The server checks the person's role, applies it in one transaction and bumps the revision.
3. Every browser checks for a newer revision every 2 seconds and updates. Two people editing different items never collide; editing the same field, the last save wins.
4. Everyone stays signed in with a cookie. "Who am I" comes from the login, not from a switcher.

## NAS setup (what you will do once)

The NAS runs Weekly Horse as a **Docker container** (Synology Container Manager, QNAP Container Station, Unraid, TrueNAS and similar all run these).

1. Check the NAS supports Docker (most Synology "plus" models, QNAP and Unraid do; some entry-level models do not).
2. Create a shared folder for the app's data, for example `weekly-horse-data`, on a **local volume** (not a mounted network drive: SQLite can corrupt over a network share).
3. Import the Weekly Horse image (I will provide a `docker-compose.yml` and an image file that works on both Intel and ARM NAS models), mapping port 3000 and the data folder.
4. Open `http://<nas-name>:3000` and create the first admin account on the first-run screen.
5. Give the NAS a fixed address in your router, and leave the port closed to the internet.
6. Backups: use the NAS's own snapshot or Hyper Backup / Snapshot Replication on the data folder, plus a weekly copy of the database file to another place. `backup.sh` is included.

## Safety

- Never forward port 3000 on the router. If people need it from home, use Tailscale (free) instead.
- Backups: NAS snapshots of the data folder, plus `backup.sh` keeping 14 copies of the database file.
- HTTP on a private network is acceptable for a small office; for wi-fi you do not trust, add HTTPS later.

## Build steps

1. SQLite data layer, schema, revisions, `/api/sync` (read, write patches, poll).
2. Accounts: login page, password hashing, sessions, admin screen to add, reset and remove people. Roles enforced on the server.
3. Client store: load from the server, send patches, poll, drop the demo switcher and billing screens.
4. Packaging: `Dockerfile` (Intel and ARM), `docker-compose.yml`, `backup.sh`, one-page guide for your NAS model.
5. Tests: server rules (a viewer cannot write, two people editing at once, restore from backup), browser tests for sign-in and shared data between two browsers.
