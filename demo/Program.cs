var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 2048);
var app = builder.Build();
Card[] cards = [
    new(1, 425000, 2499, 13500, 650000),
    new(2, 85000, 1299, 3500, 250000),
    new(3, 215000, 1799, 7000, 350000)
];
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapGet("/health", () => Results.Ok());
app.MapGet("/config", () => new { demo = true, cards, monthly = 36000 });
app.MapPost("/api/plan", (Input input) =>
{
    try { return Results.Ok(Planner.Calculate(input with { Cards = cards })); }
    catch (ArgumentException) { return Results.BadRequest(); }
});
app.MapGet("/api/learn/{topic}", () => new { choice = "basic" });
app.Run();
