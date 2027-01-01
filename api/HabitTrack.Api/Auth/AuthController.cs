using HabitTrack.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace HabitTrack.Api.Auth;

[ApiController]
[Route("api/auth")]
public class AuthController(
    AppDbContext db,
    UserManager<User> users,
    SignInManager<User> signIn,
    TimeProvider clock) : ControllerBase
{
    public const string RateLimitPolicy = "auth";

    // Any fixed number: it only has to be the same for every registration.
    private const long RegistrationLock = 7_461_001;

    /// <summary>Creates the only account and signs it in.</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<ActionResult<MeResponse>> Register(RegisterRequest request)
    {
        // The lock stops two simultaneous requests both seeing an empty table.
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock({RegistrationLock})");

        if (await db.Users.AnyAsync())
        {
            return Problem(
                "This app already has its one account. Sign in instead.",
                statusCode: StatusCodes.Status409Conflict);
        }

        var user = new User
        {
            UserName = request.Email,
            Email = request.Email,
            DisplayName = request.DisplayName.Trim(),
            TimeZone = request.TimeZone,
            CreatedAt = clock.GetUtcNow(),
        };

        var result = await users.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            foreach (var error in result.Errors)
            {
                ModelState.AddModelError(error.Code, error.Description);
            }

            return ValidationProblem();
        }

        await transaction.CommitAsync();
        await signIn.SignInAsync(user, isPersistent: true);
        return MeResponse.From(user);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<ActionResult<MeResponse>> Login(LoginRequest request)
    {
        var user = await users.FindByEmailAsync(request.Email);
        if (user is null
            || !(await signIn.PasswordSignInAsync(
                user, request.Password, isPersistent: true, lockoutOnFailure: true)).Succeeded)
        {
            return Problem(
                "That email and password don't match.",
                statusCode: StatusCodes.Status401Unauthorized);
        }

        return MeResponse.From(user);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await signIn.SignOutAsync();
        return NoContent();
    }
}
