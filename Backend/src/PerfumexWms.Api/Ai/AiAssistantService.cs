using System.Data;
using System.Data.Common;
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
    private const int SummaryRowLimit = 30;
    private const int CommandTimeoutSeconds = 15;
    private static readonly Lazy<string> SchemaReference = new(LoadSchema);
    private readonly GroqOptions _options = options.Value;

    public async Task<AiQueryResult> AskAsync(string question, CancellationToken cancellationToken)
    {
        var sql = ReadOnlySqlGuard.Validate(await GenerateSqlAsync(question, cancellationToken));
        var (columns, rows, truncated) = await ExecuteReadOnlyAsync(sql, cancellationToken);
        var answer = await SummarizeAsync(question, columns, rows, truncated, cancellationToken);
        return new AiQueryResult(answer, sql, columns, rows, truncated);
    }

    private async Task<string> GenerateSqlAsync(string question, CancellationToken cancellationToken)
    {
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
            {{SchemaReference.Value}}
            """;

        var content = await groq.CompleteAsync(system, question, 1500, cancellationToken);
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

        var match = Regex.Match(clean, @"```(?:sql)?\s*(?<query>SELECT\b[\s\S]*?)```", RegexOptions.IgnoreCase);
        if (match.Success)
            return match.Groups["query"].Value.Trim();

        var directSelect = Regex.Match(clean, @"(?<query>\bSELECT\b[\s\S]+)", RegexOptions.IgnoreCase);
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

        var answer = await groq.CompleteAsync(system, $"Question: {question}\nResult (JSON): {payload}", 1000, cancellationToken);
        var cleanAnswer = Regex.Replace(answer, @"<think>[\s\S]*?</think>", string.Empty).Trim();
        return cleanAnswer;
    }

    private static string LoadSchema()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "database-schema.md");
        if (!File.Exists(path))
            throw new AiAssistantException("The database schema reference is missing from the build output.", 500);

        return File.ReadAllText(path);
    }
}
