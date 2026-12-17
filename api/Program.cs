using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 16384);
var app = builder.Build();
var url = builder.Configuration["SUPABASE_URL"]?.TrimEnd('/');
var key = builder.Configuration["SUPABASE_PUBLISHABLE_KEY"];
if (!Uri.TryCreate(url, UriKind.Absolute, out var endpoint) || endpoint.Scheme != "https" || string.IsNullOrWhiteSpace(key))
    throw new InvalidOperationException("Configure Supabase HTTPS URL and publishable key");
var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false })
    { Timeout = TimeSpan.FromSeconds(8) };
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapGet("/config", () => new { url, key });
app.Use(async (context, next) =>
{
    if (!context.Request.Path.StartsWithSegments("/api")) { await next(); return; }
    context.Response.Headers.CacheControl = "no-store";
    context.Response.StatusCode = 401;
    if (!AuthenticationHeaderValue.TryParse(context.Request.Headers.Authorization, out var auth)
        || auth.Scheme != "Bearer" || string.IsNullOrEmpty(auth.Parameter)) return;
    using var message = new HttpRequestMessage(HttpMethod.Get, url + "/auth/v1/user");
    message.Headers.Authorization = auth;
    message.Headers.Add("apikey", key);
    try
    {
        using var response = await client.SendAsync(message, context.RequestAborted);
        if (!response.IsSuccessStatusCode) return;
        var user = await response.Content.ReadFromJsonAsync<JsonElement>();
        if (!user.TryGetProperty("id", out var id) || !id.TryGetGuid(out _)) return;
    }
    catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException)
    {
        context.Response.StatusCode = 503;
        return;
    }
    context.Response.StatusCode = 200;
    await next();
});
app.MapPost("/api/plan", (Input input) =>
{
    try { return Results.Ok(Planner.Calculate(input)); }
    catch (ArgumentException) { return Results.BadRequest(); }
});
app.MapGet("/api/learn/{topic}", async (string topic) =>
{
    if (topic is not ("avalanche" or "snowball" or "utilization")) return Results.BadRequest();
    var model = builder.Configuration["OLLAMA_MODEL"];
    if (!string.IsNullOrWhiteSpace(model))
    {
        try
        {
            using var response = await client.PostAsJsonAsync("http://127.0.0.1:11434/api/generate", new {
                model, stream = false,
                prompt = $"Which teaching emphasis best explains debt {topic}? Reply with only cost, motivation or ratio."
            });
            if (response.IsSuccessStatusCode)
            {
                var data = await response.Content.ReadFromJsonAsync<JsonElement>();
                if (data.TryGetProperty("response", out var value) && value.ValueKind == JsonValueKind.String &&
                    value.GetString()?.Trim() is string choice && choice is "cost" or "motivation" or "ratio")
                    return Results.Ok(new { choice });
            }
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException or InvalidOperationException) {}
    }
    return Results.Ok(new { choice = "basic" });
});
app.Run();
