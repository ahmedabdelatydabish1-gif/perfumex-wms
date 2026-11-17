using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence.Idempotency;

namespace PerfumexWms.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUser currentUser) : DbContext(options)
{
    public DbSet<IdempotencyRecord> IdempotencyRecords => Set<IdempotencyRecord>();

    public DbSet<Company> Companies => Set<Company>();

    public DbSet<Branch> Branches => Set<Branch>();

    public DbSet<User> Users => Set<User>();

    public DbSet<Role> Roles => Set<Role>();

    public DbSet<Permission> Permissions => Set<Permission>();

    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();

    public DbSet<UserRole> UserRoles => Set<UserRole>();

    public DbSet<Warehouse> Warehouses => Set<Warehouse>();

    public DbSet<UserCompany> UserCompanies => Set<UserCompany>();
    public DbSet<UserBranch> UserBranches => Set<UserBranch>();
    public DbSet<UserWarehouse> UserWarehouses => Set<UserWarehouse>();
    public DbSet<UserDefaults> UserDefaults => Set<UserDefaults>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<UserMfa> UserMfas => Set<UserMfa>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        var entityTypes = modelBuilder.Model.GetEntityTypes()
            .Where(e => typeof(BaseEntity).IsAssignableFrom(e.ClrType))
            .ToList();

        foreach (var entityType in entityTypes)
        {
            var entity = modelBuilder.Entity(entityType.ClrType);
            entity.Property(nameof(BaseEntity.RowVersion)).IsRowVersion();
            entity.Property(nameof(BaseEntity.CreatedBy)).HasMaxLength(100);
            entity.Property(nameof(BaseEntity.UpdatedBy)).HasMaxLength(100);
            entity.HasQueryFilter(BuildEntityFilter(entityType.ClrType));
        }
    }

    private IReadOnlyCollection<Guid> CurrentCompanyIds => currentUser.CompanyIds;
    private IReadOnlyCollection<Guid> CurrentBranchIds => currentUser.BranchIds;
    private IReadOnlyCollection<Guid> CurrentWarehouseIds => currentUser.WarehouseIds;
    private IReadOnlyCollection<string> CurrentCompanyBranchKeys => currentUser.CompanyBranchScopes
        .Select(scope => $"{scope.CompanyId:D}:{scope.BranchId:D}").ToArray();
    private IReadOnlyCollection<string> CurrentCompanyWarehouseKeys => currentUser.CompanyWarehouseScopes
        .Select(scope => $"{scope.CompanyId:D}:{scope.WarehouseId:D}").ToArray();
    private bool IsSystemContext => currentUser.IsSystemContext;

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        EnforceScopeBoundaries();
        ApplyAuditInformation();
        try
        {
            return base.SaveChanges(acceptAllChangesOnSuccess);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConcurrencyConflictException();
        }
    }

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        await EnforceScopeBoundariesAsync(cancellationToken);
        ApplyAuditInformation();
        try
        {
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // The row was changed or deleted by someone else since it was loaded. The user must reload and retry.
            throw new ConcurrencyConflictException();
        }
    }

    private void ApplyAuditInformation()
    {
        var now = DateTime.UtcNow;
        var userId = currentUser.UserId;

        foreach (var entry in ChangeTracker.Entries<BaseEntity>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    entry.Entity.CreatedAt = now;
                    entry.Entity.CreatedBy = userId;
                    break;

                case EntityState.Modified:
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedBy = userId;
                    break;

                case EntityState.Deleted:
                    // Hard deletes are turned into soft deletes.
                    entry.State = EntityState.Modified;
                    entry.Entity.MarkDeleted();
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedBy = userId;
                    break;
            }
        }
    }

    private LambdaExpression BuildEntityFilter(Type entityType)
    {
        var parameter = Expression.Parameter(entityType, "e");
        Expression body = Expression.Equal(Expression.Property(parameter, nameof(BaseEntity.IsDeleted)), Expression.Constant(false));
        if (entityType == typeof(Company))
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(Company.Id)));
        else if (entityType == typeof(Branch))
            body = Expression.AndAlso(body, BuildPairScopePredicate(parameter, nameof(Branch.CompanyId), nameof(Branch.Id), nameof(CurrentCompanyBranchKeys)));
        else if (entityType == typeof(Warehouse))
        {
            body = Expression.AndAlso(body, BuildPairScopePredicate(parameter, nameof(Warehouse.CompanyId), nameof(Warehouse.BranchId), nameof(CurrentCompanyBranchKeys)));
            body = Expression.AndAlso(body, BuildPairScopePredicate(parameter, nameof(Warehouse.CompanyId), nameof(Warehouse.Id), nameof(CurrentCompanyWarehouseKeys)));
        }
        else if (typeof(IBranchScoped).IsAssignableFrom(entityType))
            body = Expression.AndAlso(body, BuildPairScopePredicate(parameter, nameof(IBranchScoped.CompanyId), nameof(IBranchScoped.BranchId), nameof(CurrentCompanyBranchKeys)));
        else if (typeof(IWarehouseScoped).IsAssignableFrom(entityType))
            body = Expression.AndAlso(body, BuildPairScopePredicate(parameter, nameof(IWarehouseScoped.CompanyId), nameof(IWarehouseScoped.WarehouseId), nameof(CurrentCompanyWarehouseKeys)));
        else if (typeof(ICompanyScoped).IsAssignableFrom(entityType))
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(ICompanyScoped.CompanyId)));
        if (entityType == typeof(User))
            body = Expression.AndAlso(body, BuildUserCompanyPredicate(parameter));
        return Expression.Lambda(body, parameter);
    }

    private Expression BuildScopePredicate(ParameterExpression entity, string idsProperty, string entityIdProperty)
    {
        var context = Expression.Constant(this);
        var ids = Expression.Property(context, idsProperty);
        var id = Expression.Property(entity, entityIdProperty);
        var contains = Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], ids, id);
        return Expression.OrElse(Expression.Property(context, nameof(IsSystemContext)), contains);
    }

    private Expression BuildPairScopePredicate(ParameterExpression entity, string companyProperty, string resourceProperty, string scopeKeysProperty)
    {
        var companyId = Expression.Property(entity, companyProperty);
        var resourceId = Expression.Property(entity, resourceProperty);
        var toString = typeof(Guid).GetMethod(nameof(Guid.ToString), Type.EmptyTypes)!;
        var companyText = Expression.Call(companyId, toString);
        var resourceText = Expression.Call(resourceId, toString);
        var key = Expression.Call(typeof(string).GetMethod(nameof(string.Concat), [typeof(string), typeof(string), typeof(string)])!, companyText, Expression.Constant(":"), resourceText);
        var scopeKeys = Expression.Property(Expression.Constant(this), scopeKeysProperty);
        var contains = Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(string)], scopeKeys, key);
        return Expression.OrElse(Expression.Property(Expression.Constant(this), nameof(IsSystemContext)), contains);
    }

    private Expression BuildUserCompanyPredicate(ParameterExpression user)
    {
        var membership = Expression.Parameter(typeof(UserCompany), "membership");
        var userId = Expression.Property(membership, nameof(UserCompany.UserId));
        var outerId = Expression.Property(user, nameof(User.Id));
        var sameUser = Expression.Equal(userId, outerId);
        var companyId = Expression.Property(membership, nameof(UserCompany.CompanyId));
        var ids = Expression.Property(Expression.Constant(this), nameof(CurrentCompanyIds));
        var inScope = Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], ids, companyId);
        var predicate = Expression.Lambda(Expression.AndAlso(sameUser, inScope), membership);
        var memberships = Expression.Property(user, nameof(User.Companies));
        var any = Expression.Call(typeof(Enumerable), nameof(Enumerable.Any), [typeof(UserCompany)], memberships, predicate);
        return Expression.OrElse(Expression.Property(Expression.Constant(this), nameof(IsSystemContext)), any);
    }

    private void EnforceScopeBoundaries()
    {
        if (currentUser.IsSystemContext) return;
        foreach (var entry in ChangeTracker.Entries<BaseEntity>().Where(x => x.State is EntityState.Added or EntityState.Modified or EntityState.Deleted))
        {
            var databaseValues = entry.State == EntityState.Added ? null : entry.GetDatabaseValues();
            ValidateScopeEntry(entry, databaseValues);
        }
    }

    private async Task EnforceScopeBoundariesAsync(CancellationToken cancellationToken)
    {
        if (currentUser.IsSystemContext) return;
        foreach (var entry in ChangeTracker.Entries<BaseEntity>().Where(x => x.State is EntityState.Added or EntityState.Modified or EntityState.Deleted))
        {
            var databaseValues = entry.State == EntityState.Added ? null : await entry.GetDatabaseValuesAsync(cancellationToken);
            if (entry.Entity is User user)
            {
                if (entry.State == EntityState.Added)
                {
                    var hasAuthorizedMembership = ChangeTracker.Entries<UserCompany>()
                        .Any(link => link.State == EntityState.Added && link.UserId == user.Id && currentUser.CompanyIds.Contains(link.CompanyId));
                    if (!hasAuthorizedMembership) throw new ScopeForbiddenException();
                }
                else if (!IsAuthenticationCounterOnly(entry)
                    && !await UserCompanies.IgnoreQueryFilters().AnyAsync(link => link.UserId == user.Id && currentUser.CompanyIds.Contains(link.CompanyId), cancellationToken))
                    throw new ScopeForbiddenException();
                continue;
            }
            ValidateScopeEntry(entry, databaseValues);
        }
    }

    private static bool IsAuthenticationCounterOnly(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry)
    {
        if (entry.State != EntityState.Modified) return false;
        var allowed = new HashSet<string>(StringComparer.Ordinal)
        {
            nameof(User.FailedLoginCount), nameof(User.LockoutEndUtc), nameof(BaseEntity.UpdatedAt), nameof(BaseEntity.UpdatedBy)
        };
        var changed = entry.Properties.Where(property => property.IsModified).Select(property => property.Metadata.Name);
        return changed.Any() && changed.All(allowed.Contains);
    }

    private void ValidateScopeEntry(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry, Microsoft.EntityFrameworkCore.ChangeTracking.PropertyValues? databaseValues)
    {
        var isNew = entry.State == EntityState.Added;
        if (!isNew && databaseValues is null) throw new ScopeForbiddenException();

        if (entry.Entity is User user)
        {
            if (isNew)
            {
                var hasAuthorizedMembership = ChangeTracker.Entries<UserCompany>()
                    .Any(link => link.State == EntityState.Added && link.UserId == user.Id && currentUser.CompanyIds.Contains(link.CompanyId));
                if (!hasAuthorizedMembership) throw new ScopeForbiddenException();
            }
            else if (!IsAuthenticationCounterOnly(entry)
                && !UserCompanies.IgnoreQueryFilters().Any(link => link.UserId == user.Id && currentUser.CompanyIds.Contains(link.CompanyId)))
                throw new ScopeForbiddenException();
            return;
        }

        if (entry.Entity is Company)
        {
            ValidateScopeProperty(entry, databaseValues, nameof(Company.Id), currentUser.CompanyIds, isNew, compareOriginal: !isNew);
            return;
        }
        if (entry.Entity is Branch branch)
        {
            if (isNew)
                ValidateScopeProperty(entry, databaseValues, nameof(Branch.CompanyId), currentUser.CompanyIds, true);
            else
            {
                if (!currentUser.CompanyBranchScopes.Contains((branch.CompanyId, branch.Id))) throw new ScopeForbiddenException();
                ValidateStoredProperty(entry, databaseValues, nameof(Branch.CompanyId));
                ValidateStoredProperty(entry, databaseValues, nameof(Branch.Id));
            }
            return;
        }

        if (entry.Entity is ICompanyScoped companyScoped && entry.Entity is not IBranchScoped && entry.Entity is not IWarehouseScoped)
            ValidateScopeProperty(entry, databaseValues, nameof(ICompanyScoped.CompanyId), currentUser.CompanyIds, isNew);
        if (entry.Entity is UserCompany userCompany && !currentUser.CompanyIds.Contains(userCompany.CompanyId))
            throw new ScopeForbiddenException();
        if (entry.Entity is IBranchScoped branchScoped)
        {
            if (!currentUser.CompanyBranchScopes.Contains((branchScoped.CompanyId, branchScoped.BranchId))) throw new ScopeForbiddenException();
            if (!isNew)
            {
                ValidateStoredProperty(entry, databaseValues, nameof(IBranchScoped.BranchId));
                ValidateStoredProperty(entry, databaseValues, nameof(IBranchScoped.CompanyId));
            }
        }
        if (entry.Entity is IWarehouseScoped warehouseScoped && entry.Entity is not Warehouse)
        {
            if (!currentUser.CompanyWarehouseScopes.Contains((warehouseScoped.CompanyId, warehouseScoped.WarehouseId))) throw new ScopeForbiddenException();
            if (!isNew)
            {
                ValidateStoredProperty(entry, databaseValues, nameof(IWarehouseScoped.WarehouseId));
                ValidateStoredProperty(entry, databaseValues, nameof(IWarehouseScoped.CompanyId));
            }
        }

        if (entry.Entity is Warehouse warehouse)
        {
            if (!isNew && (!currentUser.CompanyBranchScopes.Contains((warehouse.CompanyId, warehouse.BranchId))
                || !currentUser.CompanyWarehouseScopes.Contains((warehouse.CompanyId, warehouse.Id)))) throw new ScopeForbiddenException();
            if (!isNew && (!Equals(databaseValues![nameof(Warehouse.CompanyId)], warehouse.CompanyId)
                || !Equals(databaseValues[nameof(Warehouse.BranchId)], warehouse.BranchId)
                || !Equals(databaseValues[nameof(Warehouse.Id)], warehouse.Id))) throw new ScopeForbiddenException();
        }
    }

    private static void ValidateStoredProperty(
        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry,
        Microsoft.EntityFrameworkCore.ChangeTracking.PropertyValues? databaseValues,
        string propertyName)
    {
        var current = entry.Property(propertyName).CurrentValue;
        var original = entry.Property(propertyName).OriginalValue;
        var stored = databaseValues?[propertyName];
        if (stored is not Guid storedId || storedId == Guid.Empty || !Equals(current, stored) || !Equals(original, stored))
            throw new ScopeForbiddenException();
    }

    private static void ValidateScopeProperty(
        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry,
        Microsoft.EntityFrameworkCore.ChangeTracking.PropertyValues? databaseValues,
        string propertyName,
        IReadOnlyCollection<Guid> allowed,
        bool isNew,
        bool compareOriginal = false)
    {
        var current = entry.Property(propertyName).CurrentValue;
        var original = entry.Property(propertyName).OriginalValue;
        if (current is not Guid currentId || currentId == Guid.Empty || !allowed.Contains(currentId))
            throw new ScopeForbiddenException();
        if (isNew) return;
        var stored = databaseValues?[propertyName];
        if (stored is not Guid storedId || !allowed.Contains(storedId) || !Equals(current, stored))
            throw new ScopeForbiddenException();
        if (compareOriginal && !Equals(original, stored)) throw new ScopeForbiddenException();
    }
}
