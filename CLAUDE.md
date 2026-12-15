# Ball Knowledge — Project Brief

A daily football trivia game inspired by Krillion's rare-answer format, built on a chain game my friends and I play called "Ball Knowledge."

## The original game (with friends)
Players take turns naming something that connects to the previous answer: an NFL team, a player, a college, or a jersey number. If you can't answer in time, give an invalid link, or repeat something already said, you're out. The last one standing wins.

## Product plan
1. **Daily Chain (build first):** a solo daily game.
   - Everyone gets the same starting link each day (picked from the date, so no server is needed at first).
   - The player builds a chain against a timer of about 20 seconds per link.
   - A wrong answer, a repeat or a timeout ends the run.
   - Score = chain length, plus a rarity bonus later (a rare link scores more than an obvious one, like Krillion).
   - At the end, show an emoji share card (🟩 common / 🟨 rare / 🟥 legendary) that people can copy and post.
2. **Party Rooms (second):** private multiplayer rooms joined with a code, played turn by turn until one player is left.
3. **Battle Royale events (later):** scheduled public games, only once there's an audience.

## Rules for valid links
- **Player ↔ College:** any college the player attended or played for.
- **Player ↔ Number:** any jersey number the player ever wore in the NFL.
- **Player ↔ Team:** any NFL team the player was ever on a roster for.
- **Era:** all of NFL history, from 1920 to today.
- Valid link types: player→team, team→player, player→college, college→player, player→number, number→player.
- Team→college and team→number are NOT direct links; the chain must go through a player.
- No repeats within one chain. That includes repeating a team, college or number.
- Defunct franchises count under their historical names (e.g., Decatur Staleys, Houston Oilers).

## Data
- Source: nflverse rosters (https://github.com/nflverse/nflverse-data), loaded season by season.
- Build a script (`scripts/build-data`) that downloads the rosters and turns them into compact JSON:
  - `players`: id, name, plus a list of aliases/normalized names
  - indexes for player→teams, player→colleges, player→numbers, and the reverse of each
- Expected gaps: jersey numbers and colleges are spotty in early decades. Accept that and log what's missing; don't invent data.
- Name matching must be forgiving: ignore case, punctuation and accents, and accept last name only when it's unambiguous within the current link (e.g., "chase" after "LSU" → Ja'Marr Chase). When it's ambiguous, ask the player to pick one.

## Tech stack
- Vite + React + TypeScript
- No backend for v1; all data ships as static JSON
- Later: Supabase to store answers for rarity scoring and leaderboards, plus Party Rooms (Realtime)
- Hosting: Vercel, connected to the GitHub repo
- No NFL or team logos or trademarked marks; plain text names only

## Build order
1. Set up the Vite React TS app and a basic layout
2. Write the data build script and generate the JSON
3. Add link validation logic with unit tests (Vitest) — this is the core of the game, so test it heavily
4. Add the chain gameplay: input, timer, game over
5. Pick the daily seed from the date
6. Add the share card
7. Deploy to Vercel
