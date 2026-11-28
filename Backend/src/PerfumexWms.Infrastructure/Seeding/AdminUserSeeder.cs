using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>Seeds a default system administrator user and assigns the SYSTEM_ADMIN role, along with initial organizational context.</summary>
/// <remarks>
/// The initial admin password comes from configuration (<c>Seeding:AdminInitialPassword</c>, environment variable
/// <c>Seeding__AdminInitialPassword</c>, or dotnet user-secrets). It is used only when the admin user does not exist yet;
/// an existing password hash is never overwritten. In Production the setting is required.
/// </remarks>
public sealed class AdminUserSeeder(
    PasswordSecurityService passwordSecurityService,
    IConfiguration configuration,
    IHostEnvironment environment,
    ILogger<AdminUserSeeder> logger) : IdempotentSeeder
{
    public override int Order => 30;

    private const string AdminUserName = "admin";
    private const string AdminEmail = "admin@perfumex.com";
    private const string AdminDisplayName = "System Administrator";
    internal const string AdminPasswordSetting = "Seeding:AdminInitialPassword";
    private const int MinimumPasswordLength = 12;

    private string ResolveInitialPassword()
    {
        var configured = configuration[AdminPasswordSetting];
        if (!string.IsNullOrWhiteSpace(configured))
        {
            if (configured.Length < MinimumPasswordLength)
            {
                throw new InvalidOperationException($"{AdminPasswordSetting} must be at least {MinimumPasswordLength} characters.");
            }
            return configured;
        }

        if (environment.IsProduction())
        {
            throw new InvalidOperationException(
                $"{AdminPasswordSetting} is not set. Set it as an environment variable (Seeding__AdminInitialPassword) before seeding in Production.");
        }

        // Outside Production: a random one-time password, written once to the log so a developer can sign in.
        var generated = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(18)) + "a1!";
        logger.LogWarning("{Setting} is not set. A random initial admin password was generated for this {Environment} database: {Password}",
            AdminPasswordSetting, environment.EnvironmentName, generated);
        return generated;
    }

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        var existingUser = await context.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.UserName == AdminUserName || u.Email == AdminEmail, cancellationToken);

        var adminRole = await context.Roles
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(r => r.Code == "SYSTEM_ADMIN", cancellationToken);

        User user;
        if (existingUser is null)
        {
            user = new User(AdminUserName, AdminEmail, AdminDisplayName, isActive: true);
            var passwordHash = passwordSecurityService.Hash(ResolveInitialPassword());
            user.SetPasswordHash(passwordHash, DateTime.UtcNow);
            // The initial password sits in configuration (and maybe in a log), so the admin must replace it at first sign-in.
            user.RequirePasswordChange();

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
            user = existingUser;
            bool modified = false;

            // Never overwrite an existing password. Only an admin without any password gets the initial one.
            if (string.IsNullOrEmpty(user.PasswordHash))
            {
                var passwordHash = passwordSecurityService.Hash(ResolveInitialPassword());
                user.SetPasswordHash(passwordHash, DateTime.UtcNow);
                user.RequirePasswordChange();
                modified = true;
            }

            if (!user.IsActive)
            {
                user.UpdateProfile(user.Email, user.DisplayName, isActive: true);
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
                    .AnyAsync(ur => ur.UserId == user.Id && ur.RoleId == adminRole.Id && !ur.IsDeleted, cancellationToken);

                if (!hasRole)
                {
                    context.UserRoles.Add(new UserRole(user.Id, adminRole.Id));
                    await context.SaveChangesAsync(cancellationToken);
                }
            }
        }

        // Seed initial default Company if none exists
        var company = await context.Companies
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(c => !c.IsDeleted, cancellationToken);

        if (company is null)
        {
            company = new Company(
                code: "PERFUMEX-HQ",
                name: "Perfumex Luxury Fragrances",
                legalName: "Perfumex Luxury Fragrances LLC",
                countryCode: "SA",
                baseCurrencyCode: "SAR",
                isActive: true
            );
            context.Companies.Add(company);
            await context.SaveChangesAsync(cancellationToken);
        }

        // Seed initial default Branch if none exists
        var branch = await context.Branches
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(b => b.CompanyId == company.Id && !b.IsDeleted, cancellationToken);

        if (branch is null)
        {
            branch = new Branch(
                companyId: company.Id,
                code: "BR-MAIN",
                name: "Main Logistics Center",
                isActive: true
            );
            context.Branches.Add(branch);
            await context.SaveChangesAsync(cancellationToken);
        }

        // Seed initial default Warehouse if none exists
        var warehouse = await context.Warehouses
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(w => w.CompanyId == company.Id && w.BranchId == branch.Id && !w.IsDeleted, cancellationToken);

        if (warehouse is null)
        {
            warehouse = new Warehouse(
                companyId: company.Id,
                branchId: branch.Id,
                code: "WH-MAIN",
                name: "Central Perfume Warehouse",
                type: "Main",
                isActive: true
            );
            context.Warehouses.Add(warehouse);
            await context.SaveChangesAsync(cancellationToken);
        }

        // Ensure Admin user has memberships in company, branch, and warehouse
        var hasCompany = await context.UserCompanies
            .IgnoreQueryFilters()
            .AnyAsync(uc => uc.UserId == user.Id && uc.CompanyId == company.Id && !uc.IsDeleted, cancellationToken);
        if (!hasCompany)
        {
            context.UserCompanies.Add(new UserCompany(user.Id, company.Id));
        }

        var hasBranch = await context.UserBranches
            .IgnoreQueryFilters()
            .AnyAsync(ub => ub.UserId == user.Id && ub.CompanyId == company.Id && ub.BranchId == branch.Id && !ub.IsDeleted, cancellationToken);
        if (!hasBranch)
        {
            context.UserBranches.Add(new UserBranch(user.Id, company.Id, branch.Id));
        }

        var hasWarehouse = await context.UserWarehouses
            .IgnoreQueryFilters()
            .AnyAsync(uw => uw.UserId == user.Id && uw.CompanyId == company.Id && uw.WarehouseId == warehouse.Id && !uw.IsDeleted, cancellationToken);
        if (!hasWarehouse)
        {
            context.UserWarehouses.Add(new UserWarehouse(user.Id, company.Id, warehouse.Id));
        }

        // Ensure Admin user has default context settings
        var userDefaults = await context.UserDefaults
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(ud => ud.UserId == user.Id && !ud.IsDeleted, cancellationToken);

        if (userDefaults is null)
        {
            userDefaults = new UserDefaults(user.Id, language: "ar");
            userDefaults.SetDefaults(company.Id, branch.Id, warehouse.Id, "ar");
            context.UserDefaults.Add(userDefaults);
        }
        else if (userDefaults.DefaultCompanyId is null)
        {
            userDefaults.SetDefaults(company.Id, branch.Id, warehouse.Id, userDefaults.Language ?? "ar");
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
