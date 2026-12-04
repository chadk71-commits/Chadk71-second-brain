# What the trailer claims, and where each claim comes from

The rule: nothing appears on screen as "available now" unless it is built in HighScore today. This page lists
what the flagship trailer shows and the evidence for it. Feature status is taken from the HighScore
`GAP-MATRIX` at the commit the captures were made from (see `public/captures/manifest.json`).

## Shown as available (all built)

| On screen | HighScore feature | Footage |
|---|---|---|
| Sales production, premium, items | Command Center dashboard | real capture |
| Leaderboards | Dashboard leaderboard, CS leaderboard | real capture |
| Individual and team goals | Goals | real capture |
| Close rates and lead intelligence | Quoted leads, sales by source / policy type | real capture |
| Daily accountability | Accountability | real capture |
| Customer service performance | Customer Service work items and leaderboard | real capture |
| Monthly competition, Arena games | Arena (12 monthly games), Game Library | real capture + the game library's own art |
| Celebrations, teammates reacting | Celebrations, HighScore Live with reactions | real capture |
| Tokens and the wallet | Token ledger | real capture |
| Rewards and redemption | Reward Vault | real capture |
| Incentive rules | Incentive Manager | real capture |
| Training | Academy call scoring | real capture |
| Team messaging | Message Board | real capture |
| Owner controls | Game Master, Celebration Studio | real capture |

## Deliberately left out

| Item | Why |
|---|---|
| AI workflow plugins | Not built yet. The brief lists them under "Intelligent Operations"; the trailer shows the operations features that exist and makes no AI claim. Marked `planned` in `src/config/modules.ts`, which blocks rendering. |
| Business-intelligence dashboards beyond those above | Not built yet. Same gate. |
| Closer Kart "Turbo" / "Racer" candidate games | Third-party generated art whose licence terms are not recorded. |
| Arena "Play Mode" | Switched off in the product. |
| Owner's Dashboard screen | Its Vendors group shows what look like real lead-vendor brand names; kept out of every video. |
| "Summer Slam" and "Sales Madness" games, wrestling celebration pack | Captured, but their names echo well-known event brands, so they are not featured by default. Your call. |

When one of these ships: change its status to `live` in `src/config/modules.ts`, capture it, add it to a config.

## Wording

- No performance promises ("increase sales by …") anywhere. Headlines describe what the product does.
- "Built by an insurance agency owner, for insurance agency owners" is the owner's own statement (from the brief).
- The reward examples (gift cards, cash bonuses, time off, team experiences, arcade cosmetics) are categories an
  owner can set up in the Reward Vault; the trailer does not promise HighScore supplies them.

## Data

Everything is invented: the agency ("Summit Ridge Insurance"), every employee and customer name, and every figure.
It comes from HighScore's own offline preview seed, never from a live database. No real customer, pay or
commission information appears. The "too many systems" opening uses made-up generic tools, not real vendors.

## Sound and picture

- Music and sound effects: original, synthesised by `audio-src/`.
- Typeface: Inter (SIL Open Font License).
- No stock footage or stock art.
