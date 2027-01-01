using HabitTrack.Api.Auth;
using HabitTrack.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace HabitTrack.Api.CheckIns;

[ApiController]
public class CheckInsController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    /// <summary>Check-ins from one date to another, both included.</summary>
    [HttpGet("api/checkins")]
    public async Task<ActionResult<IEnumerable<CheckInResponse>>> List(
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to)
    {
        if (from is null || to is null || from > to)
        {
            return Problem(
                "Give a from and a to date, with from first.",
                statusCode: StatusCodes.Status400BadRequest);
        }

        var userId = User.Id();
        var checkIns = await db.CheckIns
            .AsNoTracking()
            .Where(c => c.UserId == userId && c.DeletedAt == null && c.Habit!.DeletedAt == null)
            .Where(c => c.Date >= from && c.Date <= to)
            .OrderBy(c => c.Date)
            .ToListAsync();
        return Ok(checkIns.Select(CheckInResponse.From));
    }

    [HttpPut("api/habits/{habitId:guid}/checkins/{date}")]
    public async Task<ActionResult<CheckInResponse>> Mark(
        Guid habitId, DateOnly date, CheckInRequest request)
    {
        var userId = User.Id();
        var habit = await db.Habits.SingleOrDefaultAsync(
            h => h.Id == habitId && h.UserId == userId && h.DeletedAt == null);
        if (habit is null)
        {
            return NotFound();
        }

        var value = (request.Status, habit.Kind) switch
        {
            (CheckInStatus.Rest, _) => 0,
            (_, HabitKind.Check) => 1,
            _ => request.Value,
        };
        if (value is null)
        {
            ModelState.AddModelError(nameof(request.Value), "A count habit needs a value.");
            return ValidationProblem();
        }

        // A cleared day keeps its row, so marking it again brings that row back.
        var checkIn = await db.CheckIns.SingleOrDefaultAsync(
            c => c.HabitId == habitId && c.Date == date);
        if (checkIn is null)
        {
            checkIn = new CheckIn
            {
                Id = request.Id,
                HabitId = habitId,
                UserId = userId,
                Date = date,
            };
            db.CheckIns.Add(checkIn);
        }

        checkIn.Value = value.Value;
        checkIn.Status = request.Status;
        checkIn.UpdatedAt = clock.GetUtcNow();
        checkIn.DeletedAt = null;

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException e)
            when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Problem(
                "This day was just marked from somewhere else, or the id is already in use.",
                statusCode: StatusCodes.Status409Conflict);
        }

        return CheckInResponse.From(checkIn);
    }

    /// <summary>Clears one day. Clearing an empty day is fine.</summary>
    [HttpDelete("api/habits/{habitId:guid}/checkins/{date}")]
    public async Task<IActionResult> Clear(Guid habitId, DateOnly date)
    {
        var userId = User.Id();
        var checkIn = await db.CheckIns.SingleOrDefaultAsync(
            c => c.HabitId == habitId && c.UserId == userId && c.Date == date && c.DeletedAt == null);
        if (checkIn is not null)
        {
            checkIn.DeletedAt = checkIn.UpdatedAt = clock.GetUtcNow();
            await db.SaveChangesAsync();
        }

        return NoContent();
    }
}
