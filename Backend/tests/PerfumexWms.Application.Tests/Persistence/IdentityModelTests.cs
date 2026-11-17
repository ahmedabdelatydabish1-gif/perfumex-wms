using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Application.Tests.Persistence;

public sealed class IdentityModelTests
{
    private static AppDbContext CreateContext() =>
        new(TestDb.CreateOptions(), new FixedCurrentUser("identity-model-test"));

    [Fact]
    public void Identity_entities_map_to_the_required_tables()
    {
        using var db = CreateContext();

        Assert.Equal("Users", db.Model.FindEntityType(typeof(User))?.GetTableName());
        Assert.Equal("Roles", db.Model.FindEntityType(typeof(Role))?.GetTableName());
        Assert.Equal("Permissions", db.Model.FindEntityType(typeof(Permission))?.GetTableName());
        Assert.Equal("RolePermissions", db.Model.FindEntityType(typeof(RolePermission))?.GetTableName());
        Assert.Equal("UserRoles", db.Model.FindEntityType(typeof(UserRole))?.GetTableName());
    }

    [Fact]
    public void Identity_keys_are_unique_and_join_uniqueness_ignores_soft_deleted_rows()
    {
        using var db = CreateContext();

        AssertUniqueIndex(db, typeof(User), "UserName");
        AssertUniqueIndex(db, typeof(User), "Email");
        AssertUniqueIndex(db, typeof(Role), "Code");
        AssertUniqueIndex(db, typeof(Permission), "Code");
        AssertUniqueIndex(db, typeof(RolePermission), "RoleId", "PermissionId", filter: "[IsDeleted] = 0");
        AssertUniqueIndex(db, typeof(UserRole), "UserId", "RoleId", filter: "[IsDeleted] = 0");
    }

    [Fact]
    public void Identity_relationships_restrict_deletes_to_preserve_history()
    {
        using var db = CreateContext();

        Assert.All(db.Model.GetEntityTypes()
            .Where(entity => new[] { typeof(UserRole), typeof(RolePermission) }.Contains(entity.ClrType))
            .SelectMany(entity => entity.GetForeignKeys()),
            foreignKey => Assert.Equal(DeleteBehavior.Restrict, foreignKey.DeleteBehavior));
    }

    private static void AssertUniqueIndex(AppDbContext db, Type entityType, string property, string? filter = null) =>
        AssertUniqueIndex(db, entityType, new[] { property }, filter);

    private static void AssertUniqueIndex(AppDbContext db, Type entityType, string first, string second, string? filter = null) =>
        AssertUniqueIndex(db, entityType, new[] { first, second }, filter);

    private static void AssertUniqueIndex(AppDbContext db, Type entityType, string[] properties, string? filter = null)
    {
        var index = Assert.Single(db.Model.FindEntityType(entityType)!.GetIndexes(), candidate =>
            candidate.Properties.Select(property => property.Name).SequenceEqual(properties));

        Assert.True(index.IsUnique);
        if (filter is not null)
        {
            Assert.Equal(filter, index.GetFilter());
        }
    }
}
