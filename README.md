# Demonic Bingo

Orchestrator for an [Old School RuneScape](https://oldschool.runescape.com/) bingo competition held for some friends. Two teams race to complete in-game tasks; finishing a row or column on your bingo board scores points and reshuffles the boards. A game client plugin detects tile completions, a web GUI shows the boards and handles manual entry and admin, and a server keeps everything in sync.

There's no hosted instance; it ran for a single evening. The event was as exciting as I hoped for, with the players reporting that they felt a true sense of urgency and competitiveness throughout. All parts of the tech held up nicely, with just a hickup from an unforeseen problem: the teams got far enough to partly exhaust the task pool, which the bingo boards could have handled better. Improvements for a potential later event can be seen in [Issues](https://github.com/haraldgb/demonic-bingo/issues).

<!-- HERO SHOT: full web GUI showing both team boards, scores, players. Save as docs/media/board-overview.png -->

![Demonic Bingo board overview](docs/media/board-overview.png)

## Components

- [RuneLite](https://runelite.net/) plugin: reads the task-completion bits out of the game client each tick and reports them, so tiles are claimed without manual input. Draws an in-game HUD (live scores, distance-to-score per team) and flashes the screen and gives chat information when a player finishes a task.
- Web GUI: displays both teams' two boards and a list of all tasks in the bingo pool, lets players manually register completions as a backup, and use their per-round reroll and skip. Admin area for overriding state and managing the game.
- Server: holds game state, runs the scoring and round logic, and pushes updates to all plugins and browser clients over SSE.

<details>
<summary><b>Manually registering two tiles, triggering scoring and reshuffle for both teams</b></summary>

![Scoring a line and the board reshuffling](docs/media/scoring-scramble.gif)

</details>

<details>
<summary><b>Task detection and chat notification</b></summary>

![In-game plugin HUD and score flash](docs/media/plugin-overlay.gif)
The popup is vanilla for the OSRS event. The features displayed are the detection, green blink, and server broadcast that is responsible for the chat message '[Demonic Bingo] You completed "Attack a dummy" for team GREEN' that reaches all participants.

</details>

## Tech stack

Web (`web/`): desktop React 19 Single Page Application. TanStack Query for server state, Zustand for UI state, Tailwind v4, Vite, Vitest. Live updates over server-sent events.

Server (`server/`): Node 24, Fastify, Postgres via Drizzle, Zod, SSE. No auth, by design: the plugin was distributed locally and the event ran only for one evening, leaving the risk of outside disruption tolerable. The task catalog is pulled and merged from the OSRS wiki and the community `task-json-store`, then filtered for fairness (see [Rules](#rules)).

Plugin (`bingo-plugin/`): Java plugin for [RuneLite](https://runelite.net/), the open-source OSRS client. Reads the Leagues task-completion varps each tick, reports flipped bits, and renders the HUD.

### Notes

- Two very different clients (a Java game plugin and a React app) kept in sync.
- Completion detection by reading game state from RuneLite varps.
- Task catalog merged from two upstream sources.
- Self-balancing competitive rules: leader handicap, shared pool, fairness filtering.

## Rules

Two boards for each team(RED and GREEN) run in parallel all event, an Easy board and a Medium board.

- Tasks are based off the in-game event [Demonic Pacts League](https://oldschool.runescape.wiki/w/Demonic_Pacts_League), split into Easy and Medium tiers and tagged by region. The region Varlamore and General are always in play; admin can toggle in Karamja. Completing a task crosses off its tile, auto-detected by the plugin or registered in the web GUI.
- Scoring a line: completing a full row or column removes the included tasks from the shared pool permanently, draws in replacements, and reshuffles both boards into a new round.
- Points: Easy line = 1, Medium line = 3.
- Shared pool, separate boards: both teams draw from the same pool per tier but have different bingo layouts.
- Leader handicap: the leading team gets a larger board (Easy 5×5 --> 6×6, Medium 4×4 --> 5×5).
- Once per round, per board, per team:
  - Reroll: reshuffle the board layout for the team.
  - Skip: swap one tile for the next task in the pool.
- Banned tasks, filtered out of the pool:
  - RNG-heavy tasks like random events, clue completions and collection log tasks.
  - Dominated progression chains, where clearing a harder variant implies an easier one (only the easiest rung stays).

## Running it

### Prerequisites

- Node 24+
- Docker, or a Postgres 16 instance
- A JDK for the plugin build. RuneLite targets Java 11, so JDK 11 with `JAVA_HOME` set is the safe choice. The Gradle wrapper fetches Gradle 8.10 itself, so no separate Gradle install is needed.

### Development

Postgres and schema:

```bash
docker compose up -d            # Postgres on localhost:5433 (see docker-compose.yml)
cd server
cp .env.example .env            # default DATABASE_URL already matches the Docker DB; edit only for your own Postgres
npm i
npm run db:push                 # sync the Drizzle schema (rerun if Postgres isn't accepting connections yet)
npm run seed                    # fetch + load the task catalog, start the first rounds
```

Generated SQL migrations live in `src/db/migrations/` (`npm run db:generate` after a schema change); `db:push` is what's used for local setup.

Server and web:

```bash
cd server && npm run dev        # http://localhost:8787
cd web && npm i && npm run dev  # http://localhost:5173
```

Plugin:

```bash
cd bingo-plugin
./gradlew shadowJar             # jar in build/libs/
```

Load it into RuneLite per the distribution steps below, pointing the Server URL at `http://localhost:8787`.

### Event distribution

1. After building `./gradlew shadowJar`, distribute `bingo-plugin/build/libs/example-1.0-SNAPSHOT-all.jar` by USB or some file-sharing service. It is a self-contained RuneLite with the bingo plugin added.
2. Participants also need JDK. For Windows, this downloads a jdk, adds it to path for the terminal session, and runs the self-contained client:

```bash
cd ~/Downloads
curl -L -o jre.zip "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jre/hotspot/normal/eclipse"

---- In file explorer, right click -> *Extract here* -----

JAVA_DIR=$(ls -d ~/Downloads/jre/jdk-21.0.11+10-jre | head -1)
export PATH="${JAVA_DIR}bin:$PATH"
java -ea -jar ~/Downloads/example-1.0-SNAPSHOT-all.jar
```

3. If used with Jagex launcher, add "--insecure-write-credentials" as client argument to RuneLite(configure), and run official RuneLite through launcher once to harvest credentials. After closing RuneLite, starting the snapshot jar should access the credentials as if it was opened through the Jagex Launcher.
4. Find the plugin as "Demonic Bingo" in the plugin menu. Set server URL to e.g. `http://<lan-ip>:8787` or `https://name-of.domain.com`, set profile (`P1`-`P4`) and check the "register as profile checkbox"
