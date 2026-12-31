# Day planner

A Next.js planner for a 9-hours-a-day, 5-days-a-week job. Data is saved in the browser, and also in your Supabase account if you set one up, so every device shows the same planner.

    npm install
    npm run dev      # http://localhost:5240
    npm test         # scheduling rules
    npm run build

- `src/lib/time.ts` reads typed schedules, tasks and holiday lists
- `src/lib/engine.ts` suggests times, moves blocks, replans when late
- `src/lib/store.ts` holds saved data, undo and the 8-hour sleep rule
- `src/components` has one file per page, plus the landscape, icons and `Art.tsx`, the pictures used in the sideways day
- `src/lib/routine.ts` builds the first version of a usual day; `src/lib/dial.ts` turns clock hands into times.
- `src/lib/glance.ts` works out the day ring, the mood weather and the week in three cards. Stats has one question for each tab: Now, Time, Feelings, Rewards, Look back.
- `src/lib/report.ts` makes the weekly report from the done and missed marks. It is ready on Sunday at 5 pm.
- `src/lib/quick.ts` lightens a low energy day and picks something for a short gap; `src/lib/sound.ts` makes the focus sounds.
- `src/lib/dates.ts` holds the calendar facts, adding to a day and moving things between days; `src/lib/scale.ts` keeps short blocks readable in the schedule; `src/components/Sym.tsx` lists the interface icons.
- `src/lib/buy.ts` keeps the monthly buying list and decides when to remind you; what was not bought moves on to the next month.
- `src/lib/money.ts` keeps bills, subscriptions, small spending and the monthly budget. A stopped or changed subscription never changes what was already paid.
- `src/components/Splurge.tsx` is the character stepping in when something is too big for the month (`fit` in `budget.ts` decides).
- `src/lib/piggy.ts` and `src/components/Piggy.tsx` are the piggy bank: skipped things and days under the daily amount fill it, and he smashes it when the goal is reached.
- `src/lib/thief.ts` and `src/components/Thief.tsx` are the bedtime thief: he turns up when something would run past bedtime and shows the sleep it costs.
- `src/lib/late.ts` lays the rest of the day out again after a late start or late work, and finds what is still open when you run late. It only proposes. `components/Fix.tsx` is the window that corrects an expense, a price or a bill.
- `src/lib/known.ts` is the one list of activities the planner recognises by name, with the icon, picture and colour. Add a line there to teach it a new one.
- `src/lib/grow.ts` holds the list of things that move you forward (resume, portfolio, projects, study) and suggests the most neglected ones when time is free.
- `src/lib/early.ts` works out what can move up when something is finished before its time. It asks first, and fixed things and meals stay.
- `src/lib/trips.ts` gives a trip or festival its own budget. `spends()` in `money.ts` leaves its expenses out, `allSpends()` has everything.
- `src/lib/free.ts` counts days without spending, and only the ones you confirmed. `src/lib/fund.ts` works out how many months your savings would last.
- `src/lib/flow.ts` works out the money river, the road to payday and the month story. The Money page is sorted by time: Today, Spent, Coming up, Growing, Insights, Reports.
- `src/lib/money-insights.ts` finds what stands out in your spending. Each finding has a full sentence and a short look for its card, which turns over on a tap.
- `src/lib/payday.ts` splits a salary into bills, savings, investing and daily life, and sets the budget of that month. It moves no money.
- `src/lib/invest.ts` keeps count of what you invested, where and when. You type the values yourself; no prices are looked up.
- `src/lib/shelf.ts` holds big purchases for 3 days, `src/lib/detective.ts` asks about unused subscriptions, `src/lib/cat.ts` is the cat that lives on your sleep, `src/lib/rain.ts` finds a dry time, and `src/lib/letters.ts` keeps letters to yourself.
- `src/lib/acts.ts` puts in what was tapped on a phone reminder; `src/app/api/act` receives the tap.
- `src/lib/budget.ts` works out what is safe to spend today, where the month will end, and which category a payment belongs to.
- `src/lib/track.ts` checks in when a planned block started and you gave no sign, gets stricter when ignored, and remembers what distracted you. When you stay on it, it cheers instead.
- `src/lib/review.ts` makes the monthly money review. It is ready on the 1st.

- `src/lib/quit.ts` keeps bad habits, slips and clean streaks; `src/lib/slipped.ts` works out what went wrong with sleep and activities; `src/lib/story.ts` makes the year-end story.
- `src/lib/kinds.ts` holds the kinds of day (work from home, travel, sick and your own); `src/lib/repeat.ts` reads and places things that come back; `src/lib/leave.ts` counts leave and finds the best days to take off.
- `src/lib/worklife.ts` is the work-life meter, `src/lib/tidy.ts` the evening tidy up, `src/lib/comic.ts` the month in four panels.
- `src/lib/tasks.ts` is behind the Tasks page: what waits for a time (sorted into trays by length), small steps, the next 7 days, what is done and the stamp card. The page has one tab for each question: Today, Plan, Repeats, Free time, Done.
- `src/lib/levels.ts` counts points and decides what the character wears; `src/lib/week.ts` is the Sunday planning session.
- `src/lib/brief.ts` and `src/lib/sky.ts` make the morning brief (weather from [Open-Meteo](https://open-meteo.com/), free for private use, no key; only the city you typed is sent).
- `src/lib/honest.ts` learns how long things really take; `src/lib/patterns.ts` finds what goes together, and stays quiet unless it is clear.
- `src/lib/boss.ts` turns the most skipped task into the weekly monster; `src/lib/badges.ts` lists the badges.
- `src/lib/ring.ts` decides what the phone reminds you of, `src/lib/push.ts` connects a device, and `src/app/api/remind` sends it.
- `src/lib/sync.ts` and `src/lib/merge.ts` keep devices the same; `src/lib/cloud.ts` talks to Supabase; `src/lib/backup.ts` saves everything to a file.

## Personalize and navigate

- **Customize Today** to show, hide, collapse or reorder its sections independently, including the schedule and daily tracking. “See all” can reveal a hidden schedule without changing the saved layout.
- **Settings → Appearance and privacy** controls theme with previews (system, light, dark, AMOLED), display density, reduced motion and hiding financial amounts. Privacy mode is a screen-display preference, not encryption.
- **Search** (Cmd/Ctrl+K) searches local planner records and pages with category filters; use the arrow keys and Enter to open a result. Search includes saved days and the next 60 days, including holidays and repeating tasks.
- **Notifications** groups daily prompts and check-ins, with an active count, 15-minute and one-hour snoozes, dismissal until the next day, and individual or bulk restoration in the Snoozed view. The sync indicator links to your account settings.
- On touch screens, swipe the Today week strip or Calendar header to move between dates. On the waiting task list, swipe right to complete or left to open details; completing a task can be undone.


## Put it online (Supabase and Vercel)

1. **Supabase:** make a project. Open SQL Editor, paste all of `supabase/migrations/20261229000000_planner.sql` and run it.
2. **Vercel:** import the repository and set **Root Directory** to `day-planner`. Add the two values from `.env.example` under Environment Variables, then deploy. They are read while building, so redeploy if you change them.
3. **Supabase, Authentication > URL Configuration:** set Site URL to your Vercel address and add `https://your-address/settings` to Redirect URLs. Without this the links in confirmation and password emails go to the wrong place.
4. Open the site, go to Settings > Account and backup, and create your account. Then, if nobody else should join, turn off new sign-ups in Supabase under Authentication.
5. **Phone:** open the site, add it to the home screen, open it from there and sign in.

### Phone reminders

These reach your phone even when the planner is closed. They need the steps above to be done first.

1. **Supabase, SQL Editor:** paste and run `supabase/migrations/20261229000001_reminders.sql`, then `supabase/migrations/20261230000000_reminder_buttons.sql` (the buttons on a reminder), then `supabase/migrations/20261230000001_reminder_reliability.sql` (delivery acknowledgement and retries).
2. On your computer run `npm install`, then `node tools/keys.mjs https://your-address.vercel.app`. It prints everything for the next two steps. Do not share it.
3. **Vercel:** add the three values under Environment Variables and redeploy.
4. **Supabase, SQL Editor:** run the three printed lines. They tell the database your address and the shared secret.
5. **On each device:** open the planner, sign in, go to Settings > Energy and reminders, tap **Turn on reminders**, then **Send a test**. On an iPhone, add the planner to the home screen first and open it from there.

The database looks every minute for what is due and hands it to your site, which sends it on. Vercel's own scheduler is not used, because its free plan only runs once a day. The next 30 days are planned ahead, and the database refreshes the queue daily and retries temporary delivery failures. Open the updated planner once after applying the new migration so it can register the account’s timezone. The reminder settings show the latest queue horizon calculated by this browser. If a test does not arrive, look in Supabase at `select * from net._http_response order by created desc limit 5;`: 401 means the two secrets differ, 503 means the values are missing in Vercel. Preview deployments that ask for a Vercel login cannot be used as the address.

### Good to know

To bring over a planner from another address (such as localhost), download a backup there and open it on the new site. Supabase's built-in email is only for trying things out; for more than a few emails, connect your own SMTP server.

For local use, copy `.env.example` to `.env.local`. Without these values the planner works in one browser only, with no account.

**How sync works:** every list and every day is one row in the `docs` table, readable only by its owner. Changes made offline are kept and sent later. If two devices changed the same row, both changes are combined; if they changed the very same thing, the later device to sync wins. Supabase handles passwords, and saving needs no secret key. Only phone reminders use secrets, and those stay on the server.

## The character

Higher levels give him something to wear (`WEAR` in `tools/me.mjs`, pictures in `public/me/<look>`). It is drawn over the finished picture, so his own colours never change.

`public/me` holds the pictures of the character: one face, cap and tee, with different moods and things to do. `node tools/me.mjs` draws them all again from `../pfp/pfp-sky-blue.png` (it also needs `../pfp/emotions` and `../reel-maker/lib/cutout.ts`). `src/lib/me.ts` decides which picture goes with which activity, and `src/components/Me.tsx` puts them on the page.
