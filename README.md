# Habit Tracker

A single-user, installable habit tracker.

- `api/`: ASP.NET Core Web API on .NET 10, EF Core, PostgreSQL
- `web/`: Angular PWA, plain CSS

## Prerequisites

.NET 10 SDK, Node.js 22.22.3+ or 24.15+, and Docker.

## Run it

From the repo root, each of the last two in its own terminal:

```sh
docker compose up -d --wait
dotnet run --project api/HabitTrack.Api
cd web && npm ci && npm start
```

- App: http://localhost:4200 (calls to `/api` are proxied to the API)
- Swagger: http://localhost:5049/swagger
- Health, including the database: http://localhost:5049/api/health

On first open, choose "Create your account". The app allows one account, and
registration closes once it exists. In development the API applies database
migrations when it starts; on an empty database it logs one failed query for
`__EFMigrationsHistory` first, which is normal.

The service worker is off under `npm start`; it only runs in production builds.

## Check it

```sh
dotnet test api
cd web && npm test -- --watch=false && npm run build
```

The API tests need the PostgreSQL container running. Each test makes its own
temporary database and deletes it. Set `TEST_POSTGRES` to a connection string to
use another server.

## Change the database

```sh
cd api && dotnet tool restore
dotnet ef migrations add <Name> --project HabitTrack.Api -o Data/Migrations
```

## Configuration

The API needs the `ConnectionStrings__Default` environment variable outside
development. The credentials in `docker-compose.yml` and
`appsettings.Development.json` are for the local database only.
