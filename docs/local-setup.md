# Local setup

PERFUMEX WMS has three parts: a SQL Server database, an ASP.NET Core API (`Backend/`) and an Angular web app (`Frontend/`).

## Option 1: Docker Compose (recommended)

Requirements: Docker Desktop (or Docker Engine with the Compose plugin).

1. Create a `.env` file in the repo root with a strong SQL Server password:
   ```
   SA_PASSWORD=Use-A-Strong-Passw0rd
   ```
2. Start the stack:
   ```
   docker compose up --build
   ```
3. Open the app at http://localhost:4200 and the API docs at http://localhost:5000/swagger.

Services:

| Service | URL | Notes |
| --- | --- | --- |
| Web (Angular dev server) | http://localhost:4200 | Calls to `/api` go to the API container |
| API | http://localhost:5000 | Swagger UI at `/swagger` |
| SQL Server | localhost:1433 | Login `sa` with `SA_PASSWORD` |

On the first start the API applies the migrations and runs the seeders (`Seeding:Enabled` is `true` in this stack).

## Option 2: Run each part on your machine

Requirements: .NET SDK 8.0, Node.js 22, and SQL Server (LocalDB or a full instance).

**Database and API**

1. Set the connection string in `Backend/src/PerfumexWms.Api/appsettings.Development.json`, or with an environment variable: `ConnectionStrings__Default`.
2. Run:
   ```
   cd Backend/src/PerfumexWms.Api
   dotnet run
   ```
   The API listens on the port shown in the console. Migrations and seeders run on start in Development.

**Web app**

1. Install packages and start the dev server. Requests to `/api` are proxied to `http://localhost:5000` by `Frontend/proxy.conf.json`:
   ```
   cd Frontend
   npm install
   npx ng serve --proxy-config proxy.conf.json
   ```
2. Open http://localhost:4200.

## Useful endpoints

| Endpoint | Purpose |
| --- | --- |
| `/swagger` | API documentation (Development only) |
| `/health` | Health check with the database check; returns 503 when unhealthy |
| `/health/live` | Process check without the database |
| `/metrics` | Request counts, error counts and average duration since start |

## Configuration notes

- **Arabic messages need ICU.** The API reads messages in Arabic through culture data, so do not set `InvariantGlobalization`. The Docker image includes ICU.
- **Seeding** runs in Development by default. It never runs in Production unless the code is changed; use `Seeding:Enabled` to switch it on or off elsewhere.
- **Secrets** such as `SA_PASSWORD` belong in `.env` or environment variables, never in committed files.
