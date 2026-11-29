using System.Reflection;

namespace LalibelaWonders.ArchitectureTests;

/// <summary>Every LalibelaWonders assembly the hosts ship, found by name in the test output, so a
/// new module or adapter is checked without anyone remembering to list it here.</summary>
internal static class Assemblies
{
    public static IReadOnlyList<Assembly> All { get; } = Directory
        .GetFiles(AppContext.BaseDirectory, "LalibelaWonders.*.dll")
        .Select(path => Path.GetFileNameWithoutExtension(path))
        .Where(name => !name.EndsWith("Tests", StringComparison.Ordinal))
        .Select(name => Assembly.Load(new AssemblyName(name)))
        .ToList();

    public static IEnumerable<Assembly> Named(string prefix) => All.Where(a => a.GetName().Name!.StartsWith(prefix, StringComparison.Ordinal));

    public static IEnumerable<string> References(Assembly assembly) => assembly.GetReferencedAssemblies().Select(a => a.Name!);
}
