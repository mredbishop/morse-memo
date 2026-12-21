# Morse Memo

Learn Morse code by ear in short, playful daily lessons. Everything runs in the browser: no server, account or tracking. See [plan.md](plan.md) for the full design.

## Run it

You need Node 22.12 or later.

```sh
npm install
npm run dev        # development server
npm run build      # production build, in dist/
npm run preview    # serve the production build
```

## Put it online

Copy the contents of `dist/` to any static host. Paths are relative, so it works from a subfolder, and no redirect rules are needed.

Serve it over **HTTPS**. Browsers only allow installation and offline use on HTTPS or `localhost`.

## Install it on a phone

- **Android:** open the site, then use Install in the app's Settings, or your browser's menu.
- **iPhone:** in Safari, tap Share, then Add to Home Screen.

After the first visit has finished loading, the whole app works offline. On iPhone, the home-screen app keeps its own progress, separate from Safari. Use a backup to move progress across.

## Progress and backups

Progress is saved in local storage under `morse-memo`. Settings has Download backup, Copy backup text, Restore and Undo restore.

If you change the shape of the saved data, raise `SAVE_VERSION` in `src/store/schema.ts` and add a step to `MIGRATIONS` in `src/store/persistence.ts`.

## Checks

```sh
npx playwright install chromium firefox   # once
npm run check                             # types, lint, unit tests, build, end-to-end tests
```

The end-to-end tests run against the production build. They read the tones the app schedules and answer from those.

## Where things are

- `src/learning/tuning.ts`: every adjustable number, such as pass marks, speeds and XP
- `src/content/`: units, words and stories. Tests check that each uses only characters taught so far.
- `src/morse/`, `src/learning/`: course logic, with no React or browser code
- `src/audio/`: sound engine
- `src/features/`: one folder per screen

Icons come from `@mui/icons-material`. Run `npm run icons` to regenerate the install icons.

## Publish to a server

Copy `.env.example` to `.env.deploy.local` and fill in your server, domain and, if you like, your site's own name. Git ignores that file. Then run:

```sh
deploy/deploy.sh
```

It builds the app and publishes it with Caddy in Docker. The server needs Docker, ports 80 and 443 open, and a DNS A record for the domain. Caddy gets and renews the HTTPS certificate, and redirects port 80 to 443. Run it again to publish an update. The version before is kept in `/srv/morse-memo/previous`.

Only `deploy.sh` uses the name you set, so development and tests always say Morse Memo.
