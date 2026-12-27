# Mini Morning Brief

Add stocks to a watchlist and get a short, fact-only brief for each one: closing price, day change, volume ratio, 20-day high and low, and the flags those numbers trigger. It never gives advice, targets or predictions.

**Live app:** https://mini-morning-brief-xi-five.vercel.app

## Run it

You need Docker.

```bash
docker compose up --build
```

Open http://localhost:3000. The API is on http://localhost:4000. Compose starts the database, runs the migrations, imports the sample CSV, then starts the API and the web app. No `.env` file is needed; copy `.env.example` to `.env` to change the local database credentials.

<details>
<summary>Run it without Docker</summary>

You need Node 22+, Python 3.12+ and an empty PostgreSQL database.

```bash
export DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/brief

cd api && npm ci && npm run migrate && npm run build && cd ..

cd importer && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m price_import --csv ../data/sample_prices.csv && cd ..

(cd api && npm start)                                                     # terminal 1
(cd web && npm ci && npm run build && API_URL=http://localhost:4000 npm start)  # terminal 2
```

</details>

## Project layout

| Folder | What it does |
| --- | --- |
| `importer/` | Python job: `parse.py` validates the CSV, `load.py` writes to PostgreSQL |
| `api/migrations/` | Database schema |
| `api/src/brief/engine/` | Brief engine: pure functions, no database or HTTP |
| `api/src/` | NestJS API: `instruments`, `watchlist`, `brief` |
| `web/` | Next.js app: brief page and watchlist page |

## API

| Endpoint | Result |
| --- | --- |
| `GET /instruments` | All stocks |
| `GET /watchlist` | Stocks on the watchlist |
| `POST /watchlist` with `{"symbol": "ALPHAENG"}` | 201, or 404 `UNKNOWN_SYMBOL`, 409 `ALREADY_IN_WATCHLIST` |
| `DELETE /watchlist/:symbol` | 204, or 404 `NOT_IN_WATCHLIST` |
| `GET /brief?date=YYYY-MM-DD` | The brief; the latest date if `date` is left out. 404 `NO_DATA_FOR_DATE` |
| `GET /brief/dates` | Dates that have data, newest first (feeds the date picker) |

Invalid input returns 400 `VALIDATION_ERROR`. Every error has the same body: `{ "statusCode", "code", "message" }`.

## Tests

```bash
cd importer && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/pytest
cd api && npm test
```

The API's end-to-end tests empty the watchlist, so they need their own database. Migrate it and import the sample data first, then:

```bash
cd api && TEST_DATABASE_URL=postgres://... npm run test:e2e
```

GitHub Actions runs all of these, and also starts the full Docker Compose stack and checks that the brief loads.

## How bad rows are handled

The rule: **skip and log a bad row, never repair it.** A guessed price would look like a fact in the brief. One bad row does not stop the import, and the log gives its line number, the reason and the raw values.

The sample file has 445 rows. 441 are imported and 4 are skipped:

| Line | Row | Reason |
| --- | --- | --- |
| 145 | BHARATCHEM, 2026-12-11 | Volume is empty. A valid row for that day is at line 176 and is used |
| 153 | ALPHAENG, 2026-11-04 | Exact repeat of an earlier row |
| 322 | CORALBANK, 2026-13-01 | There is no month 13 |
| 395 | EVERGREENFMCG, 2026-12-04 | Close is -5 and high is below low. The valid row at line 177 is used |

The importer also rejects empty fields, prices that are not positive numbers, volumes that are not positive whole numbers, and a high or low that contradicts the day's other prices. If two *valid* rows disagree about the same stock and day, the first is kept and the second is logged as a conflict; the sample file has no such case.

**Running it twice is safe.** `(symbol, trade_date)` is the primary key and the import is an upsert in one transaction. The second run reports `0 inserted, 0 updated, 441 unchanged`. A corrected file updates the rows that changed.

## Key decisions

- **The engine is pure.** It takes price histories and returns cards, so every rule is tested without a database.
- **Exact decimals.** Prices are `numeric` in PostgreSQL and `Decimal` in code. With floating point, a move of exactly 5% can come out as 4.999… and lose its flag.
- **Flags use exact values; the screen shows rounded ones.** A 4.999% move displays as 5.00% but is a Notable move, not a Large move. EVERGREENFMCG on 16 Nov 2026 is a real case: 1.998% shows as 2.00% with no flag.
- **"Previous day" means the stock's previous row**, not the previous calendar day, because stocks do not trade every day.
- **A stock with no row on the brief date says so.** GANGAPHARMA has no data for 4 Dec 2026. Showing its 3 Dec numbers under a 4 Dec heading would be wrong. The assignment does not cover this case.
- **"Not enough history" cards show no facts** and come last, because they have no day change to sort by.
- **The brief is calculated on each request.** It reads at most 21 rows per stock through the primary key, so a cache would add complexity for no visible gain.
- **The browser talks only to Next.js**, which calls the API from the server. This avoids CORS and keeps the API address out of the browser.

Optional extras included: the date picker and the GitHub Actions workflow.

## Deploy

The database runs on Neon. The API and the web app are two Vercel projects from this one repository.

1. Create a Neon database. With `DATABASE_URL` set to its **direct** connection string, run the migration and import commands from "Run it without Docker".
2. Create a Vercel project with root directory `api` and the NestJS preset (Vercel may guess Vite). Set `DATABASE_URL` to Neon's **pooled** connection string.
3. Create a second Vercel project with root directory `web`. Set `API_URL` to the API project's URL, without a trailing slash.

## Known limits and next steps

- There is one shared watchlist and no login, as the assignment allows. Anyone with the link can change it.
- The web app's types are a hand-written copy of the API's. I would generate them from an OpenAPI schema.
- Skipped rows are only logged. I would store them in a table so data problems can be tracked over time.
- The importer loads the whole file into memory, which is fine at this size but not for years of data across thousands of stocks.
- The web app has no automated tests of its own.

## Time spent

_Add your own estimate here._
