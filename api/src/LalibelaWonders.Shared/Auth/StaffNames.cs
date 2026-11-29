namespace LalibelaWonders.Shared.Auth;

/// <summary>A staff member as other modules show them: in the audit log, on an assignment.</summary>
public sealed record StaffName(Guid UserId, string Name, string Email);

/// <summary>Staff names by id, implemented by Identity, so a module can show who did something without
/// reading Identity's tables.</summary>
public interface IStaffNames
{
    Task<IReadOnlyDictionary<Guid, StaffName>> FindAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct);
}
