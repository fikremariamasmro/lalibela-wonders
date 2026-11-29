using System.Text;

namespace LalibelaWonders.Modules.Audit.Infrastructure;

/// <summary>RFC 4180 CSV for spreadsheets: UTF-8 with a byte-order mark, every field quoted, and
/// cells that a spreadsheet would run as a formula neutralised with a leading apostrophe.</summary>
internal static class Csv
{
    public static byte[] Write(IReadOnlyList<string> header, IEnumerable<IReadOnlyList<string?>> rows)
    {
        var text = new StringBuilder();
        Line(text, header);
        foreach (var row in rows) Line(text, row);
        var preamble = Encoding.UTF8.GetPreamble();
        var body = Encoding.UTF8.GetBytes(text.ToString());
        return [.. preamble, .. body];
    }

    /// <summary>One field: a leading =, +, -, @, tab or carriage return is prefixed with ' (CSV injection), quotes doubled.</summary>
    public static string Field(string? value)
    {
        var cell = value ?? "";
        if (cell.Length > 0 && cell[0] is '=' or '+' or '-' or '@' or '\t' or '\r') cell = "'" + cell;
        return "\"" + cell.Replace("\"", "\"\"", StringComparison.Ordinal) + "\"";
    }

    private static void Line(StringBuilder text, IEnumerable<string?> fields)
    {
        text.AppendJoin(',', fields.Select(Field));
        text.Append("\r\n");
    }
}
