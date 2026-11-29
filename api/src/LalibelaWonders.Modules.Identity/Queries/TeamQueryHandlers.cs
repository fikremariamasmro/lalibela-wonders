using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Identity.Queries;

/// <summary>The staff list, one staff member, and the roles with their permission codes. Needs <see cref="IdentityPermissionCodes.UserView"/>.</summary>
internal sealed class TeamQueryHandlers(IdentityDbContext db, PermissionResolver permissions)
{
    public const int MaxPage = 100;

    public async Task<IResult> ListAsync(Caller caller, string? cursor, int? limit, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserView)) return ApiResults.Forbidden();
        var take = Math.Clamp(limit ?? 50, 1, MaxPage);
        var query = db.Users.AsNoTracking().Include(u => u.Roles).OrderBy(u => u.Id).AsQueryable();
        if (cursor is not null)
        {
            if (!Guid.TryParse(cursor, out var after)) return ApiResults.Validation("That page cursor isn't valid.");
            query = query.Where(u => u.Id.CompareTo(after) > 0);
        }
        var page = await query.Take(take + 1).ToListAsync(ct);
        var next = page.Count > take ? page[take - 1].Id.ToString() : null;
        return ApiResults.Ok(new StaffListResponse(page.Take(take).Select(StaffViews.From).ToList(), next));
    }

    public async Task<IResult> GetAsync(Caller caller, Guid userId, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserView)) return ApiResults.Forbidden();
        var user = await db.Users.AsNoTracking().Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == userId, ct);
        return user is null ? ApiResults.NotFound("That user doesn't exist.") : ApiResults.Ok(StaffViews.From(user));
    }

    public IResult Roles(Caller caller)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserView)) return ApiResults.Forbidden();
        return ApiResults.Ok(Shared.Auth.Roles.All.Select(role => new RoleResponse(role, permissions.For([role]))).ToList());
    }
}
