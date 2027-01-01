using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace HabitTrack.Api.Tests;

public class AuthTests : ApiTest
{
    [Theory]
    [InlineData("/api/me")]
    [InlineData("/api/habits")]
    [InlineData("/api/checkins?from=2027-01-01&to=2027-01-07")]
    public async Task Signed_out_requests_get_401(string url) =>
        Assert.Equal(HttpStatusCode.Unauthorized, (await Client.GetAsync(url)).StatusCode);

    [Fact]
    public async Task Registering_signs_in_with_a_locked_down_cookie()
    {
        var response = await Client.PostAsJsonAsync("/api/auth/register", Account());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie")).ToLowerInvariant();
        Assert.Contains("httponly", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Contains("expires=", cookie);

        var me = await Client.GetFromJsonAsync<JsonElement>("/api/me");
        Assert.Equal("Asia/Kolkata", me.GetProperty("timeZone").GetString());
    }

    [Fact]
    public async Task Only_one_account_can_exist_even_when_requests_race()
    {
        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(i =>
            NewClient().PostAsJsonAsync("/api/auth/register", Account($"user{i}@example.com"))));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
        Assert.Equal(4, responses.Count(r => r.StatusCode == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task Register_rejects_a_short_password_and_an_unknown_time_zone()
    {
        var shortPassword = await Client.PostAsJsonAsync("/api/auth/register",
            new { email = "me@example.com", password = "short", displayName = "Me", timeZone = "UTC" });
        var badZone = await Client.PostAsJsonAsync("/api/auth/register",
            new { email = "me@example.com", password = "correct horse battery", displayName = "Me", timeZone = "Mars/Base" });

        Assert.Equal(HttpStatusCode.BadRequest, shortPassword.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, badZone.StatusCode);
    }

    [Fact]
    public async Task Login_and_logout()
    {
        await SignUp();
        Assert.Equal(HttpStatusCode.NoContent,
            (await Client.PostAsync("/api/auth/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Client.GetAsync("/api/me")).StatusCode);

        var wrong = await Client.PostAsJsonAsync("/api/auth/login",
            new { email = "me@example.com", password = "wrong password" });
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);

        var right = await Client.PostAsJsonAsync("/api/auth/login",
            new { email = "me@example.com", password = "correct horse battery" });
        Assert.Equal(HttpStatusCode.OK, right.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Client.GetAsync("/api/me")).StatusCode);
    }

    [Fact]
    public async Task Login_is_rate_limited()
    {
        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 11; i++)
        {
            statuses.Add((await Client.PostAsJsonAsync("/api/auth/login",
                new { email = "nobody@example.com", password = "x" })).StatusCode);
        }

        Assert.All(statuses.Take(10), s => Assert.Equal(HttpStatusCode.Unauthorized, s));
        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[10]);
    }

    [Fact]
    public async Task Profile_can_be_changed()
    {
        await SignUp();

        var response = await Client.PutAsJsonAsync("/api/me",
            new { displayName = "New name", timeZone = "Europe/London" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var me = await Client.GetFromJsonAsync<JsonElement>("/api/me");
        Assert.Equal("New name", me.GetProperty("displayName").GetString());
        Assert.Equal("Europe/London", me.GetProperty("timeZone").GetString());
    }
}
