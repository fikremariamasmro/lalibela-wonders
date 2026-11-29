namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>The commit this build came from: written to git-sha.txt by the Docker build, "dev" otherwise.</summary>
public static class AppVersion
{
    public static readonly string Current = Read();

    private static string Read()
    {
        var file = Path.Combine(AppContext.BaseDirectory, "git-sha.txt");
        return File.Exists(file) ? File.ReadAllText(file).Trim() : "dev";
    }
}
