# Vesta: roadmap

Vesta grows from a pantry and shopping app into the hub for the week: where you'll be, what you're eating, what needs cleaning, how you're getting to work, what the weather's doing, what's in the news, where the money goes, what coffee you liked, what you lifted.

`PLAN.md` is still the architecture reference (stack, layering, data rules). This file replaces its §5 phase order. `zzz/future_plans.md` explains how each new module slots in (shared schema → `core/src/<module>/` → API router → web folder).

## How the order was chosen

- **Data before AI.** Every AI feature fills in something you can already fill in by hand. The manual version settles the schema, and that schema is exactly what the AI has to return. Building the AI first means designing the data and the prompt at the same time, which is the chaos you want to avoid.
- **Backbone before modules.** "My week" (where you are each day) is what meals, chores, commute and notifications all read, so it comes before them.
- **Rules before AI where the answer is predictable.** Reading a recipe page's built-in data, spreading chores across evenings, sorting transactions into categories, basic espresso dial-in: simple logic is free, testable and explainable. AI goes on top.
- **AI runs in the background.** The local model is slow, so AI work is a queued job that notifies you when it's done, never a page you wait on.
- **Each milestone ends with something you use every week.**
- **Your life is data, not code.** See the next section.

## Configurable from the app, not the code

Anything you'd change because your life changed is **data you edit in the app**. Only things you'd change because the code is wrong belong in code.

| Edit it in the app | Stays in code or env |
|---|---|
| Chores, how often and how long, this week's changes | How chores are spread across evenings |
| Typical week, meal slot defaults, food preferences | How slots are worked out from the week |
| Stations, commute legs, walk times, home and office | How departures and "leave by" are worked out |
| News sources, topics, briefing time | Prompts (your preferences are added to them) |
| Which notifications, at what time, quiet hours | Secrets: API keys and tokens (env) |
| Which model each AI job uses (finance is always local) | Where things run: `OLLAMA_URL`, `TZ` (env) |
| People, split rules, category rules, bank CSV column layouts | Schemas and validation |
| Coffee kit, target ratio and time | Dial-in rules |

How to do it without building a framework:
- **Settings:** each module has a zod settings schema in `shared` with sensible `.default()`s, stored as one field per module in the household's `settings` doc. A new setting needs no migration, because older docs simply get the default. One `GET`/`PATCH /api/settings/:module` route, and a plain form per module on a **Settings** page. The form and the API validate with the same schema.
- **Lists you change often** (chores, recipes, people, rules) are their own collections, with ordinary add, edit and delete screens.
- **Times in this roadmap** (07:00, Sunday 18:00, 05:30) are defaults, not constants.
- **Location:** where a feature depends on where you are (nearest station, local weather), it can use your phone's location when you ask. That's the browser's location permission in the web app now, and the phone app later. It falls back to your saved places, and your location is used for that one request, never stored.

## The order

| # | Milestone | Needs | Why here |
|---|---|---|---|
| 0 | Finish the foundations | - | Cheap now, painful later |
| 1 | Shopping list v2 | - | Quick win; meals will feed into it |
| 2 | My week + Today page | - | The backbone everything else reads |
| 3 | Recipe bank | - | Your recipes in one place. BBC Good Food links import without AI |
| 4 | Weekly meals | 1, 2, 3 | Pick recipes for the week's slots, then send them to shopping |
| 5 | AI foundation + background jobs | 2, 3, 4 | Local model first. First uses: import any recipe page, meal ideas, plain-English week |
| 6 | Chores | 2 | Spread across home evenings by rules. **Enrol in the Apple Developer Program now** |
| 7 | Phone app: notifications + NFC writing | 5 | Push for everything; the tag writer gets unblocked too |
| 8 | Commute + weather | 2 | Tube, Overground, Thameslink, forecast on Today |
| 9 | Widgets | 7, 8 | Today and the commute on your home screen |
| 10 | Daily briefing | 5 | Scheduled AI, low stakes |
| 11 | Finances (local only) | 5 | Monthly statement import, local model only |
| 12 | Coffee | (5) | Standalone; the AI part reuses 5 |
| 13 | Gym | 2 | Decide build vs keep-your-app first |
| 14 | Assistant | everything | Talk to Vesta; only worth it once there's lots to talk to |

From 8 onwards the order is yours to change: each one only needs what's above it.

---

## 0. Finish the foundations

- Install the nightly backup cron on the VM (`scripts/backup.sh`), and copy backups **off the machine** (another host, or cloud storage). Recipe, chore, coffee, gym and money history can't be rebuilt the way a pantry can. Encrypt the off-machine copy (e.g. `age`) before finance data arrives in 11.
- Add a ping to a dead-man's-switch service (e.g. healthchecks.io) at the end of the backup script, so you hear about it when the backup *stops* running.
- Rename `/list` → `/shopping` (API and web), as recommended in `future_plans.md`.
- Set `TZ=Europe/London` on the api container. Store calendar days as `"YYYY-MM-DD"` strings and weeks as their Monday date. "Today" and "07:30" then mean what you think they mean, including across the BST change.

## 1. Shopping list v2

- Add items by hand (no tag needed), delete pantry items.
- Optional: sort by category ("aisle order").
- **Done when:** the list is the only shopping list you use.

## 2. My week + Today page

The life framework. A **typical week** template you set once, and a **week plan** copied from it each Sunday and tweaked.

```ts
DayPlan     { where: "home" | "office" | "away",
              lunch: boolean,                       // defaults from `where`
              dinner: "cook" | "quick" | "none",    // hockey night → "quick"
              choreMinutes: number,                 // 0 = no chores tonight
              activities: string[],                 // "hockey", "gym"
              meals?: { lunch?: RecipeRef, dinner?: RecipeRef } }  // filled in by 4
weekTemplate { householdId, days: DayPlan[7] }
weekPlans    { householdId, weekStart: "2026-12-07", days: DayPlan[7] }
```

- One doc per week holds the plan and (from 4) its meals: embed what's read together.
- A **Today** page replaces the current home page: where you are, today's meals, tonight's chores, and later the commute, weather and briefing. This is the hub's front door. Add a bottom nav (Today · Week · Shopping · More) and per-module web folders now (see `future_plans.md` §6).
- The **Settings** page and `settings` doc start here, with the typical week as their first entry. Every later module adds its own section to them (see "Configurable from the app" above).
- **Aisles move into shopping settings**: their order and names, plus adding and removing them. Until then they're a fixed list in `packages/shared/src/schemas/ingredient.ts`. Ingredients already store the aisle id, so there's no migration, and a removed aisle falls back to "Other".
- Split `app.ts` into `apps/api/src/routes/<module>.ts` with this first new module.
- **Done when:** you fill in next week on a Sunday in under a minute.

## 3. Recipe bank

The recipes you like, saved from wherever you found them. Vesta keeps what planning and shopping need (title, servings, ingredients, tags) plus a link back. The original page stays the source of truth for the method.

```ts
recipes { householdId, title, servings, tags: string[],          // "quick", "lunch", "batch"
          ingredients: [{ raw, ingredientId?, qty?, unit? }],    // raw text always kept
          steps?: string[], rating?, timesCooked: number,
          source: { kind: "url" | "html" | "manual", url?, rawRef? },
          status: "draft" | "confirmed" }
```

This is the shape PLAN.md §3 already has.

- **Import from a link without AI.** Most big recipe sites, BBC Good Food included, embed the recipe in the page as schema.org `Recipe` JSON-LD for Google. The API fetches the page and reads that block: title, servings, ingredient lines, steps. It's instant, free and exact. To check a site, view a recipe page's source and search for `application/ld+json`.
- **Drop in HTML.** Some sites block server fetches. Upload the saved page instead, and the same reader runs on it.
- **Pages with no JSON-LD** (blogs, a photo of a cookbook page, pasted text) get AI import in 5.
- **Imports arrive as drafts** on a review screen. You match each ingredient line to an ingredient, and your choice is saved as an alias, so later imports match automatically. This matching is what makes the shopping merge in 4 work.
- Keep the raw source (the JSON-LD block or the page text, not the whole HTML) so a recipe can be re-parsed later.
- **Save from your phone:** an iOS Shortcut on the share sheet sends the Safari URL to `POST /api/recipes/imports` with the service token. Share → "Add to Vesta".
- Hand entry for family recipes: a title and ingredients is enough.
- Search by title and tag, and rate recipes.
- **Done when:** saving a recipe you like is one tap from the page you found it on.

## 4. Weekly meals

- The week plan works out the **slots**: lunches on home days, dinners on cook nights, quick ones on activity nights. You pick a recipe from the bank for each slot.
- Leftovers: a dinner can fill the next day's lunch. This is the cheapest way to cover lunches.
- **"Add this week to shopping"**: scale each recipe to its servings, merge ingredients across the week, and show a review screen with everything ticked. Untick what you already have, and the rest is added with `source.kind: "recipe"`. (Skipping pantry items automatically can wait: pantry status isn't maintained yet.)
- **"Cooked it"** bumps `timesCooked` and adds a `recipe.cooked` event. That's the second event type, so this is when `EventDoc` becomes a discriminated union (`future_plans.md`).
- **Done when:** one Sunday sitting gives you the week's meals and a shopping list.

## 5. AI foundation + background jobs

The plumbing, then three features that use it.

**Background jobs.** The `jobs` collection from PLAN.md Phase 4, run by a loop inside the API process (no separate worker container: the VM has 4 GB and it's shared with xhockey). A job is claimed with `findOneAndUpdate` (`queued` → `running`, `lockedUntil`), retried with backoff and kept when it fails. The loop runs one AI job at a time, which is all the local model can handle anyway. Each job has a `runAfter`, so "run at 06:30" is just a job with a time, and this loop is the scheduler as well. Split out `apps/worker` only if jobs start slowing the API down.

**Two models, one function.** `core/src/ai/` exposes one `generate(schema, prompt, { model })`:
- **Local (default):** Ollama on the AI box (`OLLAMA_URL`, Gemma 4 today). If you buy a Mac mini, change the URL and nothing else changes. Ollama has no login, so it should listen on the LAN only and ideally accept connections from the VM only. If the box is off, jobs wait and retry.
- **Claude (opt-in per job):** `@anthropic-ai/sdk`, model `claude-opus-5-5`, for when quality or speed is worth paying for. `ANTHROPIC_API_KEY` goes in the VM `.env`, never in the web bundle. Set a monthly spend limit in the Claude Console.
- Both get the same JSON schema, made from the zod schemas already in `shared` with `z.toJSONSchema()` (Ollama's `format`, Claude's structured outputs). What comes back is validated with the same zod schema and retried once if it's invalid.
- Log the model, duration and tokens for each call, so you can see what's slow and what costs money.

**First features:**
- **Import any recipe:** a page with no JSON-LD, pasted text or a photo → a recipe draft, using the same schema as 3 → the same review screen. The model also splits ingredient lines into qty, unit and ingredient, and suggests alias matches for JSON-LD imports.
- **Plain-English week:** "office Tue–Thu, hockey Wed, away Saturday night" → a `DayPlan[]` applied over the template → you confirm. This is the smallest possible AI feature.
- **Meal ideas:** send the slots, your recipe bank with ratings, the last 3 weeks of meals and your preferences → get a recipe from your bank for each slot (favouring ones you haven't had in a while) → accept, swap one, or ask for different ones (what you rejected goes into the next prompt). It can also suggest a new dish with a one-line reason. If you like it, find a recipe and import it, so the bank stays recipes you've actually chosen.
- Until 7 adds push, the Today page shows "ideas ready" or "recipe imported".
- Tests cover prompt building and schema validation, not the model itself.
- **Done when:** you type one sentence on Sunday and have a week of meals from your bank waiting a few minutes later.

## 6. Chores

```ts
chores { householdId, name, every: { n: number, unit: "day" | "week" | "month" },
         minutes: number, fixedDay?: 0-6, lastDoneAt?: string }
```

- **Placing chores is rules, not AI:** list the chores due this week. Put fixed-day ones first (washing on Monday). Then go biggest first, each onto the home evening with the most `choreMinutes` left. Anything not done rolls to the next free evening. That's about 40 lines of logic with one test, and it fixes "the whole reset on a Sunday".
- **All in the app:** add, edit, pause or delete chores, and change how often and how long each takes. The **this week** view lets you skip a chore, move it to another evening, or add a one-off ("defrost the freezer"). The placement rules then fill in around your changes.
- Ticking a chore off sets `lastDoneAt` and adds a `chore.completed` event, which is one more variant of the event union from 4.
- The Today page is the reminder until 7 adds push.
- **Apple Developer Program:** enrol while building this (£79/yr). Verification can take a few days, so you're ready for 7. The year starts when you pay, so don't enrol earlier unless you want NFC tag writing sooner.
- **Done when:** Sunday's plan includes tonight-by-tonight chores, and Sunday is no longer the cleaning day.

## 7. Phone app: notifications + NFC writing

`apps/mobile` grows from the tag writer into the app that lives on your phone. Its screens stay in the web app; the native app is for what only a native app can do: push, NFC, widgets.

**Swift or Expo? Stay on Expo (TypeScript).** It shares your schemas and API client, it's already started, and widgets no longer need Swift (see 9). Go Swift only if learning Swift is a goal in itself.

- **Dev build:** add a bundle ID and install a dev build with Xcode. Expo Go stops working once native modules are added (see `zzz/mobile-progress.md`). TestFlight is optional, for installing updates without the cable.
- **NFC writing:** steps 1–6 in `zzz/mobile-progress.md`, now unblocked.
- **Push:** `expo-notifications` gives the app a push token, which it sends to the API. The server sends notifications through Expo's push service: one HTTP POST, with Apple's push key set up once in your Expo account. One `notify(userId, { title, body, url })` in core is used by every module, and tapping a notification opens the matching web page.
- **Scheduled notifications** are jobs with a `runAfter`, from 5. See the notification list below.
- **"When I get home" reminders** without geofencing: an iOS Shortcuts automation (Arrive → Home) calls `/api/today` with a Cloudflare service token (as the app does) and shows tonight's chores.
- Not paying yet? Web push from the web app added to your home screen also works on iOS. Make it installable first with a manifest (`vite-plugin-pwa`), and know the catch: behind Cloudflare Access, the manifest needs `crossorigin="use-credentials"`, or a bypass rule for the manifest and icons. Native push is less fiddly and you need the account for NFC and widgets anyway.
- **Done when:** your phone tells you what to do tonight, and you write tags from the app.

## 8. Commute + weather

Both have free, open APIs. The API calls them with keys kept server-side, caches answers for ~30 s, and only shows the commute on office days.

| Need | Source |
|---|---|
| Tube, Overground, Elizabeth line, DLR: live arrivals + line status | **TfL Unified API**: free key from api-portal.tfl.gov.uk |
| Thameslink (National Rail): live departures | **Darwin "Live Departure Board"** via the Rail Data Marketplace: free sign-up. National Rail offers no formal support, so expect the odd outage |
| Weather | **Open-Meteo**: free for personal use, no key, includes Met Office models |

- **Settings page:** find stations by typing their name (TfL's stop search), build your default commute from legs (e.g. Northern line from your station heading south → Thameslink from St Pancras to X), and set walk times and your home and office locations. Nothing about your route is in the code, so moving house means editing a form.
- **Today page:** next departures on the first leg, "leave by" (next departure minus walk time), status of every line on the route, and today's forecast.
- **"Use my location":** when you're somewhere else, the phone's location finds the nearest stations (TfL's stop search also works by location) and shows their departures and the local forecast. Your saved commute stays the default.
- **Notifications:** a disruption alert on office mornings, only when a line on your route isn't running a good service. The morning summary adds the weather ("rain from 17:00, take a coat"), so hockey nights get a heads-up too.
- Weather can also feed the meal ideas in 5 (cold week → soups).
- **Done when:** you stop opening Citymapper and the weather app before leaving.

## 9. Widgets

**No Swift needed.** `expo-widgets` (stable since Expo SDK 56; you're on 58) lets you write widgets as React components with Expo UI, and they render as real SwiftUI. Dev builds only, which you have from 7.

How it works, and the one thing that shapes the design: **a widget can't fetch its own data. The app hands it content.**
- `updateSnapshot(props)` shows new content now. `updateTimeline([{ date, props }])` schedules content ahead of time.
- Because the day is planned, the app can write the whole day's timeline at once: 07:00 "Office · leave by 08:05 · 12°, rain later", 18:00 "Tonight: clean the bathroom". It rewrites the timeline whenever the app opens or a notification arrives.
- **Live train times are not a widget job.** The stretch goal for those is a **Live Activity** (the lock-screen card) on office mornings, which the server updates through Apple's push service. Same library, more server work. Do it last.
- **Done when:** a glance at your home screen tells you where you're going, when to leave and what's on tonight.

## 10. Daily briefing

- On the Settings page: add or remove news sources (RSS feed URLs), set the topics you care about and the time the briefing is ready.
- A 05:30 job fetches the last 24 h of items, removes duplicates and asks the local model for a structured briefing (items: title, two-line summary, source link). It's stored by date, shown on Today, and the morning notification links to it. Running it early leaves the slow model plenty of time.
- Summaries come only from the fetched text, and every item links to its original.
- RSS before anything cleverer: Claude's web fetch/search tools exist for sources without feeds, but RSS is free, predictable and works with the local model.
- Optional: 👍/👎 on items feeds into the next day's prompt.
- **Done when:** you read it instead of scrolling.

## 11. Finances (local only)

**How the data gets in.** Open Banking apps can connect to your bank, but they put a third party in the middle of your money data, which goes against "local only". So:
- **Monthly statement import:** on the 1st, a notification says "statements due". You download a CSV (or OFX) from each bank and upload it to Vesta. Most UK banks export CSV. Prefer it to PDF, which is the fragile route.
- If your bank offers a personal API for your own account, it can replace the download later.

```ts
transactions { householdId, accountId, date: "2026-12-01", amountPence: number,  // integers, never floats
               description, merchant?, category?, importId, hash,                  // unique index on hash
               myPence: number,                        // what it really cost you; = amountPence unless split
               owedBy?: { [personId]: number },        // pence others owe you for this
               repaymentFrom?: personId }              // money coming back, not income
```

- **Importing:** the first time you upload a statement from a bank, you tell Vesta which columns hold the date, amount and description, and it remembers that for the account. No parser code per bank. A hash of account + date + amount + description has a unique index, so overlapping statements import cleanly without duplicates.
- **Categorising is rules first:** a merchant → category map you correct as you go (saved like ingredient aliases). The local model only guesses merchants the rules don't know, and you confirm.
- **Shared bills.** You pay bills in full and get some back later (housemates for bills, your partner for shared spending). Without handling this, every report double-counts: the full bill looks like your spending, and the money coming back looks like income.
  - Settings list the people (each housemate, your partner). Split rules work like category rules: "Thames Water → split 3 ways with housemates", "Tesco → half with partner". Each rule sets `myPence` and `owedBy` on import, and you can override any single transaction.
  - Incoming payments from those people (matched by payer name) are marked `repaymentFrom`. They're excluded from income.
  - **Keep a running balance per person instead of matching each repayment to a bill**: what they owe = everything in `owedBy` minus everything they've repaid. This works however people pay (lump sums, rounded amounts, late), and it gives you "Partner owes you £43" for free.
  - If you already track splits in an app like Splitwise, importing its export may be easier than writing split rules.
- **Monthly report (a job):** spending by category **using `myPence`** against the last 3 months, what each person owes you, recurring payments and subscriptions (same merchant, similar amount, monthly), and the local model's suggestions on where to cut back.
- **Local only, enforced:** the finance module calls `generate` with the local model in code, with no option to switch it to Claude. Account numbers are stripped before anything reaches a prompt.
- **Network path:** the Cloudflare Tunnel decrypts traffic at Cloudflare. If "local only" includes that, make finance reachable only over Tailscale or your LAN, with the API refusing finance routes that arrive through the tunnel.
- **Done when:** each month you get a page that says where *your share* of the money went, who still owes you, and what to cut.

## 12. Coffee

```ts
coffeeBeans  { householdId, roaster, name, origin?, process?, roast?, roastDate?,
               roasterNotes: string[], status: "wishlist" | "owned" | "finished" }
coffeeBrews  { householdId, beanId, at, method, grind, doseG, yieldG, timeS,
               taste: "sour" | "bitter" | "balanced" | "weak", liked: boolean, notes? }
```

- Brews go in their own collection (`future_plans.md` explains why). Your machine and grinder go in settings.
- **Dial-in hints as rules first:** target ratio and time. Sour or fast → grind finer. Bitter or slow → grind coarser. You learn the mechanics, and the rules are right most of the time.
- **AI on top:** "next shot" advice from the last few brews of this bean on *your* grinder; "beans you'd probably like" from what you've liked; wishlist suggestions.
- Free link between modules: an NFC tag on the bean jar → the existing scan flow → shopping list.
- **Done when:** you log every bag, and the app can tell you which beans you like.

## 13. Gym

- Gym days already exist as `activities` in the week plan (2).
- **Decide first:** if you already log workouts in an app you're happy with, keep it, and Vesta just shows gym days. Building a workout logger that beats a dedicated app is a lot of UI work.
- If you do build one: routines (lists of exercises), sessions (sets of reps × kg), "last time" shown next to each exercise, and a weekly AI note on progression or deload.

## 14. Assistant (later)

- An MCP server over the `core` functions, so you can use the Claude app with Vesta ("add oat milk", "what's for dinner tomorrow", "move hoovering to Thursday"). Or a chat box inside Vesta, run on the local model. Both reuse the same core functions, which is why business logic stays out of routes and components. Finance is never exposed to Claude.
- A **Sunday review**: last week's chores done, meals cooked and coffees rated → suggestions for next week.

---

## Notifications, all in one place

All go through one `notify()` (7). On the Settings page, each type can be switched on or off and given its own time, and there are quiet hours. The times below are only defaults. Before 7, the Today page shows the same things.

| Notification | Default time | From |
|---|---|---|
| Plan your week | Sunday 18:00 | 2 |
| AI job finished (recipe imported, meal ideas, week parsed) | When done | 5 |
| Morning summary: where, meals, weather, briefing link | 07:00 | 2, 8, 10 |
| Line disruption on your route | Office mornings, only if not good service | 8 |
| Tonight's chores | Home evenings ~18:30, or on arriving home (Shortcuts) | 6 |
| Statements due | 1st of the month | 11 |
| Monthly money report ready | After the import | 11 |

## Infrastructure checklist

| Thing | When | Notes |
|---|---|---|
| **Auth** | Already done | Cloudflare Access *is* your login, and service tokens cover the app and Shortcuts. Real user identity is needed only when a second person uses Vesta: read it from the Access JWT (`Cf-Access-Jwt-Assertion`, verified with `jose`) instead of building login. Until then, `HOUSEHOLD_ID`/`USER_ID` from env is fine |
| Off-machine backups | 0 | Before any history you can't rebuild. Encrypted before 11 |
| Backup / job monitoring | 0, then 5 | A dead-man's-switch ping from the backup and from the job loop |
| Timezone + date format | 0 | `TZ=Europe/London`, `"YYYY-MM-DD"` days, Monday weeks |
| Settings page + doc | 2 | One zod schema per module with defaults; each module adds its section. See "Configurable from the app" |
| Fetching other sites | 3 | Recipe pages fetched server-side, with a short timeout and a size cap. HTML upload is the fallback when a site blocks it |
| Event types as a union | 4 | Second event type arrives with "cooked it" |
| Jobs + scheduler | 5 | One loop in the API process, one AI job at a time |
| AI endpoints | 5 | `OLLAMA_URL` (LAN only, no auth, so firewall it to the VM), optional `ANTHROPIC_API_KEY` with a spend limit |
| Apple Developer Program | During 6 | £79/yr; allow a few days for verification |
| Push | 7 | Expo push service; APNs key set up once |
| Transport + weather keys | 8 | TfL app key and a Rail Data Marketplace key in env; Open-Meteo needs none |
| Tailscale | 11 | Only if finance must avoid the tunnel |
| Memory budget | Ongoing | Add no new containers. If the VM gets tight, move Vesta to its own LXC (`compose.prod.yml` is already self-contained) |
| Privacy | 5 | Background jobs default to the local model. Claude is opt-in per job, and finance can never use it |

## Where PLAN.md's phases went

- **Phase 2** (PWA, manual add, aisle sort, pantry view): 1, and 7 (the native app takes over the home-screen role). Live sync between phones and a second user: only when someone else uses it.
- **Phase 3** (recipes): 3 and 4.
- **Phase 4** (jobs, worker, AI recipe import): JSON-LD import moves up to 3; jobs and AI import are 5. The worker runs inside the API for now.
- **Phase 5** (smarter shopping): after 5. "Running low" from scan history and "what can I cook" become useful once meals exist.
- **Phase 6** (native app): 7 and 9.

## Not building

- **A Swift app.** Expo covers push, NFC and widgets in TypeScript.
- **A copy of every recipe site.** The bank keeps what planning needs plus a link back.
- **A calendar module.** If you want meals and chores in Apple Calendar, publish an ICS feed. It needs an Access bypass with a secret URL, because Calendar can't log in.
- **Geofencing.** iOS Shortcuts does "arrive home".
- **Bank connections through an aggregator.** Statements keep the money data local.
- **A vector database or embeddings.** Every recipe, coffee and month of spending fits in one prompt.
- **Microservices, a plugin registry, a package per module.** See `future_plans.md`.
