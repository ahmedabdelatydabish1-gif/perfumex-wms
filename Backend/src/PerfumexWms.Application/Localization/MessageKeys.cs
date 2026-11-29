namespace PerfumexWms.Application.Localization;

/// <summary>Keys of every user-facing message. Texts live in <see cref="Messages"/>.</summary>
public static class MessageKeys
{
    public const string ValidationFailed = "error.validation_failed";
    public const string NotFound = "error.not_found";
    public const string ScopeForbidden = "error.scope_forbidden";
    public const string PermissionDenied = "error.permission_denied";
    public const string ConcurrencyConflict = "error.concurrency_conflict";
    public const string Unexpected = "error.unexpected";

    public const string Required = "validation.required";
    public const string MaxLength = "validation.max_length";
    public const string PageNumber = "validation.page_number";
    public const string PageSize = "validation.page_size";
    public const string InvalidValue = "validation.invalid_value";
    public const string FilterFormat = "validation.filter_format";
    public const string SortFormat = "validation.sort_format";
    public const string UnknownField = "validation.unknown_field";
    public const string IdempotencyKeyRequired = "idempotency.key_required";
    public const string IdempotencyKeyInvalid = "idempotency.key_invalid";
    public const string IdempotencyKeyReused = "idempotency.key_reused";
    public const string IdempotencyInProgress = "idempotency.in_progress";
    public const string LookupNotFound = "lookup.not_found";
    public const string LookupNoParent = "lookup.no_parent";
    public const string IdsLimit = "validation.ids_limit";

    public const string CodeExists = "validation.code_exists";
    public const string NameExists = "validation.name_exists";
    public const string SkuExists = "validation.sku_exists";
    public const string LocationNeedsWarehouse = "validation.location_needs_warehouse";
    public const string ExpiryBeforeManufacturing = "validation.expiry_before_manufacturing";
    public const string QuantityExceedsAvailable = "validation.quantity_exceeds_available";
    public const string BarcodeLinkedElsewhere = "validation.barcode_linked_elsewhere";
    public const string LocationProductTypeNotAllowed = "validation.location_product_type_not_allowed";
    public const string ParentMismatch = "validation.parent_mismatch";
    public const string CompanyRequired = "validation.company_required";
    public const string BranchNotInScope = "validation.branch_not_in_scope";

    public const string DraftTooLarge = "draft.too_large";
    public const string DraftNotFound = "draft.not_found";
    public const string TemplateNotFound = "template.not_found";
    public const string TemplateOwnerOnly = "template.owner_only";

    public const string PasswordPolicy = "validation.password_policy";
    public const string PasswordReused = "validation.password_reused";
    public const string PasswordChangeNotRequired = "auth.password_change_not_required";

    public const string AiUnavailable = "ai.unavailable";
    public const string AiTimeout = "ai.timeout";
    public const string AiInvalidContract = "ai.invalid_contract";
    public const string AiStaleCard = "ai.stale_card";
    public const string AiHumanOnly = "ai.human_only";
    public const string CreditHold = "sales.credit_hold";
    public const string BatchRequired = "stock.batch_required";
    public const string RecallOpen = "recall.open";
    public const string CountClosed = "count.closed";
    public const string BatchRecalled = "batch.recalled";
    public const string NothingUnderInspection = "batch.nothing_under_inspection";
    public const string CountIncomplete = "count.incomplete";
    public const string AdjustmentState = "adjustment.state";
    public const string SelfApproval = "adjustment.self_approval";
    public const string RecallState = "recall.state";
    public const string BatchWrongItem = "stock.batch_wrong_item";
    public const string NotOnCreditHold = "sales.not_on_credit_hold";
    public const string AiNeedsConfirmation = "ai.needs_confirmation";
    public const string AiExtractionExpired = "ai.extraction_expired";
    public const string AiDraftReferenceMissing = "ai.draft_reference_missing";
}
