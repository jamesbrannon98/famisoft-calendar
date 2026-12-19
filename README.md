# famisoft-calendar

A family calendar for your family's own devices, reached over Tailscale. Everyone signs in with their own account.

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
| `FAMISOFT_CALENDAR_ADDR` | `127.0.0.1:8484` |
| `FAMISOFT_CALENDAR_DB` | `famisoft-calendar.db` |

**After a schema change**, delete the `.db` file (and any `.db-wal` / `.db-shm` beside it). The server won't always notice an old database.

## Accounts

The first time the server starts, it asks in the terminal for the **admin's** account. Everyone else creates their own account from the sign-in page with the **family code**, which the admin creates in the app. A code is shown only once; making a new one replaces it.

For maintenance, on the computer running the server:

```sh
famisoft-calendar user list
famisoft-calendar user passwd <username>     # also signs them out everywhere
famisoft-calendar user remove <username>     # their events stay
```

Passwords need at least 12 characters. The admin's account can't be removed.

## Develop

```sh
go run . http              # terminal 1: API on :8484
cd web && npm run dev      # terminal 2: open http://localhost:5173
```

## Raspberry Pi build

```powershell
$env:GOOS="linux"; $env:GOARCH="arm64"; go build -o bin/famisoft-calendar-linux-arm64 .; Remove-Item Env:GOOS, Env:GOARCH
```

The server only listens on its own computer. Family devices reach it through `tailscale serve`, which adds HTTPS, at home and away (see `docs/PLAN.md`, Part 6).