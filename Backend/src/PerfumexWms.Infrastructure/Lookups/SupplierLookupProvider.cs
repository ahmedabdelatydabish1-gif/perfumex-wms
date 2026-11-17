using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

public sealed class SupplierLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Supplier>(context, currentUser, permissions)
{
    public override string Name => "suppliers";
    protected override string RequiredPermission => "Supplier.View";

    protected override Expression<Func<Supplier, bool>> IsActive => s => s.Status == "Active";

    protected override Expression<Func<Supplier, bool>>? SearchPrefilter(string term) =>
        s => s.Code.Contains(term) || s.NameEn.Contains(term) || (s.NameAr != null && s.NameAr.Contains(term)) || (s.TaxNumber != null && s.TaxNumber.Contains(term));

    protected override LookupItem ToItem(Supplier s) =>
        new(
            s.Id,
            s.Code,
            LookupDisplay.Pick(s.NameAr, s.NameEn, s.Code),
            s.NameAr,
            s.NameEn,
            string.Join(" · ", new[] { s.Type, s.CountryCode, s.TaxNumber }.Where(x => !string.IsNullOrWhiteSpace(x))),
            s.Status == "Active",
            new Dictionary<string, object?>
            {
                { "type", s.Type },
                { "countryCode", s.CountryCode },
                { "currencyCode", s.CurrencyCode },
                { "taxNumber", s.TaxNumber },
                { "email", s.Email }
            });
}
