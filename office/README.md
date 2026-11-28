# Weekly Horse for your office: setup guide

This runs Weekly Horse on one PC in your office. Everyone else opens it in their browser. Nothing goes on the internet and nothing is sent to anyone. Your data is one file on that PC.

## You need

- A Windows PC that stays on during work hours, on your office network.
- Node.js 22.13 or newer (the "LTS" download at https://nodejs.org).

## Set it up (about 10 minutes)

1. Copy the whole `weekly-horse` folder to the PC, for example to `C:\WeeklyHorse`.
2. Double-click **office\setup.bat**. It installs and builds. Wait for "Done".
3. Double-click **office\start.bat**. Leave the window open.
4. On that PC open http://localhost:3000. The first screen asks you to create the first account. That person is the **admin**.
5. Add everyone else in **Settings > People**: their name, a sign-in name and a first password. Pick a role:
   - **Admin**: everything, including adding people.
   - **Member**: add and change work.
   - **Viewer**: read only.

## Let the others in

1. On the PC, right-click **office\allow-network.bat** and choose "Run as administrator". It opens port 3000 to your office network only.
2. Others open `http://<the PC's name>:3000` (the name shows when you run start.bat). If that does not work, use the PC's address instead, like `http://192.168.1.20:3000`. In your router, give the PC a fixed ("reserved") address so it never changes.

## Keep it running

- Right-click **office\autostart.bat**, "Run as administrator": Weekly Horse then starts by itself when the PC starts.
- In Windows power settings, set the PC to never sleep while plugged in.

## Back up your data

- Double-click **office\backup.bat** to save a copy of your data in the `backups` folder (the newest 14 copies are kept). You can pass a folder: `office\backup.bat D:\Backups` or a cloud-synced folder.
- To run it every night: Task Scheduler > Create Basic Task > Daily > start a program > `office\backup.bat`.
- To restore: stop Weekly Horse, copy a backup over `data\weekly-horse.db`, start it again.
- Also back up the PC itself (Windows File History or your usual backup). One PC can fail.

## Safety

- Do not forward port 3000 on your router. That would put your data on the internet. If someone needs it from home, install Tailscale (free) on the PC and their computer, and use the PC's Tailscale name.
- Passwords are stored scrambled, never as typed. An admin can reset anyone's password in Settings > People.
- This is plain HTTP on your own network, which is normal for an office. Do not use it over public Wi-Fi.

## Updating

Stop it, copy the new folder over the old one (keep your `data` folder), run `office\setup.bat`, then start again. Your data is untouched.
