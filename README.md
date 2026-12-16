# cmwiki

**CM Wiki** is an unofficial fan site for the online cricket management game
[Cricket Manager](https://www.cricketmanager.org). It has plain-English guides (skills,
training, pitch and weather, money, transfers) and a few browser tools (squad analyser,
bowling planner, finance and upgrade calculators, training tracker).

Not affiliated with or endorsed by Cricket Manager. All writing is original.

## Running it locally

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # unit tests
npm run check    # type check
npm run build    # static site in dist/
```

Built with [Astro](https://astro.build) and TypeScript. The tools run entirely in the
browser and save only to the visitor's own browser storage; there is no server or database.
