using System.Text.RegularExpressions;

namespace PerfumexWms.Api.Ai;

/// <summary>Accepts one read-only SELECT (or WITH ... SELECT) and rejects anything that could change data or the server.</summary>
internal static class ReadOnlySqlGuard
{
    private static readonly Regex StartsReadOnly = new(@"^\s*(with|select)\b", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex Forbidden = new(
        @"\b(insert|update|delete|merge|drop|alter|create|truncate|exec|execute|grant|revoke|deny|backup|restore|shutdown|dbcc|bulk|openrowset|openquery|opendatasource|waitfor|into|use|set|declare|kill|xp_\w*|sp_\w*)\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public static string Validate(string sql)
    {
        var statement = sql.Trim().TrimEnd(';').Trim();
        if (statement.Length == 0)
            throw new AiAssistantException("The assistant returned an empty query.");
        if (statement.Contains(';'))
            throw new AiAssistantException("Only one statement is allowed.");
        if (statement.Contains("--") || statement.Contains("/*"))
            throw new AiAssistantException("Comments are not allowed in generated queries.");
        if (!StartsReadOnly.IsMatch(statement))
            throw new AiAssistantException("Only SELECT queries can run here.");
        if (Forbidden.IsMatch(statement))
            throw new AiAssistantException("The query uses a keyword that is not allowed for read-only access.");
        return statement;
    }
}
