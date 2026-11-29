using Xunit;

namespace LalibelaWonders.ArchitectureTests;

/// <summary>docs/standards/module-development-standard.md rule 3: writes in *CommandHandlers under
/// Commands, reads in *QueryHandlers under Queries, and no class both.</summary>
public sealed class CqrsConventionTests
{
    private static IEnumerable<Type> ModuleTypes() => Assemblies.Named("LalibelaWonders.Modules.").SelectMany(a => a.GetTypes()).Where(t => t.IsClass);

    [Fact]
    public void Command_handlers_live_in_Commands_and_query_handlers_in_Queries()
    {
        foreach (var type in ModuleTypes())
        {
            if (type.Name.EndsWith("CommandHandlers", StringComparison.Ordinal))
                Assert.True(type.Namespace?.EndsWith(".Commands", StringComparison.Ordinal), $"{type.FullName} must be in a Commands namespace.");
            if (type.Name.EndsWith("QueryHandlers", StringComparison.Ordinal))
                Assert.True(type.Namespace?.EndsWith(".Queries", StringComparison.Ordinal), $"{type.FullName} must be in a Queries namespace.");
        }
    }

    [Fact]
    public void Commands_and_Queries_hold_only_their_handlers()
    {
        foreach (var type in ModuleTypes().Where(t => !t.IsNested && !t.Name.StartsWith('<')))
        {
            if (type.Namespace?.EndsWith(".Commands", StringComparison.Ordinal) == true)
                Assert.True(type.Name.EndsWith("CommandHandlers", StringComparison.Ordinal), $"{type.FullName}: only *CommandHandlers belong in Commands; shared services go in Infrastructure.");
            if (type.Namespace?.EndsWith(".Queries", StringComparison.Ordinal) == true)
                Assert.True(type.Name.EndsWith("QueryHandlers", StringComparison.Ordinal), $"{type.FullName}: only *QueryHandlers belong in Queries; shared services go in Infrastructure.");
        }
    }

    [Fact]
    public void Every_module_has_its_docs_folder()
    {
        var docs = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../../docs/modules"));
        foreach (var assembly in Assemblies.Named("LalibelaWonders.Modules."))
        {
            var code = assembly.GetName().Name!["LalibelaWonders.Modules.".Length..].ToLowerInvariant();
            foreach (var file in new[] { "README.md", "domain-model.md", "data-model.md", "api-reference.md", "permissions.md", "workflows.md", "changelog.md" })
                Assert.True(File.Exists(Path.Combine(docs, code, file)), $"docs/modules/{code}/{file} is missing: modules are documented before they are built.");
        }
    }
}
