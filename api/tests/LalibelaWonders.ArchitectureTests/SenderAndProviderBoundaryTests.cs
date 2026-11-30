using Xunit;

namespace LalibelaWonders.ArchitectureTests;

/// <summary>Notification senders and payment providers are adapters (ADR 0007, 0010): they reference
/// only Shared, and modules never reference them, so swapping one never touches business code.</summary>
public sealed class SenderAndProviderBoundaryTests
{
    private static readonly string[] AdapterPrefixes = ["LalibelaWonders.Senders.", "LalibelaWonders.Providers.", "LalibelaWonders.Storage."];

    private static bool IsAdapter(string name) => AdapterPrefixes.Any(p => name.StartsWith(p, StringComparison.Ordinal));

    [Fact]
    public void Adapters_reference_only_Shared()
    {
        foreach (var assembly in Assemblies.All.Where(a => IsAdapter(a.GetName().Name!)))
        {
            var internal_ = Assemblies.References(assembly)
                .Where(n => n.StartsWith("LalibelaWonders.", StringComparison.Ordinal) && n != "LalibelaWonders.Shared").ToList();
            Assert.True(internal_.Count == 0, $"{assembly.GetName().Name} references {string.Join(", ", internal_)}.");
        }
    }

    [Fact]
    public void Modules_never_reference_an_adapter()
    {
        foreach (var assembly in Assemblies.Named("LalibelaWonders.Modules."))
        {
            var adapters = Assemblies.References(assembly).Where(IsAdapter).ToList();
            Assert.True(adapters.Count == 0, $"{assembly.GetName().Name} references {string.Join(", ", adapters)}.");
        }
    }
}
