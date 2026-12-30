using System.Text.Json;

var start = new DateOnly(2026,12,1);
Report Run(long budget, params Card[] cards) => Planner.Calculate(new(cards,budget,start));
void Check(bool valid, string name)
{
    if (!valid) throw new Exception(name);
}
var first = new Card(1,10000,1200,1000,10000);
var second = new Card(2,3000,0,1000,90000);
var automatic = Planner.Calculate(new([first,second],null,start));
Check(automatic.MinimumDue == 2000 && automatic.SuggestedBudget == 2400 &&
    automatic.Avalanche.Rows[0].Paid.Values.Sum() == 2400, "automatic budget");
Check(Run(0,first).Avalanche.Gap == 1000, "explicit zero overrides suggestion");
Check(Run(0,first with {Balance=50}).SuggestedBudget == 51, "budget capped at amount owed");
Check(Run(0,first with {Minimum=1003}).SuggestedBudget == 1204, "budget rounding");
Check(Run(0).SuggestedBudget == 0, "empty budget");
if (args.Contains("--chart-fixtures"))
{
    Console.WriteLine(JsonSerializer.Serialize(new {
        cards = new[] { first, second },
        plans = new[] { 1500, 5000, 15000 }.ToDictionary(budget => budget, budget => Run(budget,first,second))
    }, JsonSerializerOptions.Web));
    return;
}
var plan = Run(6000,first).Avalanche;
Check(plan.Payoff == start.AddMonths(1) && plan.Interest == 141 && plan.Rows.Last().Paid[1] == 4141,"rollover");
var both = Run(5000,first,second);
Check(both.Avalanche.Rows[0].Paid[1] == 4000 && both.Snowball.Rows[0].Paid[1] == 2000,"strategies");
Check(Run(1500,first,second).Snowball is { Gap:500, Payoff:null, Interest:null },"shortfall");
Check(Run(0) is { Usage:null, Avalanche.Interest:0 },"empty");
Check(Run(0,second with { Minimum=0 }).Snowball is { Payoff:null, Rows.Count:600 },"horizon");
Check(Run(0,first with { Minimum=0, Apr=10000 }).Avalanche.Status == "Balance limit","growth");
Check(Run(100, first with { Balance=50 }).Avalanche.Interest == 1,"half cent");
Check(Run(100, first with { Balance=49 }).Avalanche.Interest == 0,"below half");
Check(Run(100,first with { Balance=5000 },second with { Balance=15000 }).Usage == 20,"weighted");
Check(Run(100,first with { Balance=12000 }).Individual[1] == 120,"over limit");
Check(Run(100,first with { Balance=1, Ceiling=32 }).Usage == 3.13m,"round utilization");
var tie = Run(3000, first with { Slot=2 }, first);
Check(tie.Avalanche.Rows[0].Paid[1]==2000 && tie.Snowball.Rows[0].Paid[1]==2000,"tie");
foreach (var invalid in new[]{first with { Apr=-1 }, first with { Ceiling=0 }, first with { Balance=-1 }})
{
    try { Run(100, invalid); throw new Exception("invalid"); } catch(ArgumentException) {}
}
for (var budget=2000; budget<=16000; budget+=137)
{
    var report = Run(budget,first,second);
    Check(JsonSerializer.Serialize(report)==JsonSerializer.Serialize(Run(budget,first,second)),"repeat");
    foreach (var strategy in new[]{report.Snowball,report.Avalanche})
    {
        long debt = report.Debt;
        foreach(var row in strategy.Rows)
        {
            Check(row.Paid.Values.Sum()==Math.Min(budget,debt+row.Interest),"cap");
            debt += row.Interest-row.Paid.Values.Sum();
            Check(row.Balance==debt && debt>=0,"conservation");
        }
        Check(debt==0 && strategy.Interest==strategy.Rows.Sum(row=>row.Interest),"totals");
    }
}
Console.WriteLine("Planner checks passed");
