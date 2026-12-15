# ball-knowledge

Daily football trivia chain game. See `CLAUDE.md` for the full brief.

## Development

```sh
npm install
npm run dev          # start the app at http://localhost:5173
npm run build        # type-check and build for production
```

## Data

Game data lives in `public/data/nfl.json` and is generated from
[nflverse](https://github.com/nflverse/nflverse-data) rosters:

```sh
npm run build-data              # uses cached downloads in data/raw/
npm run build-data -- --refresh # re-download everything (e.g. for new weeks)
```

Each run rewrites `data/build-report.md`, which lists coverage gaps
(missing colleges and jersey numbers in early decades) and college names to review.
