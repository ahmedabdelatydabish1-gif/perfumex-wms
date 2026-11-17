using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Quality;

public sealed class NonConformanceReport : BaseEntity
{
    private readonly List<CorrectiveAction> _correctiveActions = [];

    private NonConformanceReport() { }

    public NonConformanceReport(
        string ncrNumber,
        string title,
        string severity, // Minor, Major, Critical
        Guid? inspectionId,
        Guid? grnId,
        Guid? itemId,
        Guid? supplierId,
        string rootCauseAnalysis,
        string? notes = null)
    {
        NcrNumber = ncrNumber;
        Title = title;
        Severity = severity;
        InspectionId = inspectionId;
        GrnId = grnId;
        ItemId = itemId;
        SupplierId = supplierId;
        RootCauseAnalysis = rootCauseAnalysis;
        Notes = notes;
        Status = "Open"; // Open, UnderInvestigation, ActionPending, Closed, Void
        IssuedAt = DateTime.UtcNow;
    }

    public string NcrNumber { get; private set; } = null!;
    public string Title { get; private set; } = null!;
    public string Severity { get; private set; } = "Minor";
    public Guid? InspectionId { get; private set; }
    public Guid? GrnId { get; private set; }
    public Guid? ItemId { get; private set; }
    public Guid? SupplierId { get; private set; }
    public string RootCauseAnalysis { get; private set; } = null!;
    public string Status { get; private set; } = "Open";
    public DateTime IssuedAt { get; private set; }
    public DateTime? ClosedAt { get; private set; }
    public string? ClosureEvidence { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<CorrectiveAction> CorrectiveActions => _correctiveActions.AsReadOnly();

    public void AddAction(string actionDescription, string assignedTo, DateTime dueDate, string actionType = "Corrective")
    {
        _correctiveActions.Add(new CorrectiveAction(Id, actionDescription, assignedTo, dueDate, actionType));
    }

    public void Close(string closureEvidence)
    {
        Status = "Closed";
        ClosedAt = DateTime.UtcNow;
        ClosureEvidence = closureEvidence;
    }
}

public sealed class CorrectiveAction : BaseEntity
{
    private CorrectiveAction() { }

    public CorrectiveAction(
        Guid ncrId,
        string actionDescription,
        string assignedTo,
        DateTime dueDate,
        string actionType = "Corrective") // Corrective, Preventive
    {
        NcrId = ncrId;
        ActionDescription = actionDescription;
        AssignedTo = assignedTo;
        DueDate = dueDate;
        ActionType = actionType;
        Status = "Assigned"; // Assigned, InProgress, Completed, Verified
    }

    public Guid NcrId { get; private set; }
    public string ActionDescription { get; private set; } = null!;
    public string AssignedTo { get; private set; } = null!;
    public DateTime DueDate { get; private set; }
    public string ActionType { get; private set; } = "Corrective";
    public string Status { get; private set; } = "Assigned";
    public DateTime? CompletedAt { get; private set; }
    public string? VerificationNotes { get; private set; }

    public void MarkCompleted(string verificationNotes)
    {
        Status = "Completed";
        CompletedAt = DateTime.UtcNow;
        VerificationNotes = verificationNotes;
    }
}
