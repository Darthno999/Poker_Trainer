*This project has been created as part of the 42 curriculum by rmahrez and adecauch.*

<div align="center">

# ♠️ Poker Transcendence

**A 3D No-Limit Texas Hold'em game whose opponents play a game-theoretic strategy
computed by my own C++ Monte Carlo CFR solver, and that tells you how far
your own decisions are from equilibrium.**

![C++20](https://img.shields.io/badge/solver-C%2B%2B20-00599C?logo=cplusplus&logoColor=white)
![JavaScript](https://img.shields.io/badge/game-JavaScript%20ES%20modules-F7DF1E?logo=javascript&logoColor=black)
![Three.js](https://img.shields.io/badge/3D-Three.js-000000?logo=threedotjs&logoColor=white)
![Fastify](https://img.shields.io/badge/API-Fastify%205-000000?logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/DB-PostgreSQL%2017%20%2B%20Prisma-4169E1?logo=postgresql&logoColor=white)
![Podman](https://img.shields.io/badge/deploy-Podman%20Compose%20%2B%20nginx-892CA0?logo=podman&logoColor=white)
![Tests](https://img.shields.io/badge/tests-110%2B%20passing-2ea44f)

[Results](#-the-ai-in-numbers) · [Engineering highlights](#-engineering-highlights) ·
[Architecture](#-architecture) · [Quick start](#-quick-start) · [Solver repository](https://github.com/rmahrez19/CFR)

</div>

<div align="center">
  <img src="docs/demo.gif" alt="A hand of Poker Transcendence: welcome screen, the 3D saloon, the new game menu, then a hand against two AIs from preflop to showdown" width="760">
</div>

---

## TL;DR

| | |
|---|---|
| 🧠 **Solver** | External-sampling MCCFR in C++20 (the algorithm family behind Libratus and Pluribus), heads-up NLHE at **200 BB**, **4.16 M information sets**, 105 M iterations |
| 🎯 **Benchmark** | **−44 ± 185 mbb/hand** over 20,000 hands against [Slumbot](https://www.slumbot.com), the reference public HUNL bot: statistically indistinguishable from it, up from **−653 ± 510** for the first version |
| ⚡ **Performance** | ×2.5 training speed by replacing a hash map with a flat, pre-laid-out betting tree; **lock-free multithreaded training** at ×3.9 on 8 threads (100 M iterations in ~51 min on a laptop) |
| 🔁 **C++ ↔ JS parity** | The JavaScript bot rebuilds the solver's 64-bit infoset keys, bet tree and hand-strength buckets **bit-for-bit**, verified by tests against the compiled C++ binary |
| 🛡️ **Server-authoritative** | The server deals, runs the engine and the AI; the browser only receives *its own* view of the table over WebSocket. Locally played hands are **replayed and verified** server-side before being stored |
| 📊 **Player analytics** | Every decision a player makes is mapped to the solver's information set and compared to the equilibrium strategy (“You vs the solver”), plus a live dashboard (BB/100, VPIP/PFR, positions, CSV/PDF export) |
| 🌐 **Online play** | 2–5 humans and bots at a shared table, friends, presence, invitations, reconnection, per-player hidden information |

---

## 🎯 The AI in numbers

The opponents are not scripted. They play a **blueprint strategy** learned offline by a
solver I wrote from scratch ([rmahrez19/CFR](https://github.com/rmahrez19/CFR)), then
compacted and served by the game backend.

### Against Slumbot

Slumbot is the standard public benchmark for heads-up No-Limit bots.
A Node.js harness plays thousands of hands against its API with the solver's own C++
decision code. Win rates are in **mbb/hand** (thousandths of a big blind per hand) with a
**95 % confidence interval**; *corrected* uses Slumbot's baseline as a **control variate**
to remove part of the card luck.

| Version | Abstraction | Iterations | Hands | Corrected | Raw |
|---|---|---|---|---|---|
| Sept. 28 | 100 BB, 30 preflop buckets | 50 M | 3,000 | **−653 ± 510** | −835 ± 588 |
| Oct. 4 | 200 BB, 169 lossless preflop buckets, 2 BB open | 50 M | 23,000 | −89 ± 173 | −176 ± 204 |
| **Oct. 12** | same | **105 M** | **20,000** | **−44 ± 185** | −123 ± 216 |

**How the gap was closed.** The first match lost significantly, so I analysed the lost
hands instead of just training longer. Three abstraction flaws came out:
AKs and J8s shared a preflop bucket, the strategy was trained at 100 BB but played at
200 BB, and Slumbot's 2 BB open size did not exist in my bet tree. Fixing the abstraction,
not adding iterations, is what moved the result from −653 to about −50. Between 50 M and
105 M iterations, the big-blind leak (−376 ± 235) disappeared.

> I report this honestly: −44 ± 185 is **not a win**. It means the bot cannot be told apart
> from Slumbot over 20,000 hands; a ±80 margin would need on the order of 100,000 hands.

### Solver performance

Measured on one laptop core (i5-8300H, GCC 15, `-O3`) unless stated otherwise.

| | |
|---|---|
| Training throughput (trained tree, 1 thread) | **8,930 iterations/s**, 4.7 M decision nodes/s, ~161 ns per node |
| Explicit betting tree vs. hash map | **×2.5** iterations/s, **×2.9** per node, memory 668 MB → **184 MB** (identical output, same seed) |
| Lock-free multithreading (relaxed atomics, checked with ThreadSanitizer) | ×3.1 on 4 cores, **×3.9 on 8 threads** → 100 M iterations in **≈ 51 min** |
| 7-card hand evaluation | 123 M hands/s (8 ns) |
| Bot decision time | 1 µs preflop, 3 µs flop/turn, 7 µs river |
| Strategy file served by the game | 170 MB text → **49 MB** binary (sorted `u64` keys + 1-byte probabilities) |

---

## 🛠️ Engineering highlights

Things I would enjoy discussing in an interview.

**1. Monte Carlo CFR at scale.** External sampling: the traverser explores every action and
updates regrets, the opponent's single sampled action weights each path by its reach
probability, and the *average* strategy converges to equilibrium. 83,128 betting sequences
× street buckets give 4.16 M infosets, all known in advance, so each one gets a fixed slot
in one contiguous array and the traversal moves from node to child **by index**: no key to
build, no hashing, no lookup. Checkpoints are written atomically (temp file + rename) and
carry a fingerprint of the whole abstraction, so a checkpoint from other settings is refused
instead of being silently misread.

**2. Abstraction design.** Lossless preflop (169 hand classes). Postflop: 50 buckets per
street on **Effective Hand Strength**, with boundaries from a 1D k-means over 2 M random
deals per street (exact on the river, sampled on flop/turn). Action abstraction: open
2 / 2.5 BB, 3-bet ×3, 4-bet ×2.5, postflop ⅓ · ½ · ⅔ · pot, raise ×3, all-in; at most
4 bets per street. Real bets are **translated** to the nearest abstract size on a log scale
of bet/pot, and the hand continues with the abstract amount so every key exists.

**3. Bit-exact port from C++ to JavaScript.** The game backend runs in Node, so the 64-bit
infoset key (`street · player · bucket · depth · FNV-1a(history)`), the betting tree and
the EHS estimator were re-implemented in JS. Keys exceed 2⁵³, so they are handled as
**BigInt** and stored as strings in PostgreSQL. A property test replays random abstract
hands and checks that every node exists in the trained strategy with the same number of
options; the EHS values are checked against the compiled C++ binary.

**4. An authoritative, cheat-resistant server.** In normal play the browser sends only the
human's actions over WebSocket; `PokerGame` and the bots run on the server, which shuffles
and deals. Each player receives the table **rotated to their own seat** with opponents'
cards hidden (`viewpoint.js`), so the same front end serves solo and multiplayer games.
In local/debug mode, the browser sends a hand log that the server **replays move by move**:
an illegal move, a duplicate card or a missing action is rejected (`422`), a replayed hand
is rejected (`409`).

**5. Pure, shared domain logic.** `src/back/` holds the rules, hand evaluator, side pots,
AI and statistics with no DOM, no Three.js and no timers. Both the browser and the server
import it; the reverse is forbidden. This is what makes the server replay, the bot and the
player analytics agree on every chip.

**6. Analytics that teach.** The player's decisions are classified under the **same infoset
keys as the bot** (one function builds them for both, a test enforces it) and aggregated in
a derived `PlayerInfoset` table, versioned by a hash of the abstraction files, rebuildable
from the raw hand history. The “You vs the solver” report shows, situation by situation,
your fold/call/raise frequencies against the equilibrium. Around it: a dashboard with
cumulative results in BB, BB/100 by position and opponent count, VPIP/PFR over time,
filters, server-side CSV export, PDF export, live updates over SSE.

**7. Security by default.** Argon2id + optional pepper, random session tokens of which only
the SHA-256 is stored, `httpOnly` / `SameSite=Strict` / `secure` cookies, JSON Schema
validation of **requests and responses** (a hash cannot leak through a serializer), rate
limits on authentication and social endpoints, identical `401` for unknown email and wrong
password, HTTPS everywhere through nginx, including WebSockets.

**8. Tested and documented.** 110+ automated tests: 60+ pure-logic tests (complete games,
side pots, betting shortcuts, bot legality, replay and anti-cheat, C++/JS tree parity) and
45 server integration tests against a real PostgreSQL. Every source folder has a `MAN.md`
page (synopsis, functions, pitfalls) compiled into a browsable manual by `npm run docs:man`.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Offline["Offline · C++20 (rmahrez19/CFR)"]
        P[Precompute<br/>equity · 169 classes · EHS k-means] --> T[MCCFR training<br/>lock-free, multithreaded]
        T --> S[strategy.txt<br/>4.16 M infosets]
        S --> B[Slumbot harness<br/>control-variate stats]
    end
    S -- "pack-strategy<br/>170 MB → 49 MB" --> SB[(strategy.bin)]

    subgraph Browser
        UI[Three.js scene<br/>toon shading · camera · UI]
    end
    subgraph Server["Node · Fastify 5"]
        TB[Table sessions<br/>PokerGame + PokerBot]
        API[Auth · games · stats<br/>friends · lobby · ranges]
    end
    UI <-- "WebSocket: own view only" --> TB
    UI <-- "HTTPS REST + SSE" --> API
    SB --> TB
    TB --> DB[(PostgreSQL 17<br/>Prisma 6)]
    API --> DB
    N[nginx · HTTPS] --- UI
```

```text
src/back/     Pure shared logic: engine, betting, showdown, evaluator, ranges,
              MCCFR keys / bet tree / buckets, replay, statistics, achievements
src/front/    Three.js scene, camera, input, UI screens, networking
server/       Fastify routes, Prisma services, WebSocket tables, SSE feeds
nginx/        Front-end image and HTTPS reverse proxy
tests/        Pure-logic test suite      server/tests/   Integration tests
```

Deeper documentation: [`server/README.md`](server/README.md) (accounts, sessions),
[`server/STATS.md`](server/STATS.md) (replay, statistics, solver comparison),
[`src/back/README.md`](src/back/README.md), [`src/front/README.md`](src/front/README.md),
[`server/src/table/PROTOCOL.md`](server/src/table/PROTOCOL.md) (table protocol),
and the `MAN.md` page in every folder.

---

## 🎮 Features

- **The game**: 3D saloon with a cartoon toon-shaded look (custom outline pass), animated
  cowboy dealer and seated opponents, 3D cards and chips, close-up camera on your hand and
  the board; full NLHE against 1–4 AIs with side pots, persistent stacks and eliminations;
  one-click bet sizes, raise presets, amounts in chips or big blinds.
- **Online tables**: create a table (0–3 bots, stack, blinds), share a 6-letter code or invite
  online friends, waiting room, 2–5 players, turn timer, reconnection, leaving mid-game.
- **Social**: friend codes (`Name#1234`), requests, live online / in-game / offline presence.
- **Player notebook**: statistics, hand-by-hand history, 12 achievements, leaderboard,
  dashboard, “You vs the solver”.
- **Range trainer**: explore example ranges with lessons and the AI's real preflop ranges
  (computed from the strategy by the server), paint your own ranges with mixed frequencies,
  and see the range you **actually played** with your clearest preflop mistakes.

---

## 🚀 Quick start

Requirements: Podman, a Podman Compose provider, OpenSSL (for the local certificate).
On macOS, run `podman machine start` first; on Fedora, Podman runs natively.

```bash
cp .env.example .env
make            # certificates, images, containers; migrations run at server startup
```

Open <https://localhost:8443> (port `8080` redirects to HTTPS). The certificate is
self-signed for local development, so the browser asks for confirmation the first time.

```bash
make down       # stop, keep the database
make fclean     # remove containers, service images and dist; keep the database
make re         # fclean + make
make fclean-db  # also deletes the PostgreSQL volume (all accounts and data)
```

Only nginx publishes host ports; PostgreSQL and Fastify talk over the private Compose
network.

### Local development

```bash
make install            # dependencies + Prisma client
make postgres-up && make migrate
npm run dev             # Vite on :3000 (proxies /api) + Fastify on :3100
npm run debug_ia        # AI cards visible + large decision panel
```

### Tests and build

```bash
npm run test:ai         # pure poker, betting and MCCFR tests
make test-server        # backend integration tests (starts PostgreSQL)
make test               # both
npm run build           # production front-end build
npm run docs:man        # every MAN.md → docs/man/index.html
```

The AI strategy (`server/data/strategy.bin`) is produced from the solver with
`npm run ai:sync` (reads `../CFR/data` or `$MCCFR_DIR`).

---

## 📋 ft_transcendence

### Team and roles

| Member | Role | Main contributions |
|---|---|---|
| **rmahrez** (Rayen) | Product owner, tech lead, developer | C++ MCCFR solver and Slumbot benchmark, poker engine, AI integration, 3D scene and UI, backend (auth, games, stats, dashboard, friends, online tables), tests and documentation |
| **adecauch** (Antoine) | DevOps | Podman Compose stack (`server`, `nginx`), HTTPS, first version of the server-side WebSocket table |

### Project management

Work was tracked in a roadmap (`ressource/ROADMAP.md`) listing the mandatory part, each
module with its points and status, and the phases of the project. Decisions and their
reasons are recorded in the documentation next to the code.

### Technical stack

| Layer | Choice | Why |
|---|---|---|
| Solver | C++20, OMPEval, `std::atomic_ref` | Performance-critical training loop; lock-free shared arrays |
| Front end | Vanilla JS (ES modules), Three.js 0.169, Vite, Chart.js, jsPDF | Full control over the 3D scene and the rendering pipeline |
| Backend | Node, Fastify 5, WebSocket, SSE | Same language as the shared engine, schema-validated routes |
| Database | PostgreSQL 17, Prisma 6 | Relational hand history, versioned migrations |
| Deployment | Podman Compose, nginx | One-command start, HTTPS termination |

### Database schema

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ Game : plays
    Game ||--o{ Hand : contains
    Hand ||--o{ Action : records
    User ||--o{ UserAchievement : unlocks
    User ||--o{ PlayerInfoset : "decisions by solver key"
    User ||--o{ SavedRange : saves
    User ||--o{ Friendship : "requests / receives"
    User ||--o{ TableInvitation : "sends / receives"
```

`Hand` / `Action` are the source of truth; `PlayerInfoset` is derived data and can be
rebuilt with `npm --prefix server run db:rebuild-infosets`. All relations cascade on user
deletion. Six hand-written, versioned migrations.

### Modules

| Module | Type | Status |
|---|---|---|
| Advanced 3D graphics (Three.js) | Major | ✅ |
| Complete web-based game | Major | ✅ |
| AI opponent (C++ MCCFR) | Major | ✅ |
| Statistics dashboard | Major | ✅ |
| Real-time features (WebSocket, SSE) | Major | ✅ |
| Remote players | Major | ✅ |
| Multiplayer (3+ players) | Major | ✅ |
| Standard user management (friends, presence) | Major | 🟡 profile and avatar in progress |
| Game statistics and match history | Minor | ✅ |
| Backend framework (Fastify) | Minor | ✅ |
| ORM (Prisma) | Minor | ✅ |
| Game customization | Minor | 🟡 |
| Gamification (achievements, leaderboard) | Minor | 🟡 XP / levels to do |

### Use of AI

AI assistants (Claude Code) were used as a pair-programming tool: reviewing code,
writing tests and documentation, and investigating bugs. The algorithms, the abstraction
choices, the benchmark methodology and the architecture were designed and validated by the
team; every change was read, tested and is explained in the documentation so it can be
defended during evaluation.

### Resources

- Zinkevich et al., *Regret Minimization in Games with Incomplete Information* (CFR), 2007.
- Lanctot et al., *Monte Carlo Sampling for Regret Minimization in Extensive Games*, 2009.
- Brown & Sandholm, *Superhuman AI for heads-up no-limit poker: Libratus beats top professionals*, 2017;
  *Superhuman AI for multiplayer poker* (Pluribus), 2019.
- Johanson et al., *Evaluating State-Space Abstractions in Extensive-Form Games*, 2013.
- [Slumbot](https://www.slumbot.com) and its public API.
- [OMPEval](https://github.com/zekyll/OMPEval), [Three.js](https://threejs.org/docs/),
  [Fastify](https://fastify.dev/docs/), [Prisma](https://www.prisma.io/docs).

---

## 🧭 Known limits and next steps

- **EHS buckets ignore hand potential**: a flush draw and a weak made hand can share a bucket.
  Next: potential-aware buckets (EHS histograms + Earth Mover's Distance) and OCHS.
- **Faster convergence**: Discounted / Linear CFR and regret-based pruning for rare nodes.
- **Multiway**: the blueprint is heads-up; with more players, the bot approximates the table
  as “me against the rest”. Real-time subgame search à la Pluribus is the long-term goal.
- **Distinct difficulty levels** from the same strategy, OAuth 42, profile and avatar.

---

## Credits

- Card faces: RevK SVG playing cards, CC0.
- Dealer, characters and props: Quaternius, CC0.
- Table: “Poker Table” by Pieter Ferreira, CC BY 4.0, modified for this project.
- Fonts: Rye, Lilita One and Nunito, SIL Open Font License.

<div align="center">

**Rayen Mahrez** · open to quantitative research / trading and gaming engineering roles ·
[GitHub](https://github.com/rmahrez19)

</div>
