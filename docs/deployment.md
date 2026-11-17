# Production Deployment & Environment Guide (P23-08)

Production deployment utilizes containerized services behind an SSL reverse proxy (Nginx / Traefik):
- **API Service:** ASP.NET Core 8 container (`Dockerfile.prod`)
- **Web App:** Nginx-served Angular 19 production build
- **Database:** Managed Azure SQL / AWS RDS SQL Server with automated geo-replication
