using System.Data;
using System.Data.Common;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Ai;

public sealed record AiQueryResult(string Answer, string Sql, IReadOnlyList<string> Columns, IReadOnlyList<IReadOnlyList<object?>> Rows, bool Truncated);

/// <summary>Turns a question into one read-only query with Groq, runs it against the warehouse database and summarises the rows.</summary>
public sealed class AiAssistantService(AppDbContext db, GroqClient groq, IOptions<GroqOptions> options)
{
    private const int SummaryRowLimit = 15;
    private const int CommandTimeoutSeconds = 15;
    private static readonly Lazy<Dictionary<string, string>> SchemaTables = new(LoadSchemaTables);
    private readonly GroqOptions _options = options.Value;

    private static readonly string[] AlwaysIncludeTables =
    [
        "Items", "StockBalances", "Locations", "Warehouses", "Brands", "Batches",
        "ASNs", "ASNLines", "GRNs", "GRNLines", "SalesOrders", "SalesOrderLines",
        "Customers", "Suppliers", "Uoms", "StockStatuses"
    ];

    private static readonly (string[] Keywords, string[] Tables)[] KeywordMappings =
    [
        (["qc", "inspection", "فحص", "جودة", "معاينة"], ["QCInspections", "QCInspectionLines", "NonConformanceReports", "QCChecklists"]),
        (["ncr", "مطابقة", "عدم مطابقة"], ["NonConformanceReports", "CorrectiveActions"]),
        (["return", "مرتجع", "إرجاع"], ["CustomerReturns", "CustomerReturnLine", "SupplierReturns", "SupplierReturnLines"]),
        (["pick", "التقاط", "wave", "موجة"], ["PickingTasks", "PickingLines", "Waves", "WaveOrders", "Allocations"]),
        (["pack", "شحن", "تعبئة", "طرد", "ship", "dispatch"], ["Packages", "PackingOrders", "Shipments", "Dispatches"]),
        (["putaway", "تسكين", "تخزين", "zone", "منطقة"], ["PutawayTasks", "Zones", "Aisles", "Bins"]),
        (["user", "مستخدم", "دور", "صلاحية", "role", "audit", "تدقيق"], ["Users", "Roles", "AuditTrail"]),
        (["company", "شركة", "فرع", "branch"], ["Companies", "Branches"]),
        (["category", "تصنيف", "قسم"], ["ItemCategories"]),
        (["variant", "نوع", "سعة", "حجم"], ["ProductVariants"]),
        (["movement", "حركة", "تحويل", "transfer"], ["StockMovements", "InternalTransfers"]),
        (["authenticity", "تقليد", "أصالة", "مكافحة"], ["AuthenticityReviews"]),
        (["serial", "سيريال", "تسلسلي"], ["Serials"])
    ];

    public async Task<AiQueryResult> AskAsync(string question, CancellationToken cancellationToken)
    {
        var sql = ReadOnlySqlGuard.Validate(await GenerateSqlAsync(question, cancellationToken));
        var (columns, rows, truncated) = await ExecuteReadOnlyAsync(sql, cancellationToken);
        var answer = await SummarizeAsync(question, columns, rows, truncated, cancellationToken);
        return new AiQueryResult(answer, sql, columns, rows, truncated);
    }

    private async Task<string> GenerateSqlAsync(string question, CancellationToken cancellationToken)
    {
        var schema = GetRelevantSchema(question);
        var system = $$"""
            You write one read-only T-SQL SELECT query for the PERFUMEX warehouse database (SQL Server) and nothing else.
            Today is {{DateTime.UtcNow:yyyy-MM-dd}} (UTC).
            Rules:
            - Use only the tables and columns in the schema below, spelled exactly as written.
            - One statement: a SELECT or WITH ... SELECT. No semicolons, comments, INSERT, UPDATE, DELETE, MERGE, DDL, EXEC or SET.
            - Skip soft-deleted rows: add IsDeleted = 0 for every table you read.
            - Return at most {{_options.MaxRows}} rows (use TOP when the question asks for a list).
            - Reply with JSON only, exactly: {"sql":"<the query>"}

            Schema:
            {{schema}}
            """;

        var content = await groq.CompleteAsync(system, question, 600, cancellationToken);
        return ExtractSql(content);
    }

    private static string ExtractSql(string content)
    {
        var clean = Regex.Replace(content, @"<think>[\s\S]*?</think>", string.Empty).Trim();
        var start = clean.IndexOf('{');
        var end = clean.LastIndexOf('}');
        if (start >= 0 && end > start)
        {
            try
            {
                using var document = JsonDocument.Parse(clean[start..(end + 1)]);
                if (document.RootElement.TryGetProperty("sql", out var sql) && sql.ValueKind == JsonValueKind.String)
                    return sql.GetString() ?? string.Empty;
            }
            catch (JsonException)
            {
                // Handled below.
            }
        }

        var match = Regex.Match(clean, @"```(?:sql)?\s*(?<query>SELECT[\s\S]*?)```", RegexOptions.IgnoreCase);
        if (match.Success)
            return match.Groups["query"].Value.Trim();

        var directSelect = Regex.Match(clean, @"(?<query>SELECT[\s\S]+)", RegexOptions.IgnoreCase);
        if (directSelect.Success)
            return directSelect.Groups["query"].Value.Trim().TrimEnd(';');

        throw new AiAssistantException("The assistant did not return a usable query. Try rephrasing the question.");
    }

    private async Task<(List<string> Columns, List<IReadOnlyList<object?>> Rows, bool Truncated)> ExecuteReadOnlyAsync(string sql, CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        var wasClosed = connection.State != ConnectionState.Open;
        if (wasClosed)
            await connection.OpenAsync(cancellationToken);

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = sql;
            command.CommandTimeout = CommandTimeoutSeconds;
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);

            var columns = Enumerable.Range(0, reader.FieldCount).Select(reader.GetName).ToList();
            var rows = new List<IReadOnlyList<object?>>();
            var truncated = false;
            while (await reader.ReadAsync(cancellationToken))
            {
                if (rows.Count >= _options.MaxRows)
                {
                    truncated = true;
                    break;
                }

                var values = new object?[reader.FieldCount];
                for (var i = 0; i < values.Length; i++)
                    values[i] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                rows.Add(values);
            }

            return (columns, rows, truncated);
        }
        catch (DbException ex)
        {
            throw new AiAssistantException($"The query could not run: {ex.Message}");
        }
        finally
        {
            if (wasClosed)
                await connection.CloseAsync();
        }
    }

    private async Task<string> SummarizeAsync(string question, IReadOnlyList<string> columns, IReadOnlyList<IReadOnlyList<object?>> rows, bool truncated, CancellationToken cancellationToken)
    {
        const string system = """
            You answer questions about a perfume warehouse using the query result you are given.
            Answer in the same language as the question (Arabic or English). Be brief: one or two sentences, or a short list.
            Quote exact figures from the rows. If there are no rows, say that no matching data was found. Never invent values.
            """;

        var payload = JsonSerializer.Serialize(new
        {
            columns,
            totalRowsFetched = rows.Count,
            truncated,
            rows = rows.Take(SummaryRowLimit),
        });

        var answer = await groq.CompleteAsync(system, $"Question: {question}\nResult (JSON): {payload}", 500, cancellationToken);
        var cleanAnswer = Regex.Replace(answer, @"<think>[\s\S]*?</think>", string.Empty).Trim();
        return cleanAnswer;
    }

    private static string GetRelevantSchema(string question)
    {
        var allTables = SchemaTables.Value;
        var selected = new HashSet<string>(AlwaysIncludeTables, StringComparer.OrdinalIgnoreCase);

        foreach (var (keywords, tables) in KeywordMappings)
        {
            if (keywords.Any(k => question.Contains(k, StringComparison.OrdinalIgnoreCase)))
            {
                foreach (var table in tables)
                    selected.Add(table);
            }
        }

        foreach (var (tableName, _) in allTables)
        {
            if (question.Contains(tableName, StringComparison.OrdinalIgnoreCase))
                selected.Add(tableName);
        }

        var sb = new StringBuilder();
        foreach (var table in selected)
        {
            if (allTables.TryGetValue(table, out var line))
                sb.AppendLine(line);
        }

        return sb.ToString();
    }

    private static Dictionary<string, string> LoadSchemaTables()
    {
        var candidates = new[]
        {
            Path.Combine(AppContext.BaseDirectory, "database-schema.md"),
            Path.Combine(Directory.GetCurrentDirectory(), "database-schema.md"),
            Path.Combine(Directory.GetCurrentDirectory(), "docs", "database-schema.md"),
            Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "docs", "database-schema.md")),
            Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "docs", "database-schema.md"))
        };

        var path = candidates.FirstOrDefault(File.Exists);
        if (path is null)
            throw new AiAssistantException("The database schema reference is missing from the build output.", 500);

        var lines = File.ReadAllLines(path);
        var tables = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        foreach (var line in lines)
        {
            if (line.StartsWith("## ", StringComparison.Ordinal))
            {
                var colonIndex = line.IndexOf(':');
                if (colonIndex > 3)
                {
                    var tableName = line[3..colonIndex].Trim();
                    tables[tableName] = line;
                }
            }
        }

        return tables;
    }
}
