using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>Seeds a default system administrator user and assigns the SYSTEM_ADMIN role.</summary>
public sealed class AdminUserSeeder(PasswordSecurityService passwordSecurityService) : IdempotentSeeder
{
    public override int Order => 30;

    private const string AdminUserName = "admin";
    private const string AdminEmail = "admin@perfumex.com";
    private const string AdminDisplayName = "System Administrator";
    private const string AdminPassword = "Admin@123456!";

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        context.AllowSystemScopeBypass = true;
        try
        {
            var existingUser = await context.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.UserName == AdminUserName || u.Email == AdminEmail, cancellationToken);

        var adminRole = await context.Roles
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(r => r.Code == "SYSTEM_ADMIN", cancellationToken);

        if (existingUser is null)
        {
            var user = new User(AdminUserName, AdminEmail, AdminDisplayName, isActive: true);
            var passwordHash = passwordSecurityService.Hash(AdminPassword);
            user.SetPasswordHash(passwordHash, DateTime.UtcNow);

            context.Users.Add(user);
            await context.SaveChangesAsync(cancellationToken);

            if (adminRole is not null)
            {
                context.UserRoles.Add(new UserRole(user.Id, adminRole.Id));
                await context.SaveChangesAsync(cancellationToken);
            }
        }
        else
        {
            bool modified = false;

            if (string.IsNullOrEmpty(existingUser.PasswordHash) || !passwordSecurityService.Verify(existingUser.PasswordHash, AdminPassword))
            {
                var passwordHash = passwordSecurityService.Hash(AdminPassword);
                existingUser.SetPasswordHash(passwordHash, DateTime.UtcNow);
                modified = true;
            }

            if (!existingUser.IsActive)
            {
                existingUser.UpdateProfile(existingUser.Email, existingUser.DisplayName, isActive: true);
                modified = true;
            }

            if (modified)
            {
                await context.SaveChangesAsync(cancellationToken);
            }

            if (adminRole is not null)
            {
                var hasRole = await context.UserRoles
                    .IgnoreQueryFilters()
                    .AnyAsync(ur => ur.UserId == existingUser.Id && ur.RoleId == adminRole.Id && !ur.IsDeleted, cancellationToken);

                if (!hasRole)
                {
                    context.UserRoles.Add(new UserRole(existingUser.Id, adminRole.Id));
                    await context.SaveChangesAsync(cancellationToken);
                }
            }
        }
        }
        finally
        {
            context.AllowSystemScopeBypass = false;
        }
    }
}