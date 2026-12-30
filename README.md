# Tintas Cruzadas

Themed crosswords in Argentine Spanish and American English. Every theme is an ink: solve a word and it gets printed, and where two words cross, their colors mix.

- **Ten themes** (music, history, geography, sports, science, art, film, literature, food and technology) that can be mixed in any of their 1023 combinations. The main mode mixes them all.
- **Special themes** for fans (Martín Cirio, The Vampire Diaries with The Originals, Harry Potter, and football), to play on their own or on top of any mix.
- **Four levels**: easy, normal, hard and hardcore. They change the size of the grid, the difficulty of the words and clues, and how much help there is.
- **A crossword of the day** per level and language, the same for everyone.
- **Accounts** that keep track of days played in a row, best streak, solved crosswords, best times and words per theme.
- Spanish by default, with an English version of both the interface and the crosswords.

## Running it

You need Node 22. There is no database to install: without `DATABASE_URL`, the API uses an embedded Postgres stored in `apps/api/.pglite`.

```bash
npm install
npm run dev
```

The client is at http://localhost:5173 and proxies `/api` to the API on port 3000.

| Command             | What it does                          |
| ------------------- | ------------------------------------- |
| `npm run dev`       | API and client with reload            |
| `npm test`          | All tests, with an in-memory Postgres |
| `npm run lint`      | ESLint with type information          |
| `npm run typecheck` | TypeScript                            |
| `npm run build`     | Production build of both              |
| `npm run format`    | Prettier                              |

## How it is organised

```
api/                 Vercel function: a one-line door to the compiled API
apps/api/            NestJS API
  src/puzzle/        Word banks and the crossword generator
  src/games/         Playing: letters, hints, checks and the daily one
  src/stats/         Streaks and totals
  src/auth/          Accounts and sessions
  src/database/      Drizzle schema, connection and migrations
apps/web/            React client (Vite)
packages/contracts/  HTTP types shared by both
```

Some decisions worth knowing:

- **Answers never reach the browser.** The API checks the letters and says only what the level allows: word by word on easy and normal, by spending a check on hard, and nothing until the end on hardcore.
- **Grids are dense**, like the ones in a newspaper: square, about three quarters letters, and with blocks that look the same upside down. The generator draws the blocks first, then places as many theme words as it can, and fills the gaps with everyday ones. Of several attempts, the one with the most theme words wins.
- **The generator is deterministic.** The same seed gives the same crossword, which is how everyone gets the same daily one. Tests lay out all 1023 combinations of the main themes, plus the special ones, in both languages: every one on the smallest grid and a sample on the others (`npm run test:full -w @tintas/api` lays out all of them).
- **Sessions are random tokens** in an HttpOnly cookie, stored hashed. Logging out really ends them, and there is no signing secret to manage.
- **A day counts as played with the first move**, in the player's own timezone.

### Adding words

Each file in `apps/api/src/puzzle/words/<locale>/` has a theme, and `common.ts` the everyday words that fill the gaps. They have one word per line:

```
ANSWER|tier|direct clue|harder clue
```

Answers go in capitals without accents, tiers go from 1 to 3, and easy and normal use the direct clue. The tests catch answers repeated within a theme and clues that give theirs away.

### Changing the database

Edit `apps/api/src/database/schema.ts` and generate the migration:

```bash
npm run db:generate -w @tintas/api -- --name what_changed
```

## Deploying to Vercel

The client and the API go in a single project, set up in `vercel.json`.

1. Import the repository in Vercel and keep the detected settings.
2. In **Storage**, create a Neon Postgres database and connect it to the project. That sets `DATABASE_URL`, the only variable it needs.
3. Deploy. The build applies pending migrations.
