using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Companies as a searchable select: GET /api/v1/lookups/companies. Scoped to the caller's companies by the database context.</summary>
public sealed class CompanyLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Company>(context, currentUser, permissions)
{
    public override string Name => "companies";

    protected override string RequiredPermission => "Company.View";

    protected override Expression<Func<Company, bool>> IsActive => company => company.IsActive;

    protected override LookupItem ToItem(Company company) => new(
        company.Id,
        company.Code,
        company.Name,
        null,
        company.Name,
        company.LegalName,
        company.IsActive,
        new Dictionary<string, object?> { ["countryCode"] = company.CountryCode, ["baseCurrencyCode"] = company.BaseCurrencyCode });
}

/// <summary>Branches as a searchable select. Depends on the company (parentId).</summary>
public sealed class BranchLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Branch>(context, currentUser, permissions)
{
    public override string Name => "branches";

    public override string? ParentLookupName => "companies";

    protected override string RequiredPermission => "Branch.View";

    protected override Expression<Func<Branch, bool>> IsActive => branch => branch.IsActive;

    protected override Expression<Func<Branch, bool>>? ParentFilter(Guid parentId) => branch => branch.CompanyId == parentId;

    protected override LookupItem ToItem(Branch branch) => new(
        branch.Id,
        branch.Code,
        branch.Name,
        null,
        branch.Name,
        branch.Address,
        branch.IsActive,
        new Dictionary<string, object?> { ["companyId"] = branch.CompanyId });
}

/// <summary>Users as a searchable select (for example a branch manager). Only users the caller can see are returned.</summary>
public sealed class UserLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<User>(context, currentUser, permissions)
{
    public override string Name => "users";

    protected override string RequiredPermission => "User.View";

    protected override Expression<Func<User, bool>> IsActive => user => user.IsActive;

    protected override LookupItem ToItem(User user) => new(
        user.Id,
        user.UserName,
        user.DisplayName,
        null,
        user.DisplayName,
        user.Email,
        user.IsActive,
        new Dictionary<string, object?> { ["email"] = user.Email });
}

/// <summary>Countries as a searchable select. Reference data: visible to anyone who may read companies.</summary>
public sealed class CountryLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Country>(context, currentUser, permissions)
{
    public override string Name => "countries";

    protected override string RequiredPermission => "Company.View";

    protected override Expression<Func<Country, bool>> IsActive => country => country.IsActive;

    protected override LookupItem ToItem(Country country) => new(
        country.Id,
        country.Code,
        PerfumexWms.Application.Lookups.LookupDisplay.Pick(country.NameAr, country.Name, country.Code),
        country.NameAr,
        country.Name,
        country.Code,
        country.IsActive,
        new Dictionary<string, object?>());
}

/// <summary>Currencies as a searchable select. Reference data: visible to anyone who may read companies.</summary>
public sealed class CurrencyLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Currency>(context, currentUser, permissions)
{
    public override string Name => "currencies";

    protected override string RequiredPermission => "Company.View";

    protected override Expression<Func<Currency, bool>> IsActive => currency => currency.IsActive;

    protected override LookupItem ToItem(Currency currency) => new(
        currency.Id,
        currency.Code,
        PerfumexWms.Application.Lookups.LookupDisplay.Pick(currency.NameAr, currency.Name, currency.Code),
        currency.NameAr,
        currency.Name,
        currency.Symbol,
        currency.IsActive,
        new Dictionary<string, object?> { ["decimalPlaces"] = currency.DecimalPlaces });
}
