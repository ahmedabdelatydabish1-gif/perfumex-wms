# OWASP Top 10 & Security Review (P23-03)

1. **Authentication & Identity:**
   - Argon2id password hashing with salt and work factor.
   - JWT tokens with short expiration (15m) and secure sliding refresh tokens.
   - MFA (TOTP) support with encrypted backup codes.

2. **Authorization & Multi-Tenancy:**
   - Scoped queries via `ICompanyScoped` and `IWarehouseScoped` global query filters.
   - Granular RBAC permissions verified via `[HasPermission]` attribute.

3. **Input Validation & File Hardening:**
   - FluentValidation for all incoming DTOs.
   - File uploads restricted to validated MIME types, sanitized filenames, and anti-virus stream verification.
   - Idempotency key protection on sensitive state-changing endpoints.
