# Morse Memo: build plan

A playful web app that teaches Morse code by ear in short daily lessons. It runs entirely in the browser: no server, account or tracking. Progress lives in local storage, and the learner can back it up and restore it.

**The key idea:** Morse isn't a language. It's about 40 sounds that need to become reflexes, so the app trains the ear and measures speed as well as accuracy.

## Confirmed decisions

- Build all 10 phases as written, with one git commit per phase.
- Deliver a tested local production build for any static host. Don't publish it.
- **Mobile-first layout.** The phone is the main device, not a fallback.
- Installable from a web app manifest, and fully usable offline from the home screen.
- Use British English in the app: pounds for prices, and day before month in dates.

## 1. Principles

These settle any question the rest of the plan leaves open.

1. **Teach sound, not dots and dashes.** A is "di-dah", never "dot dash". The app never displays `.-` notation or a dot/dash chart, including in the reference section and in accessibility labels.
2. **Play letters fast, with long gaps.** Characters are sent at 20 words per minute (WPM) from day one. Only the gaps shrink as the learner improves.
3. **Never leak the answer visually.** Before an answer, nothing on screen may move in time with the tone. The lamp and mascot blink the rhythm only in feedback. The exceptions are the first introduction of a character and the opt-in flash mode (section 10).
4. **Keep lessons to 3-5 minutes,** ideally daily.
5. **Be forgiving.** There are no hearts or lockouts for mistakes. A miss means the character comes back sooner.
6. **Learners own their data.** It never leaves the device unless they export it.

### Scope

In scope: the full course, daily review, practice modes, sending, progress, backup/restore, offline use and installation.

Out of scope: accounts, cloud sync, leaderboards, push notifications, languages other than English and non-Latin Morse. The original idea of ending with live practice needs adapting without a server:

- **Messaging friends** becomes a share link that contains the message (section 7).
- **Real radio traffic** becomes a simulated radio room with static, fading and varied senders.

## 2. Tech stack

Versions were checked against npm on 21 December 2026. Commit the lockfile.

| Area | Choice | Notes |
|---|---|---|
| UI | React 19.3, TypeScript 7.1 (strict) | Function components |
| Build | Vite 8, `@vitejs/plugin-react` 6 | Static output that works on any host |
| Components | MUI 9 with Emotion 11 | Check the current MUI docs; v9 differs from older examples |
| Icons | `@mui/icons-material` 9 | **The only icon source** (section 9) |
| Routing | React Router 8, hash routing | No server rewrites; share-link contents stay out of server requests |
| State | Zustand 5 | One store with a small custom save layer, for the failure handling in section 8; lesson state stays in memory |
| Validation | Zod 4 | Validates stored data, backups and share links |
| Animation | CSS animations, `canvas-confetti` | Both respect reduced motion |
| Audio | Web Audio API, no library | Exact timing, no audio files |
| Fonts | Fontsource: Fredoka, Nunito, JetBrains Mono | Self-hosted, so they work offline |
| Offline | `vite-plugin-pwa` 2 | Precaches the whole app |
| Tests | Vitest 5, Testing Library, Playwright, axe | Section 12 |
| Lint/format | Oxlint, Prettier | `typescript-eslint` doesn't support TypeScript 7 yet |

## 3. Architecture

```
src/
  main.tsx, App.tsx, routes.tsx
  theme/        palette, typography, component overrides, motion presets
  morse/        code table, timing, sound words ("di-dah"), encode/decode  (pure)
  audio/        AudioEngine, sidetone, noise, effects, useMorsePlayer
  learning/     tuning.ts, lesson builder, grading, mastery, review
                schedule, adaptive difficulty, XP, streak                  (pure)
  content/      units, lessons, words, stories, radio exchanges
  store/        schema, progress store, migrations, backup
  features/
    onboarding/ map/ lesson/ review/ practice/ radio/ message/
    codebook/ progress/ settings/
  components/   ChunkyButton, SignalLamp, Dit, AnswerPad, Keyer,
                SpeedDial, StreakBadge, SceneBackground
  test/         fake audio clock, seeded random, state builders
```

Rules:

- `morse/` and `learning/` don't import React, the store or browser APIs. The clock and random source are passed in, so every decision is testable.
- Every adjustable number lives in `learning/tuning.ts`. Nothing is hard-coded in components.
- The lesson player is a reducer with explicit states: `ready → playing → awaiting → feedback → (next | complete)`.
- Progress is saved after each answer, so closing the tab loses at most the current question. The unfinished lesson itself restarts.

### Routes

| Route | Screen |
|---|---|
| `#/` | Map (home) |
| `#/welcome` | Onboarding |
| `#/lesson/:lessonId` | Lesson player, full screen |
| `#/test-out/:unitId` | Unit test-out |
| `#/review` | Daily review |
| `#/practice`, `#/practice/:mode` | Practice hub and modes |
| `#/m/:payload` | Open a shared message |
| `#/codebook` | Sound reference |
| `#/progress` | Stats and milestones |
| `#/settings` | Settings, backup and restore |

Unknown routes go to the map. A locked lesson URL goes to the map with a short explanation.

## 4. Morse engine

### Code table

Internal data only; learners never see this notation.

| | | | | | |
|---|---|---|---|---|---|
| A `.-` | B `-...` | C `-.-.` | D `-..` | E `.` | F `..-.` |
| G `--.` | H `....` | I `..` | J `.---` | K `-.-` | L `.-..` |
| M `--` | N `-.` | O `---` | P `.--.` | Q `--.-` | R `.-.` |
| S `...` | T `-` | U `..-` | V `...-` | W `.--` | X `-..-` |
| Y `-.--` | Z `--..` | 0 `-----` | 1 `.----` | 2 `..---` | 3 `...--` |
| 4 `....-` | 5 `.....` | 6 `-....` | 7 `--...` | 8 `---..` | 9 `----.` |
| `.` `.-.-.-` | `,` `--..--` | `?` `..--..` | `/` `-..-.` | `=` `-...-` | |
| AR `.-.-.` | SK `...-.-` | | | | |

AR (end of message) and SK (end of contact) are single run-together sounds, not two letters. In content they are written `<AR>` and `<SK>`.

Sound words are generated: a dash is "dah", a final dot is "dit" and any other dot is "di". A is "di-dah", N is "dah-dit" and S is "di-di-dit".

### Timing

With character speed `c` and overall speed `s` in WPM, where `s ≤ c`:

- Unit = `1.2 / c` seconds. Dot = 1 unit, dash = 3, gap inside a character = 1.
- Total stretched spacing per standard word: `t = (60c − 37.2s) / (s × c)` seconds.
- Gap between characters = `3t / 19`; gap between words = `7t / 19`.

Reference values for tests, at `c = 20`:

| Overall WPM | Character gap | Word gap |
|---|---|---|
| 5 | 1.60 s | 3.74 s |
| 8 | 0.89 s | 2.08 s |
| 10 | 0.65 s | 1.53 s |
| 15 | 0.34 s | 0.79 s |
| 20 | 0.18 s | 0.42 s |

### Audio

- Use one `AudioContext`, unlocked by the first tap. Resume it if the browser suspends it.
- Schedule tones on the audio clock, never with `setTimeout`. Default pitch is a 600 Hz sine wave, adjustable from 400 to 900 Hz.
- Use 5 ms fades at each end of a tone to prevent clicks.
- Static is filtered looping noise with its own gain. The radio room adds slow fading and small pitch differences between senders.
- Interface sounds use a separate volume, sound unlike Morse and never overlap a prompt.
- `play()` returns a handle with `stop()` and the exact end time. Leaving a screen, hiding the tab or starting another sound stops playback.
- If a prompt is interrupted, replay it and don't score the interrupted attempt.
- Onboarding includes a sound check, with a hint about phone silent mode and Bluetooth delay.

### Measuring response time

- Time runs from the end of the last tone to the first key or button press, corrected for `outputLatency` where available. Answers given before the tone ends count as 0.
- Replays are unlimited, but a replayed question doesn't count as fast.
- Discard timings over 10 seconds and any where the tab lost focus. Accuracy still counts.

## 5. Course

There are 46 lessons in 8 units. Each unit is a harbour stop on the game board.

| # | Stop | New characters | Example words | Finale message |
|---|---|---|---|---|
| 1 | Lantern Bay | E T A N | tea, ten, neat | AN ANT ATE AT TEN |
| 2 | Moonlit Cove | I M S O | time, moon, SOS | SOS SOS NO STEAM IN MIST |
| 3 | Echo Island | R H D L | hello, road | OLD SAILOR HEARD A HORN NEAR THE ISLAND |
| 4 | Clockwork Quay | U C W K | world, clock | WE STRUCK ROCK AND TOOK ON WATER |
| 5 | Foghorn Point | P G Y F | happy, frog | THICK FOG FOLLOW MY LAMP TO SAFETY |
| 6 | Jovial Jetty | B V J X Q Z | quiz, jovial | QUICK JOB BY BRAVE CREW ALL SAVED AT ZERO SIX |
| 7 | Number Narrows | 0-9 | times, dates, prices | LAT 51 30 N LONG 4 15 W AT 2140 |
| 8 | Radio Rock | . , ? / = AR SK, shorthand | short exchanges | A complete radio contact |

### Lessons per unit

- **Units 1-5 (5 each):** first pair, second pair, words, story, checkpoint. Pairs follow the table order, such as E T then A N.
- **Unit 6 (6):** B V, J X, Q Z, words, story, checkpoint.
- **Unit 7 (8):** 1 2, 3 4, 5 6, 7 8, 9 0, mixed numbers, story, checkpoint.
- **Unit 8 (7):** `. ,`, `? /`, `= AR SK`, shorthand one (CQ, DE, K, 73), shorthand two (QTH, QSL, RST), radio contact, checkpoint.

### Content requirements

- At least 15 words for unit 1, 40 each for units 2-6, and 3 stories per unit. Generate times, dates and prices.
- Words use only characters introduced so far. A test enforces this for every word and story.
- Unit 8 explains shorthand in plain English: CQ is "calling anyone", DE is "from", K is "over to you" and 73 is "best regards".
- Radio exchanges use clearly fictional call signs.
- Everything is suitable for all ages.

### Exercises

| Step | What happens | Unlocks |
|---|---|---|
| **Introduce** | Hear the sound once, then see the letter and sound word. Listen again as often as you like | New characters |
| **Recognize** | Hear a sound and pick from two letters, then four | Four choices need four known characters |
| **Recall** | Hear a sound and type the letter with no choices | After recognizing it twice in a row |
| **Send** | See a letter, tap it, get timing feedback | After introduction |
| **Combine** | Decode words mixing new and old letters | Every lesson |
| **Finish** | Decode a short message or story, one phrase at a time | Story lessons and checkpoints |

A pair lesson has about 25 prompts: 2 introductions, 8 recognize, 6 recall, 4 send and 5 combine. The builder stops adding prompts at 5 estimated minutes.

- Missed or slow characters return 3-5 prompts later, at most twice per lesson.
- The same prompt never appears twice in a row.
- Wrong choices favour known mix-ups once the learner is getting the easy ones right.
- For words, compare the typed answer with the original by edit distance, so one missed letter doesn't mark the rest wrong.
- Feedback shows the letter and sound word. A right answer gets a short chime but no replay, so nothing runs into the next question. A miss replays the right sound and blinks the lamp, followed by the sound they chose if it was a mix-up. "Hear it again" is always there.

### Answer input

- A word or message can't be checked until it has played to the end once; until then the button says "Still playing…". Pauses between words can last nearly 4 seconds, which sounds like the end.
- Picking a letter highlights it, and **Check** (or `Enter`) confirms it, so a mistap can be corrected. Response time is taken when the letter is picked. Speed run is the exception: it answers at once.
- Sequences show directly above the controls as they're entered: letters above the keyboard, and taps as sounds such as "di-dah" above the sending key. **Clear** starts again, and nothing is marked until **Check**.
- On phones, use the app's own on-screen keyboard; the system keyboard is slow and shifts the layout. Characters not yet learned are dimmed.
- On computers, accept the physical keyboard. Number keys choose answers when the choices aren't digits. The up arrow replays and `Enter` continues, but only while the exercise area has focus. `Tab` always moves focus as usual.

### Sending

- One large straight key works by touch, mouse or the Space bar. The tone starts on press and stops on release. Ignore key repeat, and end the tone on pointer cancel or loss of focus.
- Start with a target dot of 120 ms (10 WPM) and adapt to the learner's own pace. Sending is not expected to match the 20 WPM listening speed.
- Up to 2 units is a dot, longer is a dash. A dash of 2-4.5 dots counts as good; 3 is ideal.
- In lessons, the learner confirms with Check. In free sending, a character ends after a 3-unit pause.
- For characters made only of dots or only of dashes, use the learner's recent dot length, since there's nothing to compare within the character.
- Feedback is friendly and specific: "Hold the dah a little longer". Draw timing as plain bars after the attempt, comparing theirs with the target.
- Grade the pattern for correctness. Timing earns a bonus and never fails an otherwise correct answer.

## 6. Learning system

### Mastery and advancing

Track listening and sending separately for each character, storing the last 20 results of each.

- A character is **solid** at 90% accuracy over its last 10 or more listening answers, with a median response of 1.2 s or less for choices and 1.6 s or less for typing.
- Finishing a normal lesson unlocks the next. Finishing a checkpoint at 90% accuracy with median response inside the limits unlocks the next unit.
- A failed checkpoint gives a short "tune-up" lesson on the weakest characters, then a retry. Retries are unlimited.
- Sending never blocks progress.
- A **Relaxed timing** setting removes the speed requirement for anyone who can't answer that quickly. Accuracy still counts.

### Test-out

Experienced learners can test out of any locked unit. It uses 24 typed prompts covering every character up to that unit, requires the checkpoint standard, and gives no hints or replays. Passing unlocks that unit and earlier ones, and schedules their characters for review the next day. Failing costs nothing.

### Review

- Intervals are 1, 3, 7 and 14 days, then every 14 days. A miss resets to 1 day. A correct but slow answer repeats the current interval.
- Only the first answer for a character in a session moves its schedule.
- Sessions take up to 20 due characters, most overdue first, and add words that contain them.
- With nothing due, offer mix-up practice instead.

### Mix-ups

Record what was sent against what was answered. Seed S/H, U/V and D/B, then add 5/H, 4/V and 6/B with the numbers. Any pair confused twice in the last 20 relevant answers joins that learner's mix-up drills until they get 10 in a row right.

### Adaptive difficulty

- Aim for about 85% correct in word, story and practice exercises.
- Move along these overall speeds: 5, 6, 7, 8, 10, 12, 15, 18, 20 WPM. Character speed stays at 20.
- Every 12 answers, move up one step above 90% and down one below 75%. Never change during a prompt.
- Settings has a slider for the gaps between letters. Moving it keeps that speed and turns automatic changes off; a switch turns them back on.
- Add static only after unit 3, and only once speed has gone up twice. Remove static before reducing speed.
- Checkpoints and mastery use the learner's settled speed with no static. That keeps the 85% practice target from conflicting with the 90% needed to advance.

### Points (XP)

| Action | XP |
|---|---|
| Correct answer on a due character | 3 |
| Correct answer on a new character or mix-up | 2 |
| Correct answer on a solid character that isn't due | 1 |
| Word or phrase decoded | 1 per letter, up to 10 |
| Fast answer or well-timed sending | +1 |
| Checkpoint passed for the first time | 25 |

From the third repeat of a completed lesson in one day, only due characters earn XP.

### Streak

- One finished lesson, review or 3-minute practice session extends the day's streak.
- A freeze is earned every 7 days, with 2 held at most. It is used automatically and explained kindly on return.
- Days use the learner's local date. If the clock or time zone moves backwards, never remove streak days or award one twice.

### Milestones

First character, first word, first sentence, first clean send, each harbour stop, 5 WPM, 10 WPM, 7- and 30-day streaks, first radio contact, and the whole alphabet solid.

WPM milestones require 90% accuracy on an unseen passage of at least 25 characters at that overall speed, with no replays.

## 7. Practice

Modes unlock as the learner knows enough characters. Before that, cards explain what's needed.

| Mode | Description | Unlocks |
|---|---|---|
| Mix-ups | Fast either/or drills on confused pairs | 4 characters |
| Word stream | Continuous words at the current speed | Unit 1 |
| Storm | Decode through increasing static | Unit 3 |
| Straight key | Free sending with live decoding | Unit 1 |
| Speed run | 60 seconds of single characters, with a personal best | Unit 2 |
| Radio room | Simulated stations calling and replying; copy call signs, names and places | Unit 7 |
| Message a friend | Write or key a message and share it | Always |

### Message a friend

1. The sender writes up to 200 supported characters or keys the message by hand.
2. The app creates a link such as `#/m/<payload>`, holding a version number and base64url text. Use the device's share sheet, or copy the link.
3. The recipient presses play and decodes by ear, with no account or prior progress. A "Reveal message" button helps newcomers, followed by an invitation to start unit 1.

The screen says clearly that the message is encoded, not encrypted: anyone with the link can read it. Validate the payload, limit its length and render it as plain text.

## 8. Saved data, backup and restore

### Local storage

One key, `morse-memo`, holds a versioned object. Keep aggregates and short recent histories, not a full log, so it stays under 200 KB.

```ts
interface SaveData {
  version: 1;
  createdAt: string;                       // ISO timestamp
  lastBackupAt: string | null;
  profile: { name: string; dailyGoalXp: 20 | 40 | 60; onboarded: boolean };
  settings: {
    theme: 'night' | 'day' | 'system';
    toneHz: number; volume: number; effectsVolume: number;
    signalMode: 'sound' | 'sound+flash' | 'flash';
    vibration: boolean;
    motion: 'system' | 'reduced';
  };
  course: {
    unlockedUnit: number;
    lessons: Record<string, { completions: number; bestAccuracy: number; lastAt: string }>;
  };
  characters: Record<string, {
    introducedAt: string;
    listen: RecentResults; send: RecentResults;
    review: { step: 0 | 1 | 2 | 3; dueOn: string };        // local date
  }>;
  mixUps: Record<string, { recent: boolean[]; streak: number }>; // "H>S"
  difficulty: { overallWpm: number; staticLevel: 0 | 1 | 2 | 3 };
  sending: { dotMs: number };
  xp: { total: number; byDay: Record<string, number> };    // last 365 days
  streak: { current: number; longest: number; lastDay: string | null; freezes: number };
  milestones: Record<string, string>;                      // id -> earned at
  bests: { speedRun: number; wpm: number };
}

interface RecentResults {
  total: number;
  correct: number;
  recent: { ok: boolean; ms: number | null; kind: 'choice' | 'typed' | 'sent' }[]; // max 20
}
```

- Validate on load and run migrations in order. Keep the previous version in `morse-memo:previous` before migrating.
- If data is damaged, don't overwrite it. Offer to download the raw data, restore a backup or start again.
- If storage is full or blocked, keep running in memory and show a persistent "progress isn't being saved" warning.
- Listen for changes from other tabs. If another tab saves during a lesson, pause and offer to reload rather than overwriting.
- Request persistent storage after the first completed lesson.

### Backup

- **Download backup** saves `morse-memo-backup-YYYY-MM-DD.json`, containing the app name, format version, export time and save data.
- **Copy backup text** covers devices where file handling is awkward.
- Show the last backup date in Settings. Suggest a backup after the first unit and then every 14 active days. Reminders can be dismissed.
- Explain why it matters: clearing browser data erases progress, and Safari can remove a site's data after 7 days of browser use without a visit. Installing the app to the home screen helps, but a backup is safer.

### Restore

1. Choose a file, drop it in or paste backup text. The limit is 2 MB.
2. Validate and migrate it without touching current progress. Explain errors in plain English, including backups from a newer app version.
3. Compare the two side by side: level reached, XP, streak and date.
4. On confirmation, save current progress to `morse-memo:before-restore`, then replace it all at once.
5. Offer **Undo restore**, which stays in Settings until the next restore.

Restore replaces progress; it doesn't merge. Onboarding also offers "I have a backup". **Reset progress** offers a backup first and requires typing RESET.

## 9. Look and feel

**Theme: Night Harbour.** The learner is a new signal keeper bringing a dark harbour back to life. Each completed unit lights a stop on the map. It should feel like a chunky, glowing toy radio by the sea.

### Icons and artwork

- **All icons come from `@mui/icons-material`, in the Rounded style.** Don't draw custom SVG icons or use emoji as icons.
- Import each icon by path, such as `@mui/icons-material/AnchorRounded`, to keep development builds fast.
- Scenery is limited to CSS: gradients, soft glows, stars and simple layered waves. There are no custom illustrations.
- Generate install icons with a small script that places MUI's `CellTowerRounded` on an amber tile.

| Use | Icons |
|---|---|
| Navigation | `MapRounded`, `FitnessCenterRounded`, `MenuBookRounded`, `InsightsRounded`, `SettingsRounded` |
| Map stops 1-8 | `LightRounded`, `DarkModeRounded`, `HearingRounded`, `ScheduleRounded`, `TsunamiRounded`, `SailingRounded`, `DirectionsBoatRounded`, `CellTowerRounded` |
| Map state | `LockRounded`, `StarRounded`, `CheckCircleRounded`, `FlagRounded` |
| Stats | `LocalFireDepartmentRounded` (streak), `AcUnitRounded` (freeze), `BoltRounded` (XP), `SpeedRounded`, `EmojiEventsRounded` |
| Lesson | `VolumeUpRounded`, `ReplayRounded`, `TouchAppRounded`, `BackspaceRounded`, `CloseRounded` |
| Practice | `CompareArrowsRounded`, `GraphicEqRounded`, `RadioRounded`, `ForumRounded`, `SosRounded` |
| Backup | `DownloadRounded`, `UploadFileRounded`, `ContentCopyRounded`, `UndoRounded` |

### Dit, the mascot

Dit is a glowing harbour lamp: a round amber badge with a CSS glow and an MUI face icon.

- **Faces:** `SentimentSatisfiedRounded` (idle), `HearingRounded` (listening), `SentimentVerySatisfiedRounded` (correct), `SentimentNeutralRounded` (missed), `CelebrationRounded` (complete) and `BedtimeRounded` (streak at rest).
- **Voice:** brief, warm and a little salty. "Loud and clear!" "Foggy one. Listen again." Dit never guilt-trips anyone about a missed day.
- Dit holds still while a prompt plays, then blinks the correct rhythm in feedback.

### Colour

Every text pairing below was calculated to be at least 5:1 contrast on the background or main surface.

| Role | Night (default) | Day |
|---|---|---|
| Background | `#0B1B2B` | `#FFF6E5` |
| Surface / raised | `#13293D` / `#1B3850` | `#FFFFFF` / `#FFFFFF` with shadow |
| Text / muted | `#F4F1E8` / `#9DB4C6` | `#12304A` / `#4F6679` |
| Primary (lamp amber) | `#FFC145` | `#FFC145` fill, `#8A5200` text |
| Correct (sea foam) | `#4FE0B5` | `#0B7261` |
| Missed (coral) | `#FF7A6B` | `#B8321F` |
| Milestones (violet) | `#B69CFF` | `#5B3FB8` |

Text on amber or coral fills is dark ink, `#0B1B2B`. Correct and missed states always include an icon and words, not colour alone.

### Type, shape and motion

- **Type:** Fredoka for headings and buttons, Nunito for body text, JetBrains Mono for decoded messages. Prompt letters are at least 96 px.
- **Shape:** 20 px corners. Chunky buttons have a solid 5 px lower edge and sink when pressed.
- **Glow:** reserved for things that are live or lit: the lamp, current stop and completed stops.
- **Motion:** quick springs under 300 ms. Correct answers bounce, and misses give one gentle nudge.
- **Big moments:** completing a unit sweeps a beam across the map and lights the stop, with confetti and a short fanfare.

Build this through MUI's theme with CSS variables and component overrides, not one-off styles. Avoid a flash of the wrong theme on load.

### Screens

- **Start:** Dit lights up beside the app's name for 3 seconds each time the app opens. A tap or key press skips it.
- **Onboarding:** meet Dit, do a sound check, choose a daily goal, then learn E and T within the first minute. Alternatives: "I know some Morse" (test out) and "I have a backup".
- **Map:** a game board. Its 56 numbered squares zigzag up from Start to Finish, four across on phones and seven on wider screens, with a path joining each square to the next. The path turns amber as it's walked, and Dit is the playing piece. Squares are always taken in order, with no snakes, ladders or slides. Tapping a unit's square shows what it teaches and offers its test-out. Continue and due reviews stay in a bar in thumb reach, and streak, daily goal and XP stay at the top.
- **Lesson:** progress bar, large lamp and replay button, with the answer area in thumb reach. Feedback slides up from the bottom. Leaving asks for confirmation.
- **Lesson complete:** XP, accuracy, typical response time, characters that improved and characters coming back.
- **Codebook:** a tile per learned character with its letter, sound word and mastery. Tap to hear it. Characters not yet learned stay hidden.
- **Progress:** WPM over time, a character mastery grid, common mix-ups, a practice calendar and milestones. Charts need text summaries.
- **Settings:** sound, signal mode, appearance, daily goal, backup and restore, reset.

**Layout is mobile first.** Base styles target a 360 px portrait phone, and `min-width` breakpoints only add to them.

- Phones get a bottom navigation bar; from 900 px it becomes a side rail. Lessons are centred at a 640 px maximum.
- Answers, the sending key and the Continue button sit in the lower half, in thumb reach. A lesson exercise fits a 360 × 640 screen without scrolling, and nothing ever scrolls sideways.
- Use dynamic viewport units (`100dvh`) and safe-area insets, so browser bars, notches and home indicators never cover controls.
- The sending key and answer keyboard suppress double-tap zoom, text selection and the long-press menu. Pinch zoom stays available everywhere else.
- Nothing depends on hover.

## 10. Accessibility

- Target WCAG 2.2 AA. Everything works by keyboard, with visible focus and touch targets of at least 48 px. The on-screen keyboard is the exception: ten keys across a 360 px phone are about 30 px wide, but at least 44 px tall.
- **Flash mode** lets people who can't hear the tone learn by lamp, with optional vibration where supported. The lamp stays small (96 px maximum) because 20 WPM flashes faster than three times a second. Flash mode is off by default, shows a photosensitivity warning first, and never flashes the whole screen.
- Honour reduced motion, replacing movement and confetti with simple fades. The lamp's feedback blink becomes a steady glow with the sound word.
- Announce results politely to screen readers, never over a playing prompt. Replay buttons must not reveal the answer in their label.
- Support 200% zoom, and avoid time limits outside optional speed modes.

## 11. Privacy, security and performance

- Make no network requests after the app's own files load: no analytics, external fonts or third-party scripts.
- Ship a strict Content Security Policy that allows only same-origin scripts. Emotion requires inline styles.
- Treat backups and shared messages as untrusted input.
- **Install and run offline.** Ship a web app manifest (name, short name, `standalone` display, theme and background colours, 192 px, 512 px and maskable icons, relative start URL and scope) plus an Apple touch icon. Once saved to a phone's home screen, the app opens full screen and every feature works with no connection, including fonts and all lessons.
- Offer installation in Settings and after the first lesson: a button where the browser supports it, and Share → Add to Home Screen steps on iPhone. An iPhone home-screen app keeps its own storage, separate from Safari, so suggest installing early and explain how to move progress with a backup.
- Installation and offline use need the host to serve the app over HTTPS (or `localhost`).
- Precache the app for offline use. When an update is ready, offer it between lessons, never during one.
- Load practice, progress and radio screens on demand. Aim for under 250 KB of compressed JavaScript on first load, and Lighthouse scores of 90+ for performance and 95+ for accessibility.
- Support the current and previous major versions of Chrome, Edge, Firefox and Safari, including iOS and Android.

## 12. Testing

| Level | Coverage |
|---|---|
| **Unit** | Code table, timing reference values, sound words, sending classification, edit-distance grading, mastery, review dates, difficulty steps, XP and streaks |
| **Content** | Words and stories use only unlocked characters; lesson count is 46; minimum counts are met; lesson IDs are unique |
| **Storage** | Migrations, damaged data, full storage, backup round trip, invalid and newer backups, undo restore, two tabs |
| **Component** | Each exercise, feedback, keyboard input, on-screen keyboard and sending key |
| **End to end** | New learner finishes a lesson; checkpoint pass and fail; test-out; review on a later date; backup, reset and restore; shared message; offline reload |
| **Accessibility** | axe on every route in both themes, plus a keyboard-only lesson |

Tests use a fixed clock, seeded randomness and a fake audio layer that records scheduled tones. One test asserts that no visible element changes in time with an unanswered prompt.

Check by hand on a real iPhone and Android phone: sound unlock, silent mode, Bluetooth, keying latency and installation. Automated tests can't cover these.

## 13. Build order

Each phase ends with type checking, linting and tests passing, and a working app.

1. **Foundation.** Scaffold, theme in both modes, fonts, routing, navigation shell and test setup. *Done when* every route renders at 360 px and on desktop.
2. **Sound and Morse.** Code table, timing, audio engine and static, plus a development-only sound page. *Done when* timing tests match section 4 and tones have no clicks.
3. **Saved data.** Schema, store, migrations, failure handling, backup, restore and undo. *Done when* a backup survives reset and restore unchanged. This comes early because everything later depends on it.
4. **Learning logic.** Lesson builder, grading, mastery, review, difficulty, XP and streak. *Done when* a simulated learner can complete all 46 lessons and a struggling one never gets stuck.
5. **First playable lesson.** All six exercise types, feedback and the lesson-complete screen, with units 1-2. *Done when* a new learner can finish a lesson in 3-5 minutes on a phone.
6. **Full course.** Content for all 8 units, checkpoints, tune-ups, test-out, map and onboarding. *Done when* the content tests pass and the course is playable end to end.
7. **Review and progress.** Daily review, mix-ups, codebook, progress and milestones. *Done when* moving the test clock forward brings up the right reviews.
8. **Practice and sharing.** The remaining modes, radio room and shared messages. *Done when* a link made on one device plays on another.
9. **Polish.** Dit's lines, unit celebrations, interface sounds, flash mode, vibration and reduced motion. *Done when* the accessibility tests pass in both themes.
10. **Release.** Offline support, install icons, security policy, performance pass, cross-browser tests and a README. *Done when* the production build works offline and meets section 11.

Phases 1-6 make a complete, usable course. Phases 7-10 make it the full product.

## 14. To tune with real learners

These starting values are sensible guesses, all in `tuning.ts`:

- The 1.2 s and 1.6 s response limits, which may be hard on slower typists.
- The 90% bar for advancing and the 85% practice target.
- Prompts per lesson, against the 3-5 minute goal.
- Sending tolerance on touchscreens.
- When static first appears.
