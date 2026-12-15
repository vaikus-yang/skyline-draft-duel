# Skyline Draft Duel

A 75-second event mini game built for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026**, Category 3 (Event Mini Game).

You draft a team of 3 original heroes against an AI coach that **learns your pick habits between rounds**: it shows its prediction for your next pick as live probability bars, bans your favourite hero from round 2, counter-picks your draft, and files a scouting report after every match. Battles are automatic — your one job is timing the team ultimate in the golden zone.

## How to run

No build step, no dependencies. Either:

- Open `index.html` directly in a browser, or
- Serve the folder: `python3 -m http.server 8000` then visit `http://localhost:8000`

Works offline after load; all AI runs locally in the browser.

## How to play

1. **Draft** — click heroes to build your team of 3. The AI counter-picks after each of your picks and explains itself.
2. **Battle** — teams fight automatically with a counter ring (Ember → Gale → Terra → Volt → Frost → Shade → Ember). Press **RELEASE ULTIMATE** when the charge bar is in the golden zone for a team-wide burst.
3. **Result** — score from remaining HP and golden ultimates, read the AI scout report, save your initials to the local leaderboard, then face a sharper AI next round.

## Tech & JetBrains workflow

Vanilla HTML/CSS/JavaScript, developed in **JetBrains WebStorm** with **Junie** (AI coding agent). See `AI_SHOWCASE.md` for the workflow story. The `.idea/` and `.junie/` folders are committed as supporting evidence of the JetBrains toolchain.

## Originality

All hero names, artwork (emoji/CSS), and presentation are original. No third-party game assets, trademarks, or copyrighted music.

## License

MIT — see `LICENSE`.
