# Demonic Bingo RuneLite Plugin

HUD + varp-based task-completion reporter for the Demonic Bingo event.

## Build

```bash
./gradlew shadowJar
```

Artifact: `build/libs/example-1.0-SNAPSHOT-all.jar`.

## Run (RuneLite developer mode)

1. Clone RuneLite: https://github.com/runelite/runelite
2. Import `bingo-plugin/` as a module in IntelliJ (or run the jar through your own dev launcher).
3. Launch RuneLite with `--developer-mode`.
4. In Settings → **Demonic Bingo**:
   - **Profile**: one of `P1` / `P2` / `P3` / `P4`.
   - **Server URL**: e.g. `http://localhost:8787`.

## What it does

- Polls `/api/state` every 1.5 s and refreshes the HUD overlay (score, distance-to-score per team per tier).
- Each game tick, reads the 50 `LEAGUE_TASK` varps and reports bit-flipped completions to `/api/progress`.
- Flashes the viewport in team colour whenever any team scores a task (first completer only).
- Prints a chat line to the first completer and their teammate.

## Distribution

Copy the shadow jar onto the participants' machines (USB) and sideload it via RuneLite developer mode. No plugin-hub publish required.
