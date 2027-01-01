using Microsoft.AspNetCore.Identity;

namespace HabitTrack.Api.Data;

public class User : IdentityUser<Guid>
{
    public required string DisplayName { get; set; }

    /// <summary>IANA id, e.g. Asia/Kolkata. Decides what "today" means.</summary>
    public required string TimeZone { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
}
