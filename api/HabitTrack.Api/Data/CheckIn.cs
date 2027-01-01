namespace HabitTrack.Api.Data;

public enum CheckInStatus { Done, Rest }

public class CheckIn
{
    /// <summary>Made on the device.</summary>
    public Guid Id { get; set; }
    public Guid HabitId { get; set; }
    public Habit? Habit { get; set; }
    public Guid UserId { get; set; }

    /// <summary>The user's local date.</summary>
    public DateOnly Date { get; set; }

    /// <summary>
    /// 1 for a check habit, the count otherwise. A count below the habit's
    /// target is progress, not a completed day.
    /// </summary>
    public int Value { get; set; }
    public CheckInStatus Status { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
