# PERFUMEX WMS: Frontend

Angular workspace (standalone components, strict mode, lazy-loaded feature routes).

## Structure
```
src/app/
  app.config.ts        Application providers
  app.routes.ts        Root routes; each feature is lazy-loaded
  features/
    inventory/         One folder per feature: routes, components, services
      inventory.routes.ts
      inventory-home/
```

## Commands
- `npm install`
- `npm start`: development server
- `npm run build`: production build
