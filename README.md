# famisoft-calendar

A family calendar for the home network. It's one Go server that stores events in a SQLite file and also serves the web app. It's built to run on a Raspberry Pi. Design and roadmap are in `docs/PLAN.md`.

## Requirements

- Go 1.26+
- Node.js 24+ (only needed to build the web app)

## Build and run

```sh
cd web && npm install && npm run build && cd ..
go build -o bin/famisoft-calendar.exe .
./bin/famisoft-calendar.exe http
```

The web app is embedded in the binary, so rebuild the server after `npm run build`. At startup the server logs the addresses to open.

| Environment variable | Default |
|----------------------|---------|
| `FAMISOFT_CALENDAR_ADDR` | `:8484` |
| `FAMISOFT_CALENDAR_DB` | `famisoft-calendar.db` |

**After a schema change**, delete the `.db` file (and any `.db-wal` / `.db-shm` beside it). The server won't always notice an old database.

## Develop

```sh
go run . http              # terminal 1: API on :8484
cd web && npm run dev      # terminal 2: open http://localhost:5173
```

## Raspberry Pi build

```powershell
$env:GOOS="linux"; $env:GOARCH="arm64"; go build -o bin/famisoft-calendar-linux-arm64 .; Remove-Item Env:GOOS, Env:GOARCH
```

Away-from-home access will go through Tailscale.