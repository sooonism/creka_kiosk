# SOP: photobooth event (kiosk prep + post-event)

Every photobooth event has three things to prepare and two things to collect afterwards.
Worked example: NKOB x Leftovers, 2026-12-19/20, kiosk `orangepi-4pro`. Hosts and paths: see `DEPLOY.md`.

Pick two names first: the **event slug** (`leftovers`, lowercase, `a-z0-9-`) and the **kiosk id** (`orangepi-4pro`).

## Before the event

### 1. Kiosk screen (straight into the Pi module)
1. In `src/components/CamWithNkob.svelte` set `EVENT = "<slug>"` (new slug = fresh empty photo folder, old photos untouched; photos go to `_events/<slug>/<kiosk>/<date>/`) and `LOGO` (put the logo PNG in `public/img/demo/camwithnkob/`; it replaces the caption on the polaroid and the preview strip).
2. `npm run build`, then `bash deploy.sh` (restarts the `creka-kiosk` container; wait ~10 s, `curl` the page for 200).
3. Make the Pi open the module. Autostart URL must be `https://kiosk.creka.online/demo/camwithnkob/?kiosk=<kiosk-id>&mode=actual` (see `DEPLOY.md`, "Kiosk device (Orange Pi 4 Pro)", for editing it and the no-reboot apply steps).
4. Reload the Pi so it fetches the new build: dashboard **Reload page** on the kiosk card, or `ssh orangepi@100.87.33.58 'pkill -x chromium'` (the autostart loop relaunches it). Check `curl localhost:9222/json` on the Pi shows the right URL.
5. A full reboot needs the sudo password and a real terminal: `ssh -t orangepi@100.87.33.58 'sudo reboot'`.
6. Take one test photo on the kiosk: polaroid shows the logo, the QR appears at once, a new file lands in `_events/<slug>/<kiosk>/<today>/`.

### 2. Designer login and designer screen
1. Designer page: `https://kiosk.creka.online/demo/camwithnkob/designer`. Sign in with the Creka email OTP; any Creka **backend admin** can edit (no `DESIGNER_SECRET`, no email list). Do this the day before, not at the venue.
2. Prepare in the designer: background, expression poses (keep 2+), idle covers, alert cover and message, nkob positions, caption list. Save; the kiosk picks it up on its next page reload (step 1.4).
3. Check on the kiosk, not only in the designer: background, idle screen, alert cover.
4. Uploads and `config.json` live in `_design/` on the kiosk server and survive redeploys.

### 3. Claim page (what guests scan to get the photo)
1. The QR on the polaroid opens `https://kiosk.creka.online/photo?id=<id>&kiosk=<kiosk>&event=<slug>&s=qr`. It must carry `event=<slug>` or the page looks in the wrong folder.
2. Event wording: default WhatsApp/Instagram caption and hashtags are in `src/components/PhotoView.svelte` (`waCaption`, `igCaption`). Update for the event and `deploy.sh`.
3. Test with a phone: scan the QR from the kiosk, photo loads, Save works, WhatsApp opens with caption + link, Instagram copies caption.

## After the event

### 4. Download all event photos
```
cd <repo>; set -a; source .env; set +a
mkdir -p ~/Downloads/<slug>-<date>
ssh -i "$DEPLOY_SSH_KEY" $DEPLOY_SSH_USER@$DEPLOY_SERVER \
  'cd creka/kiosk/captures/_events/<slug>/<kiosk>/<date> && tar cf - --exclude="*.thumb.jpg" .' \
  | tar xf - -C ~/Downloads/<slug>-<date>
```
(no `rsync` on the server). Repeat per date folder (`ls` the `<kiosk>` folder for dates). The server copy is the only other copy: there is no backup of the captures folder.

### 5. User interaction list (PDF)
Source: backend table `photobooth_events` (kiosk, type = open / whatsapp / instagram / save / profile / creka / sponsor, photo id, source = qr / wa, time). Not in the kiosk server. Counts per type and per photo come from a read-only Ecto query run on `minda-vps` through the running container (`docker exec creka_backend bin/creka_backend rpc ...`), or from the kiosk card in `/admin/dashboard`. Filter by kiosk id and date range of the event.
Report contents: photos taken (per day/hour, from `index.jsonl`), QR opens, WhatsApp / Instagram / Save taps (total and distinct photos). Note it counts taps, not confirmed sends, and not people.
PDF: write the report as HTML/Markdown, then print to PDF (Chrome: Print > Save as PDF).
**Not automated yet:** the query is run by hand each time; save it as a script under `scripts/` when the next event needs it.
