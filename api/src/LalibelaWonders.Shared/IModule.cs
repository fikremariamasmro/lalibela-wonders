using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Shared;

/// <summary>
/// One implementation per LalibelaWonders.Modules.* project. A host registers every module's
/// services first, then maps every module's endpoints. Modules reference only
/// LalibelaWonders.Shared, never each other (LalibelaWonders.ArchitectureTests enforces this).
/// </summary>
public interface IModule
{
    /// <summary>The module code: its route segment (<c>/api/v1/{Code}</c>), Postgres schema and docs folder.</summary>
    string Code { get; }

    void AddServices(IServiceCollection services, IConfiguration configuration);

    void MapEndpoints(IEndpointRouteBuilder app);
}
