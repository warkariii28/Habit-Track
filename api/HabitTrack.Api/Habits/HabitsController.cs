using HabitTrack.Api.Auth;
using HabitTrack.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HabitTrack.Api.Habits;

[ApiController]
[Route("api/habits")]
public class HabitsController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    /// <summary>Every habit that isn't deleted, archived ones included.</summary>
    [HttpGet]
    public async Task<IEnumerable<HabitResponse>> List()
    {
        var habits = await Mine()
            .AsNoTracking()
            .OrderBy(h => h.SortOrder)
            .ThenBy(h => h.Id)
            .ToListAsync();
        return habits.Select(HabitResponse.From);
    }

    [HttpPost]
    public async Task<ActionResult<HabitResponse>> Create(CreateHabitRequest request)
    {
        if (await db.Habits.AnyAsync(h => h.Id == request.Id))
        {
            return Problem("This habit was already added.", statusCode: StatusCodes.Status409Conflict);
        }

        var last = await Mine().MaxAsync(h => (int?)h.SortOrder);
        var habit = new Habit
        {
            Id = request.Id,
            UserId = User.Id(),
            Name = request.Name,
            Icon = request.Icon,
            Color = request.Color,
            SortOrder = last + 1 ?? 0,
            UpdatedAt = clock.GetUtcNow(),
        };
        request.ApplyTo(habit);
        db.Habits.Add(habit);
        await db.SaveChangesAsync();
        return StatusCode(StatusCodes.Status201Created, HabitResponse.From(habit));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<HabitResponse>> Update(Guid id, HabitRequest request)
    {
        var habit = await Mine().SingleOrDefaultAsync(h => h.Id == id);
        if (habit is null)
        {
            return NotFound();
        }

        request.ApplyTo(habit);
        habit.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync();
        return HabitResponse.From(habit);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var habit = await Mine().SingleOrDefaultAsync(h => h.Id == id);
        if (habit is null)
        {
            return NotFound();
        }

        habit.DeletedAt = habit.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync();
        return NoContent();
    }

    private IQueryable<Habit> Mine()
    {
        var userId = User.Id();
        return db.Habits.Where(h => h.UserId == userId && h.DeletedAt == null);
    }
}
