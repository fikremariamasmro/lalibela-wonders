using LalibelaWonders.Shared;
using Xunit;

namespace LalibelaWonders.ArchitectureTests;

/// <summary>Module boundaries (ADR 0002): a module references only Shared, exposes exactly one
/// IModule whose code is its schema and route segment, and no module or adapter reaches into a host.</summary>
public sealed class ModuleBoundaryTests
{
    private const string ModulePrefix = "LalibelaWonders.Modules.";
    private static readonly string[] Hosts = ["LalibelaWonders.ApiHost", "LalibelaWonders.Worker"];

    [Fact]
    public void Each_module_exposes_exactly_one_IModule()
    {
        foreach (var assembly in Assemblies.Named(ModulePrefix))
        {
            var count = assembly.GetTypes().Count(t => t is { IsClass: true, IsAbstract: false } && typeof(IModule).IsAssignableFrom(t));
            Assert.True(count == 1, $"{assembly.GetName().Name} must expose exactly one IModule, found {count}.");
        }
    }

    [Fact]
    public void Modules_reference_no_other_module()
    {
        foreach (var assembly in Assemblies.Named(ModulePrefix))
        {
            var others = Assemblies.References(assembly).Where(n => n.StartsWith(ModulePrefix, StringComparison.Ordinal)).ToList();
            Assert.True(others.Count == 0, $"{assembly.GetName().Name} references {string.Join(", ", others)}; talk through Shared contracts instead.");
        }
    }

    [Fact]
    public void Nothing_but_tests_references_a_host()
    {
        foreach (var assembly in Assemblies.All.Where(a => !Hosts.Contains(a.GetName().Name)))
        {
            var hosts = Assemblies.References(assembly).Where(Hosts.Contains).ToList();
            Assert.True(hosts.Count == 0, $"{assembly.GetName().Name} references {string.Join(", ", hosts)}.");
        }
    }

    [Fact]
    public void Shared_stays_free_of_database_providers_and_adapters()
    {
        var shared = Assemblies.All.Single(a => a.GetName().Name == "LalibelaWonders.Shared");
        var forbidden = Assemblies.References(shared)
            .Where(n => n.StartsWith("Npgsql", StringComparison.Ordinal) || n.StartsWith("LalibelaWonders.", StringComparison.Ordinal))
            .ToList();
        Assert.True(forbidden.Count == 0, $"LalibelaWonders.Shared references {string.Join(", ", forbidden)}.");
    }

    [Fact]
    public void Module_codes_are_lowercase_and_unique()
    {
        var codes = Assemblies.Named(ModulePrefix)
            .SelectMany(a => a.GetTypes().Where(t => t is { IsClass: true, IsAbstract: false } && typeof(IModule).IsAssignableFrom(t)))
            .Select(t => ((IModule)Activator.CreateInstance(t)!).Code)
            .ToList();
        Assert.All(codes, code => Assert.Matches("^[a-z][a-z0-9-]*$", code));
        Assert.Equal(codes.Count, codes.Distinct().Count());
    }
}
