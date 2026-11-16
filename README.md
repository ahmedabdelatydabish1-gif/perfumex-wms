# PERFUMEX WMS

Specialized warehouse management system for perfumes and related B2B products.

## Stack
- Backend: ASP.NET Core Web API (`Backend/`), EF Core
- Frontend: Angular, standalone components, lazy-loaded feature routes (`Frontend/`)
- Database: SQL Server

## Structure
```
Backend/           ASP.NET Core solution (Domain, Application, Infrastructure, Api, *.Tests)
Frontend/          Angular workspace
TASKS.md           Task list. Execute strictly top to bottom.
PROJECT_PROMPT.md  Agent working procedure and project overview.
```

## Branches
- `main`: stable code.
- `develop`: integration branch. Work branches from `develop` and returns through a pull request.

## Commit convention
`type(TASK-ID): short description`, for example `feat(P0-03): ASP.NET Core solution structure`.
Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.

## Working on a task
1. Open `TASKS.md` and take the first unchecked task whose phase prerequisites are complete.
2. Implement it, make the build and tests pass.
3. Change its checkbox from `[ ]` to `[x]`, commit and push with the convention above.
