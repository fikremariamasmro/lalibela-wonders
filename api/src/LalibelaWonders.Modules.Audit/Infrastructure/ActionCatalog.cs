using System.Text.RegularExpressions;
using LalibelaWonders.Shared.Audit;

namespace LalibelaWonders.Modules.Audit.Infrastructure;

/// <summary>Every module's declared audit actions. Built once; a malformed or duplicated code stops
/// the host at startup.</summary>
internal sealed partial class ActionCatalog
{
    private readonly Dictionary<string, AuditActionDefinition> byCode;

    public ActionCatalog(IEnumerable<IAuditActionCatalog> catalogs)
    {
        byCode = new Dictionary<string, AuditActionDefinition>(StringComparer.Ordinal);
        foreach (var action in catalogs.SelectMany(c => c.Actions))
        {
            if (!CodeFormat().IsMatch(action.Code))
                throw new InvalidOperationException($"Audit action '{action.Code}' must be <module>.<thing>.<what_happened> in lower snake case.");
            if (string.IsNullOrWhiteSpace(action.Description))
                throw new InvalidOperationException($"Audit action '{action.Code}' needs a description.");
            if (!byCode.TryAdd(action.Code, action))
                throw new InvalidOperationException($"Audit action '{action.Code}' is declared twice.");
        }
        All = [.. byCode.Values.OrderBy(a => a.Code, StringComparer.Ordinal)];
    }

    public IReadOnlyList<AuditActionDefinition> All { get; }

    /// <summary>The declaration for a code; an undeclared one reads as its code and an ordinary change.</summary>
    public AuditActionDefinition Describe(string code) =>
        byCode.TryGetValue(code, out var action) ? action : new AuditActionDefinition(code, code, AuditOutcome.Change);

    public IReadOnlyList<string> CodesWith(AuditOutcome outcome) => [.. All.Where(a => a.Outcome == outcome).Select(a => a.Code)];

    public IReadOnlyList<string> Codes => [.. byCode.Keys];

    public static string ModuleOf(string code) => code.Split('.')[0];

    public static string Word(AuditOutcome outcome) => outcome.ToString().ToLowerInvariant();

    [GeneratedRegex("^[a-z][a-z0-9_]*\\.[a-z0-9][a-z0-9_]*\\.[a-z0-9][a-z0-9_]*$")]
    private static partial Regex CodeFormat();
}
