using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class SupplierContact : BaseEntity
{
    private SupplierContact() { }

    public SupplierContact(
        Guid supplierId,
        string name,
        string? jobTitle = null,
        string? email = null,
        string? phone = null,
        bool isPrimary = false,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Contact name is required.", nameof(name));
        SupplierId = supplierId;
        Name = name.Trim();
        JobTitle = string.IsNullOrWhiteSpace(jobTitle) ? null : jobTitle.Trim();
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        IsPrimary = isPrimary;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
    }

    public Guid SupplierId { get; private set; }
    public Supplier? Supplier { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? JobTitle { get; private set; }
    public string? Email { get; private set; }
    public string? Phone { get; private set; }
    public bool IsPrimary { get; private set; }
    public string? Notes { get; private set; }

    public void SetPrimary(bool primary) => IsPrimary = primary;
}
