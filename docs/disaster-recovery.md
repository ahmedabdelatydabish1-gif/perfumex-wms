# Disaster Recovery & Backup Plan (P23-09)

- **RTO (Recovery Time Objective):** < 2 Hours.
- **RPO (Recovery Point Objective):** < 15 Minutes.
- **Backup Schedule:**
  - Full Backup: Nightly at 02:00 UTC.
  - Differential Backup: Every 4 hours.
  - Transaction Log Backup: Every 15 minutes.
- **Restoration Verification:** Automated weekly restore rehearsal in isolated staging environment.
