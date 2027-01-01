using HabitTrack.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HabitTrack.Api.Auth;

[ApiController]
[Route("api/me")]
public class MeController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<MeResponse>> Get()
    {
        var user = await db.Users.FindAsync(User.Id());
        return user is null ? Unauthorized() : MeResponse.From(user);
    }

    [HttpPut]
    public async Task<ActionResult<MeResponse>> Update(UpdateMeRequest request)
    {
        var user = await db.Users.FindAsync(User.Id());
        if (user is null)
        {
            return Unauthorized();
        }

        user.DisplayName = request.DisplayName.Trim();
        user.TimeZone = request.TimeZone;
        await db.SaveChangesAsync();
        return MeResponse.From(user);
    }
}
