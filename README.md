# Demonic Bingo

## Stack

Node 24 + Postgres backend in `server/`; React 19 frontend in `web/`; RuneLite plugin
(Java/Gradle) in `bingo-plugin/`.

## Quickstart

- Start Postgres: `docker compose up -d`
- Start server: `cd server && npm i && npm run seed && npm run dev`
- Start web: `cd web && npm i && npm run dev`
- Build plugin: `cd bingo-plugin && ./gradlew shadowJar`
  - Copy output jar to `~/.runelite/sideloaded-plugins/`
  - Launch RuneLite with `--developer-mode`

## Layout

```
server/        Node 24 API + DB migrations
web/           React 19 SPA
bingo-plugin/  RuneLite plugin (independent repo)
```
