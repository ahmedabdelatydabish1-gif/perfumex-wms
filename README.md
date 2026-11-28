# PERFUMEX WMS (Demo v2)

Demo of a B2B perfume warehouse management system with AI, by H.Hunters. It is a demo, not production: every capability is labelled Real, Simulated or Planned.

## Stack
- Backend: ASP.NET Core 8 Web API (`Backend/`), EF Core, SQL Server
- Frontend: Angular 19, standalone components (`Frontend/`)
- AI service: Python, planned (`ai-service/`, not created yet)

## Structure
```
Backend/           ASP.NET Core solution (Domain, Application, Infrastructure, Api, *.Tests)
Frontend/          Angular workspace
CLAUDE.md          Rules and commands for working on this repo (read first)
docs/              PROJECT_STATE.md (plan, decisions), AI_HOOKUP.md, FEATURE_CATALOG.md, tasks20.md (task list)
docs/archive/      v1 build instructions (PROJECT_PROMPT.md, TASKS.md): history only, do not follow
```

## Getting started
See the Commands section of `CLAUDE.md`. Secrets are never committed: copy `Backend/src/PerfumexWms.Api/appsettings.Example.json` to `appsettings.Development.json` and fill in your own values.

## Branches
- `main` only. Pull before you start, make small commits straight to `main`, and push when it builds and the tests you touched pass. Use a short branch only for risky work and merge it yourself.
- Tag a working state as `demo-ok-N`. The v1 state is tagged `v1-baseline`.

## Commit convention
`type(scope): short description`, for example `fix(security): read admin password from configuration`. Use the feature id (F01 to F80) or task id (T001 to T237) as the scope when there is one.
Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.
