namespace HabitTrack.Api.Data;

/// <summary>Its key allows one reminder per habit per day. Used from Milestone 6.</summary>
public class ReminderSent
{
    public Guid HabitId { get; set; }
    public DateOnly Date { get; set; }
}
