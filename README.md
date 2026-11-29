# LeaseLens

**Know what you sign. Get your deposit back.**

LeaseLens is a mobile-first web app for renters in Bangalore. The user pastes a rental agreement, or uploads a PDF or a photo. LeaseLens finds each risky clause and explains it in plain language, in English, Kannada or Hindi. It shows a Lease Score from 0 to 100 and gives the user a polite question to ask the landlord.

The second half of the app protects the deposit. The user scans the flat on move-in day, gets a move-in report with photos and a report ID, and checks the same flat on move-out day. LeaseLens then shows which damage was already there and which damage is new.

Live app: https://leaselens-dxennkzs.manus.space

## Features

- **Agreement check.** A large paste box, a PDF upload (text is read in the browser) and a photo upload (text is read by a vision model).
- **AI clause review.** Each risky clause gets an exact quote, a risk level (High, Medium or Low), the plain meaning, why it matters, and a question for the landlord. Each clause is compared with common practice in Bangalore.
- **Lease Score.** A score from 0 to 100 in a circle. Red for 0 to 40, amber for 41 to 70, green for 71 to 100.
- **Risk cards.** One card for each risky clause, sorted from High to Low risk. Each card has a Copy button.
- **Clause library in each card.** Each risky clause gets a category. The app finds the best entry in the 112-clause library, then shows "What the law says" (with a note when the law is the model law or no law applies) and "Fairer wording" with a Copy button. The counter agreement uses the same fairer wording.
- **Court cases in each card.** When 2 or more residential cases in the saved case list share the clause category, the card adds "What courts decided" with the real count ("In 4 of 5 home rental cases about painting charges, the court ordered a refund."), a "See the cases" list (case name, court, year, outcome, source link) and the line "Past cases do not decide your case."
- **Clause library in Kannada and Hindi.** Every library clause has its plain meaning and fairer wording in Kannada and Hindi (saved in `server/lease/clauses.json`, no AI call at run time). When the user picks ಕನ್ನಡ or हिन्दी, the law, court-case and fairer-wording sections switch language, and Copy copies the selected language. The counter agreement stays in English, with one line in the selected language that says so.
- **Copy all questions.** One tap makes one WhatsApp-ready message with every question.
- **Three languages.** English, Kannada and Hindi. The clause text stays in the original language.
- **Saved sample.** The "Try a sample agreement" button opens a full result in about 0.1 seconds, in all 3 languages, with no AI request.
- **Clear errors.** Separate messages for empty text, short text, a failed AI request and an unreadable file.
- **Furniture scan.** Reads the furniture list (for example Annexure A) from the agreement. The user can add, edit and remove items. The user adds up to 10 photos, with the camera on phones. A vision model reports the item, the count, the condition and the visible issues for each photo. A table shows Missing, Damaged and OK for each item, and the photo of each damaged item.
- **Counter agreement.** Three parts: the proposed changes with High and Medium risk tags, the move-in condition report with the photos, and the tenant protection clause. The PDF has the date, the time, a report ID (`LL-2026-4F7K`) and a time stamp on each photo. The user can download the PDF or share the text on WhatsApp.
- **Deposit Shield (move-out check).** The user adds new photos of the same items. LeaseLens compares each move-in photo with its move-out photo and tags each item as "Already there", "New damage" or "No change". A summary shows how many issues were already there, and the user can share a deposit report on WhatsApp.
- **PG and co-living ratings.** After a move-out check, a card asks "Is this a PG or a co-living flat? Rate it." The user picks a business (a PG, a co-living brand or a property manager) or adds one (name, type, area), gives 1 to 5 stars and says how much deposit came back. The counts of new damage and of damage that was already there come from the move-out check and cannot be changed. A rating needs a move-out report; one report gives one rating; one browser gives 5 ratings in one day. The "Check a PG before you sign" screen searches by name or area and shows the average stars, the number of ratings, how many tenants got the full deposit back and the share of damage that was already there. A place shows its numbers after 3 ratings. Photos, report details and private people are never public. A "Report this place" link saves a flag and keeps the place visible. A rating needs a signed token from a real move-out check (HMAC-SHA256 with `MANUS_JWT_SECRET`, 30 days); sample data cannot be rated. Ratings, new places and flags have daily limits for each IP address, and the database stores only a hash of the IP address.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS 4, Vite 7 |
| Backend | Node.js, Express 4, tRPC 11 |
| AI | Manus built-in LLM (`gpt-5-mini`, with `gemini-3.8-flash` as the translation fallback) |
| PDF text | pdfjs-dist in the browser |
| UI parts | shadcn/ui style components, lucide icons |
| Hosting | Manus website hosting, Docker container |

LeaseLens has no database, no login and no payment system. All data stays in the browser session. The API key stays on the server.

## Run the app locally

You need Node.js 20 or later and pnpm 10.

```bash
# 1. Install the dependencies
pnpm install

# 2. Make your environment file
cp .env.example .env
# Open .env and fill MANUS_API_URL, MANUS_API_KEY and MANUS_JWT_SECRET.

# 3. Start the app
pnpm dev
# The app is at http://localhost:3000
```

### Other commands

```bash
pnpm check    # Type check
pnpm build    # Build the client and the server for production
pnpm start    # Run the production build
pnpm test     # Run the tests
pnpm tsx scripts/build-sample.ts   # Make the saved sample result again
pnpm tsx scripts/smoke.ts          # Test analyze and translate against a running server
pnpm db:migrate                    # Make the database tables (places, ratings, placeFlags)
pnpm tsx scripts/seed-places.ts    # Add the 3 sample places with sample ratings (one time)
```

### Environment variables

| Name | Purpose |
|---|---|
| `MANUS_API_URL` | Base URL of the Manus platform API (server side) |
| `MANUS_API_KEY` | Key for the Manus platform API (server side only) |
| `MANUS_PROJECT_ID` | Manus project ID |
| `MANUS_JWT_SECRET` | Secret that signs the session cookie |
| `MANUS_OAUTH_API_URL` | Manus OAuth portal URL (not used by LeaseLens) |
| `OWNER_OPEN_ID` | Manus user ID of the owner (not used by LeaseLens) |
| `DATABASE_URL` | MySQL URL of the Manus managed database (for the PG and co-living ratings). Leave it empty for the agreement check only |
| `PORT` | Server port. The default is 3000 |
| `NODE_ENV` | `development` or `production` |

Never commit the `.env` file. Commit only `.env.example`.

## Database setup
The ratings use the Manus platform database (MySQL) through Drizzle. The tables are in `drizzle/schema.ts`:
`places` (name, type, area, sample flag), `ratings` (one row for each move-out report; `reportId` is unique) and
`placeFlags` (the "Report this place" flags).

1. Set `DATABASE_URL` in `.env` to the MySQL URL of the database. Do not commit it.
2. Run `pnpm db:migrate`. The migrations are in `drizzle/`.
3. Run `pnpm tsx scripts/seed-places.ts` one time. It adds the 3 sample places, marked "Sample data". The script skips a place that already exists, so it never overwrites real ratings.

To change a table, edit `drizzle/schema.ts`, then run `pnpm db:push` (generate and migrate).

## Project structure

| Path | Purpose |
|---|---|
| `client/src/pages/Home.tsx` | The input, loading, result, furniture, counter and move-out screens |
| `client/src/components/ScoreSeal.tsx` | The Lease Score circle |
| `client/src/components/RiskCard.tsx` | One risky clause card |
| `client/src/lib/lease.ts` | Types, sorting, colors, clipboard, PDF text and photo resize |
| `client/src/components/FurnitureScan.tsx` | The furniture list and the photo input |
| `client/src/components/FurnitureResult.tsx` | The furniture check table |
| `client/src/components/CounterAgreement.tsx` | The counter agreement and move-in report |
| `client/src/components/MoveOut.tsx` | The move-out check and the deposit report |
| `client/src/lib/furniture.ts` | Compare, report ID, local storage, PDF and WhatsApp helpers |
| `server/lease/furniture.ts` | Furniture list, photo scan, counter clauses and move-out comparison |
| `server/lease/sampleFurniture.json` | The saved sample furniture answer |
| `server/lease/sampleMoveOut.json` | The saved sample move-out answer |
| `server/lease/analysis.ts` | AI prompt, JSON schema, retry, translation and script check |
| `server/lease/sample.ts` | The sample Bangalore rental agreement |
| `server/lease/sampleData.json` | The saved sample result in 3 languages |
| `server/routers.ts` | The `lease` tRPC procedures |
| `server/ratings/logic.ts` | The rating rules: input checks, summary, daily limit |
| `server/ratings/router.ts` | The `places` tRPC procedures (search, create, rate, flag) |
| `drizzle/schema.ts` | The database tables: users, places, ratings, placeFlags |
| `drizzle/0001_*.sql` | The migration that makes the ratings tables |
| `scripts/seed-places.ts` | Adds the 3 sample places with sample ratings |
| `client/src/components/RatingCard.tsx` | The rating card after a move-out check |
| `client/src/pages/Ratings.tsx` | The "Check a PG before you sign" screen |
| `scripts/build-sample.ts` | Makes the saved sample result |
| `scripts/build-furniture-sample.ts` | Makes the saved sample furniture answer |
| `scripts/smoke.ts` | Tests the main procedures |

## Research data

- `research/clauses/` holds the Karnataka risky-clause library: 112 tenant-harmful clauses in `clauses.json` and `clauses.csv`, with sources and limits in its own `README.md`. This is not legal advice.
- `research/cases/` holds 35 real Indian security-deposit disputes (`cases.csv`, with a premises type for each case) and a summary of them (`summary.md`).
- `research/communities/` holds 150 verified places where Bangalore tenants meet (`communities.csv`) and the three launch posts for Reddit, Facebook and WhatsApp (`launch-posts.md`).

## Notes

- LeaseLens gives information, not legal advice.
- Kannada and Hindi text is machine translated. A native speaker has not checked it yet.
- The code follows ASD-STE100 Simplified Technical English in all user-facing text.
- Photos are not stored on the server. The move-in report stays in the browser local storage.
- The AI routes have a limit of 10 requests for each IP in one minute. The sample flows do not count.
- Two proxies sit in front of the live app. The server trusts exactly 2 proxy hops (`app.set("trust proxy", 2)`). It reads the user IP with `getClientIp` in `server/_core/ip.ts`, which takes the second address from the right of `X-Forwarded-For`. A fake header does not change the IP. `server/_core/ip.test.ts` tests this.
- The ratings routes use the same IP reader. They limit "rate" and "create" to 5 in a day for each IP, and "flag" to 10 in a day for each IP.
- The PDF reader (pdfjs) and the PDF maker (jsPDF) load only when the user needs them. The first page loads about 490 kB of JavaScript instead of 1,330 kB.
