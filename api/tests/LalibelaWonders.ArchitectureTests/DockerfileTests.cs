using System.Xml.Linq;
using Xunit;

namespace LalibelaWonders.ArchitectureTests;

/// <summary>The Docker images restore from project files copied one by one (so the restore layer is
/// cached). A project a host depends on but its Dockerfile doesn't copy breaks the image build, so
/// every project in a host's dependency graph must be listed.</summary>
public sealed class DockerfileTests
{
    private static readonly string Root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../.."));

    [Theory]
    [InlineData("Dockerfile.api", "LalibelaWonders.ApiHost")]
    [InlineData("Dockerfile.worker", "LalibelaWonders.Worker")]
    public void Every_project_a_host_needs_is_copied_before_restore(string dockerfile, string host)
    {
        var text = File.ReadAllText(Path.Combine(Root, dockerfile));
        foreach (var project in Dependencies(host))
            Assert.True(text.Contains($"COPY api/src/{project}/{project}.csproj", StringComparison.Ordinal),
                $"{dockerfile} doesn't copy api/src/{project}/{project}.csproj before restoring; add it to the restore layer.");
    }

    private static IEnumerable<string> Dependencies(string project)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var queue = new Queue<string>([project]);
        while (queue.Count > 0)
        {
            var name = queue.Dequeue();
            if (!seen.Add(name)) continue;
            var csproj = XDocument.Load(Path.Combine(Root, "api", "src", name, $"{name}.csproj"));
            foreach (var reference in csproj.Descendants("ProjectReference"))
                queue.Enqueue(Path.GetFileNameWithoutExtension(reference.Attribute("Include")!.Value.Replace('\\', '/')));
        }
        return seen;
    }
}
