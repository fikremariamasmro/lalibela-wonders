using LalibelaWonders.Shared.Configuration;
using Xunit;

namespace LalibelaWonders.UnitTests;

public sealed class AppEnvironmentTests
{
    [Theory]
    [InlineData("production", DeploymentKind.Production)]
    [InlineData(" Production ", DeploymentKind.Production)]
    [InlineData("test", DeploymentKind.Test)]
    [InlineData("development", DeploymentKind.Development)]
    [InlineData(null, DeploymentKind.Development)]
    [InlineData("", DeploymentKind.Development)]
    [InlineData("prod", DeploymentKind.Development)]
    public void Anything_but_an_exact_name_counts_as_development(string? value, DeploymentKind expected) =>
        Assert.Equal(expected, AppEnvironment.Parse(value));
}
