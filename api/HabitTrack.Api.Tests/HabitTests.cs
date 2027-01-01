using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace HabitTrack.Api.Tests;

public class HabitTests : ApiTest
{
    private static JsonObject Habit(Guid id, string name = "Workout") => new()
    {
        ["id"] = id,
        ["name"] = name,
        ["icon"] = "🏋️",
        ["color"] = "#2F6FDB",
        ["kind"] = "Check",
        ["scheduleType"] = "Daily",
        ["startDate"] = "2027-01-01",
    };

    private static JsonObject CountHabit(Guid id)
    {
        var habit = Habit(id, "GATE study");
        habit["kind"] = "Count";
        habit["targetCount"] = 120;
        habit["unit"] = "minutes";
        return habit;
    }

    private async Task<Guid> Create(JsonObject habit)
    {
        var response = await Client.PostAsJsonAsync("/api/habits", habit);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return habit["id"]!.GetValue<Guid>();
    }

    private Task<JsonElement[]?> Habits() => Client.GetFromJsonAsync<JsonElement[]>("/api/habits");

    private Task<JsonElement[]?> CheckIns(string from = "2027-01-01", string to = "2027-01-31") =>
        Client.GetFromJsonAsync<JsonElement[]>($"/api/checkins?from={from}&to={to}");

    private Task<HttpResponseMessage> Mark(Guid habit, string date, object body) =>
        Client.PutAsJsonAsync($"/api/habits/{habit}/checkins/{date}", body);

    [Fact]
    public async Task Habits_can_be_created_edited_archived_and_deleted()
    {
        await SignUp();
        var first = await Create(Habit(Guid.NewGuid(), "First"));
        var second = await Create(CountHabit(Guid.NewGuid()));

        var habits = await Habits();
        Assert.Equal([first, second], habits!.Select(h => h.GetProperty("id").GetGuid()));
        Assert.Equal([0, 1], habits!.Select(h => h.GetProperty("sortOrder").GetInt32()));

        // Changing the schedule drops what the old one used, and the place is kept.
        var edit = Habit(second, "Edited");
        edit["scheduleType"] = "Weekdays";
        edit["weekdaysMask"] = 63;
        edit["timesPerWeek"] = 3;
        edit["archivedAt"] = "2027-01-02T10:00:00+05:30";
        var edited = await Client.PutAsJsonAsync($"/api/habits/{second}", edit);
        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        var body = await edited.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Edited", body.GetProperty("name").GetString());
        Assert.Equal(63, body.GetProperty("weekdaysMask").GetInt32());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("timesPerWeek").ValueKind);
        Assert.Equal(JsonValueKind.Null, body.GetProperty("targetCount").ValueKind);
        Assert.Equal(1, body.GetProperty("sortOrder").GetInt32());
        Assert.Equal(JsonValueKind.String, body.GetProperty("archivedAt").ValueKind);

        await Mark(first, "2027-01-01", new { id = Guid.NewGuid(), status = "Done" });
        Assert.Equal(HttpStatusCode.NoContent,
            (await Client.DeleteAsync($"/api/habits/{first}")).StatusCode);
        Assert.Equal(second, Assert.Single((await Habits())!).GetProperty("id").GetGuid());
        Assert.Empty((await CheckIns())!);
        Assert.Equal(HttpStatusCode.NotFound,
            (await Client.DeleteAsync($"/api/habits/{first}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict,
            (await Client.PostAsJsonAsync("/api/habits", Habit(first))).StatusCode);
    }

    [Theory]
    [InlineData("name", "\" \"")]
    [InlineData("color", "\"red\"")]
    [InlineData("kind", "\"Count\"")]
    [InlineData("scheduleType", "\"Weekdays\"")]
    [InlineData("scheduleType", "\"TimesPerWeek\"")]
    [InlineData("scheduleType", "7")]
    [InlineData("id", "\"00000000-0000-0000-0000-000000000000\"")]
    public async Task Incomplete_habits_are_rejected(string field, string json)
    {
        await SignUp();
        var habit = Habit(Guid.NewGuid());
        habit[field] = JsonNode.Parse(json);

        var response = await Client.PostAsJsonAsync("/api/habits", habit);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_day_can_be_marked_changed_cleared_and_marked_again()
    {
        await SignUp();
        var habit = await Create(CountHabit(Guid.NewGuid()));
        var checkInId = Guid.NewGuid();

        await Mark(habit, "2027-01-01", new { id = checkInId, status = "Done", value = 30 });
        await Mark(habit, "2027-01-01", new { id = Guid.NewGuid(), status = "Done", value = 120 });
        var marked = Assert.Single((await CheckIns())!);
        Assert.Equal(checkInId, marked.GetProperty("id").GetGuid());
        Assert.Equal(120, marked.GetProperty("value").GetInt32());

        for (var i = 0; i < 2; i++)
        {
            Assert.Equal(HttpStatusCode.NoContent,
                (await Client.DeleteAsync($"/api/habits/{habit}/checkins/2027-01-01")).StatusCode);
        }

        Assert.Empty((await CheckIns())!);

        await Mark(habit, "2027-01-01", new { id = Guid.NewGuid(), status = "Rest" });
        var rest = Assert.Single((await CheckIns())!);
        Assert.Equal(checkInId, rest.GetProperty("id").GetGuid());
        Assert.Equal("Rest", rest.GetProperty("status").GetString());
        Assert.Equal(0, rest.GetProperty("value").GetInt32());
    }

    [Fact]
    public async Task Check_ins_are_validated_and_listed_by_date()
    {
        await SignUp();
        var count = await Create(CountHabit(Guid.NewGuid()));
        var check = await Create(Habit(Guid.NewGuid()));

        Assert.Equal(HttpStatusCode.BadRequest,
            (await Mark(count, "2027-01-01", new { id = Guid.NewGuid(), status = "Done" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await Mark(Guid.NewGuid(), "2027-01-01", new { id = Guid.NewGuid(), status = "Done" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Client.GetAsync("/api/checkins")).StatusCode);

        foreach (var day in new[] { "2027-01-01", "2027-01-03", "2027-01-05" })
        {
            await Mark(check, day, new { id = Guid.NewGuid(), status = "Done", value = 9 });
        }

        var listed = await CheckIns("2027-01-01", "2027-01-03");
        Assert.Equal(["2027-01-01", "2027-01-03"],
            listed!.Select(c => c.GetProperty("date").GetString()));
        Assert.All(listed!, c => Assert.Equal(1, c.GetProperty("value").GetInt32()));
    }
}
