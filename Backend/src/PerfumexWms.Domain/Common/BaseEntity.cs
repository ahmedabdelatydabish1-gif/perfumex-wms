namespace PerfumexWms.Domain.Common;

/// <summary>
/// Base for every persisted entity: identity, audit trail, soft delete and optimistic concurrency.
/// Deletion is always a soft delete so stock history is never lost.
/// </summary>
public abstract class BaseEntity
{
    public Guid Id { get; protected set; } = Guid.NewGuid();

    public DateTime CreatedAt { get; set; }

    public string? CreatedBy { get; set; }

    public DateTime? UpdatedAt { get; set; }

    public string? UpdatedBy { get; set; }

    public bool IsDeleted { get; private set; }

    /// <summary>Concurrency token (SQL Server rowversion), managed by EF Core.</summary>
    public byte[] RowVersion { get; private set; } = null!;

    public void MarkDeleted() => IsDeleted = true;

    public void Restore() => IsDeleted = false;
}
