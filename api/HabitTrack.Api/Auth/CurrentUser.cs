using System.Security.Claims;

namespace HabitTrack.Api.Auth;

public static class CurrentUser
{
    public static Guid Id(this ClaimsPrincipal principal) =>
        Guid.Parse(principal.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
