using System.Reflection;
using System.Text.RegularExpressions;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using Xunit;

namespace LalibelaWonders.ArchitectureTests;

/// <summary>ADR 0012 (revision 2026-11-29): every command audits or says why not, query handlers never
/// write, and every action code is a declared constant of the module that writes it.</summary>
public sealed partial class AuditConventionTests
{
    private static readonly string Src = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../src"));

    private static IEnumerable<string> ModuleFiles(string folder) => Directory
        .EnumerateFiles(Src, "*.cs", SearchOption.AllDirectories)
        .Where(f => f.Contains($"{Path.DirectorySeparatorChar}LalibelaWonders.Modules.", StringComparison.Ordinal)
                    && !f.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}", StringComparison.Ordinal)
                    && Path.GetFileName(Path.GetDirectoryName(f)) == folder);

    [Fact]
    public void The_source_folder_is_found() => Assert.NotEmpty(ModuleFiles("Commands"));

    [Fact]
    public void Query_handlers_never_save_or_audit()
    {
        var offenders = ModuleFiles("Queries").Where(f => WriteCall().IsMatch(File.ReadAllText(f))).Select(Path.GetFileName).ToList();
        Assert.True(offenders.Count == 0, $"A query handler writes: {string.Join(", ", offenders)}. Changes are commands.");
    }

    [Fact]
    public void Every_public_command_method_audits_or_says_why_not()
    {
        var offenders = new List<string>();
        foreach (var file in ModuleFiles("Commands"))
        {
            var members = Members(File.ReadAllLines(file));
            var audits = members.Where(m => m.Body.Contains(".Audit(", StringComparison.Ordinal)).Select(m => m.Name).ToHashSet();
            for (var grew = true; grew;)
            {
                grew = false;
                foreach (var m in members.Where(m => !audits.Contains(m.Name)))
                    if (audits.Any(a => Regex.IsMatch(m.Body, $@"\b{Regex.Escape(a)}\(")) && audits.Add(m.Name)) grew = true;
            }
            offenders.AddRange(members.Where(m => m.IsPublic && !m.NotAudited && !audits.Contains(m.Name))
                .Select(m => $"{Path.GetFileNameWithoutExtension(file)}.{m.Name}"));
        }
        Assert.True(offenders.Count == 0,
            $"These command methods write no audit row: {string.Join(", ", offenders)}. Audit the change, or mark the method [NotAudited(\"why\")].");
    }

    [Fact]
    public void NotAudited_always_gives_a_reason()
    {
        var bare = Assemblies.Named("LalibelaWonders.Modules.").SelectMany(a => a.GetTypes())
            .SelectMany(t => t.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .Where(m => m.GetCustomAttribute<NotAuditedAttribute>() is { } a && string.IsNullOrWhiteSpace(a.Reason))
            .Select(m => $"{m.DeclaringType!.Name}.{m.Name}").ToList();
        Assert.Empty(bare);
    }

    [Fact]
    public void Audit_calls_use_action_constants_not_literals()
    {
        var offenders = ModuleFiles("Commands").Concat(ModuleFiles("Infrastructure"))
            .Where(f => LiteralAction().IsMatch(File.ReadAllText(f))).Select(Path.GetFileName).ToList();
        Assert.True(offenders.Count == 0, $"Audit with a string literal action in {string.Join(", ", offenders)}: use the module's AuditActions constants.");
    }

    [Fact]
    public void Every_action_constant_is_declared_by_its_own_module()
    {
        foreach (var assembly in Assemblies.Named("LalibelaWonders.Modules."))
        {
            var types = assembly.GetTypes();
            var module = (IModule)Activator.CreateInstance(types.Single(t => t is { IsClass: true, IsAbstract: false } && typeof(IModule).IsAssignableFrom(t)))!;
            var constants = types.Where(t => t.IsAbstract && t.IsSealed && t.Name.EndsWith("AuditActions", StringComparison.Ordinal))
                .SelectMany(t => t.GetFields(BindingFlags.Public | BindingFlags.Static).Where(f => f.IsLiteral))
                .Select(f => (string)f.GetRawConstantValue()!).ToHashSet(StringComparer.Ordinal);
            var declared = types.Where(t => t is { IsClass: true, IsAbstract: false } && typeof(IAuditActionCatalog).IsAssignableFrom(t))
                .SelectMany(t => ((IAuditActionCatalog)Activator.CreateInstance(t, nonPublic: true)!).Actions)
                .Select(a => a.Code).ToHashSet(StringComparer.Ordinal);

            Assert.True(constants.SetEquals(declared),
                $"{module.Code}: undeclared [{string.Join(", ", constants.Except(declared))}], declared without a constant [{string.Join(", ", declared.Except(constants))}].");
            Assert.All(declared, code => Assert.StartsWith(module.Code + ".", code, StringComparison.Ordinal));
        }
    }

    private sealed record Member(string Name, bool IsPublic, bool NotAudited, string Body);

    /// <summary>The class's members by their 4-space-indented signature lines; each body runs to the next one.</summary>
    private static List<Member> Members(string[] lines)
    {
        var members = new List<Member>();
        string? name = null;
        var isPublic = false;
        var notAudited = false;
        var pendingNotAudited = false;
        var body = new System.Text.StringBuilder();
        foreach (var line in lines)
        {
            var signature = Signature().Match(line);
            if (signature.Success)
            {
                if (name is not null) members.Add(new Member(name, isPublic, notAudited, body.ToString()));
                name = signature.Groups["name"].Value;
                isPublic = signature.Groups["access"].Value == "public";
                notAudited = pendingNotAudited;
                pendingNotAudited = false;
                body.Clear();
            }
            else if (line.TrimStart().StartsWith("[NotAudited(", StringComparison.Ordinal))
            {
                pendingNotAudited = true;
                continue;
            }
            body.AppendLine(line);
        }
        if (name is not null) members.Add(new Member(name, isPublic, notAudited, body.ToString()));
        return members;
    }

    [GeneratedRegex(@"^    (?<access>public|private|internal|protected)\b[^=(]*?\b(?<name>\w+)\s*(<[^>]*>)?\(")]
    private static partial Regex Signature();

    [GeneratedRegex(@"\.(Audit|SaveChanges|SaveChangesAsync|ExecuteUpdateAsync|ExecuteDeleteAsync)\(")]
    private static partial Regex WriteCall();

    [GeneratedRegex(@"\.Audit\(\s*[^,]+,\s*""")]
    private static partial Regex LiteralAction();
}
