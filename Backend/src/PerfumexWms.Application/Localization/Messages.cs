namespace PerfumexWms.Application.Localization;

/// <summary>
/// Arabic and English texts for API messages, with a hint per key that tells the user how to fix the problem.
/// A hint is stored under "hint." + key.
/// </summary>
public static class Messages
{
    private static readonly IReadOnlyDictionary<string, (string En, string Ar)> Catalog =
        new Dictionary<string, (string En, string Ar)>
        {
            [MessageKeys.ValidationFailed] = (
                "Some fields are invalid. Please correct them and try again.",
                "بعض الحقول غير صحيحة. يرجى تصحيحها ثم المحاولة مرة أخرى."),
            [MessageKeys.NotFound] = (
                "The requested record was not found.",
                "لم يتم العثور على السجل المطلوب."),
            [MessageKeys.ConcurrencyConflict] = (
                "This record was changed by another user.",
                "قام مستخدم آخر بتعديل هذا السجل."),
            [MessageKeys.Unexpected] = (
                "An unexpected error occurred. Please try again later.",
                "حدث خطأ غير متوقع. يرجى المحاولة لاحقًا."),
            [MessageKeys.Required] = (
                "This field is required.",
                "هذا الحقل مطلوب."),
            [MessageKeys.MaxLength] = (
                "This value is too long.",
                "هذه القيمة طويلة جدًا."),
            [MessageKeys.PageNumber] = (
                "Page number must be 1 or greater.",
                "رقم الصفحة يجب أن يكون 1 أو أكثر."),
            [MessageKeys.PageSize] = (
                "Page size must be between 1 and 100.",
                "حجم الصفحة يجب أن يكون بين 1 و 100."),
            [MessageKeys.InvalidValue] = (
                "This value is not valid.",
                "هذه القيمة غير صالحة."),
            ["hint." + MessageKeys.InvalidValue] = (
                "Send a value of the expected type and format.",
                "أرسل قيمة من النوع والصيغة المطلوبين."),
            [MessageKeys.FilterFormat] = (
                "Filter must look like field:value, separated by semicolons.",
                "يجب أن تكون صيغة الفلتر هكذا: الحقل:القيمة، مفصولة بفاصلة منقوطة."),
            ["hint." + MessageKeys.FilterFormat] = (
                "Example: code:P-001;brand:Guerlain",
                "مثال: code:P-001;brand:Guerlain"),
            [MessageKeys.SortFormat] = (
                "Sort must be a field name, with a leading minus for descending order.",
                "يجب أن يكون الترتيب اسم حقل، مع علامة - قبله للترتيب التنازلي."),
            ["hint." + MessageKeys.SortFormat] = (
                "Example: sort=-createdAt,name",
                "مثال: sort=-createdAt,name"),
            [MessageKeys.UnknownField] = (
                "This field cannot be used for filtering or sorting.",
                "لا يمكن استخدام هذا الحقل في الفلترة أو الترتيب."),
            ["hint." + MessageKeys.UnknownField] = (
                "Use one of the fields listed in the API documentation.",
                "استخدم أحد الحقول المذكورة في توثيق الواجهة."),
            [MessageKeys.IdempotencyKeyRequired] = (
                "This request needs an Idempotency-Key header.",
                "هذا الطلب يحتاج إلى ترويسة Idempotency-Key."),
            ["hint." + MessageKeys.IdempotencyKeyRequired] = (
                "Send a unique value, such as a GUID, with each new request.",
                "أرسل قيمة فريدة، مثل GUID، مع كل طلب جديد."),
            [MessageKeys.IdempotencyKeyInvalid] = (
                "The Idempotency-Key header is not valid.",
                "ترويسة Idempotency-Key غير صالحة."),
            ["hint." + MessageKeys.IdempotencyKeyInvalid] = (
                "Use up to 100 letters, digits, hyphens or underscores.",
                "استخدم حتى 100 حرف أو رقم أو شرطة أو شرطة سفلية."),
            [MessageKeys.IdempotencyKeyReused] = (
                "This Idempotency-Key was already used for a different request.",
                "تم استخدام Idempotency-Key مع طلب مختلف."),
            ["hint." + MessageKeys.IdempotencyKeyReused] = (
                "Send a new key for a new request.",
                "أرسل مفتاحًا جديدًا لطلب جديد."),
            [MessageKeys.IdempotencyInProgress] = (
                "A request with this Idempotency-Key is still being processed.",
                "الطلب المرتبط بهذا المفتاح ما زال قيد المعالجة."),
            ["hint." + MessageKeys.IdempotencyInProgress] = (
                "Wait a moment and try again.",
                "انتظر قليلاً ثم حاول مرة أخرى."),
            ["hint." + MessageKeys.ValidationFailed] = (
                "Fix the fields listed in errors and send the request again.",
                "أصلح الحقول المذكورة في errors ثم أعد إرسال الطلب."),
            ["hint." + MessageKeys.NotFound] = (
                "Check the identifier and try again. The record may have been deleted.",
                "تحقق من المعرف ثم حاول مرة أخرى، فربما تم حذف السجل."),
            ["hint." + MessageKeys.ConcurrencyConflict] = (
                "Reload the record to see the latest values, then apply your change again.",
                "أعد تحميل السجل لرؤية أحدث القيم، ثم أعد تطبيق تعديلك."),
            ["hint." + MessageKeys.Unexpected] = (
                "If it keeps happening, contact support and send them the trace ID.",
                "إذا تكرر الخطأ فتواصل مع الدعم وأرسل لهم معرّف التتبع."),
            ["hint." + MessageKeys.Required] = (
                "Enter a value in this field.",
                "أدخل قيمة في هذا الحقل."),
            ["hint." + MessageKeys.MaxLength] = (
                "Shorten the text and try again.",
                "قلّص النص ثم حاول مرة أخرى."),
            ["hint." + MessageKeys.PageNumber] = (
                "Send page=1 or a larger whole number.",
                "أرسل page=1 أو رقمًا صحيحًا أكبر."),
            ["hint." + MessageKeys.PageSize] = (
                "Send pageSize between 1 and 100.",
                "أرسل pageSize بين 1 و 100."),
        };

    /// <summary>Returns the text for a key in the requested culture, or the key itself when it is unknown.</summary>
    public static string Get(string key, string? culture) => Lookup(key, culture) ?? key;

    /// <summary>Returns the fix hint for a key, or null when the key has none.</summary>
    public static string? GetHint(string key, string? culture) => Lookup("hint." + key, culture);

    public static bool IsArabic(string? culture) =>
        culture is not null && culture.StartsWith("ar", StringComparison.OrdinalIgnoreCase);

    private static string? Lookup(string key, string? culture)
    {
        if (!Catalog.TryGetValue(key, out var entry)) return null;
        return IsArabic(culture) ? entry.Ar : entry.En;
    }
}
