public record Card(int Slot, long Balance, int Apr, long Minimum, long Ceiling);
public record Input(Card[] Cards, long? Monthly, DateOnly Start);
public record Cycle(DateOnly Month, long Interest, long Balance, Dictionary<int,long> Paid);
public record Plan(string Status, DateOnly? Payoff, long? Interest, List<Cycle> Rows, long Gap = 0);
public record Report(long Debt, decimal? Usage, Dictionary<int,decimal?> Individual, Plan Avalanche, Plan Snowball,
    long MinimumDue, long SuggestedBudget);

public static class Planner
{
    const long Max = 99999999;
    static long MonthlyInterest(long balance, int apr) => (balance * apr + 60000) / 120000;
    static decimal? Usage(long debt, long limit) =>
        limit == 0 ? null : Math.Round(100m * debt / limit, 2, MidpointRounding.AwayFromZero);

    public static Report Calculate(Input input)
    {
        var cards = input.Cards;
        if (cards is null || cards.Length > 30 || input.Start.Day != 1 || input.Start.Year is < 1900 or > 9900 ||
            input.Monthly is < 0 or > Max ||
            cards.Any(card => card is null || card.Slot is < 1 or > 30 ||
                card.Balance is < 0 or > Max || card.Minimum is < 0 or > Max ||
                card.Ceiling is < 1 or > Max || card.Apr is < 0 or > 10000) ||
            cards.DistinctBy(card => card.Slot).Count() != cards.Length)
            throw new ArgumentException();
        var debt = cards.Sum(card => card.Balance);
        var dues = cards.Select(card => card.Balance + MonthlyInterest(card.Balance, card.Apr)).ToArray();
        var minimum = cards.Select((card,index) => Math.Min(card.Minimum, dues[index])).Sum();
        var suggested = Math.Min(Max, Math.Min(dues.Sum(), (minimum * 6 + 2) / 5));
        var monthly = input.Monthly ?? suggested;
        return new(debt, Usage(debt, cards.Sum(card => card.Ceiling)),
            cards.ToDictionary(card => card.Slot, card => Usage(card.Balance, card.Ceiling)),
            Forecast(input, monthly, true), Forecast(input, monthly, false), minimum, suggested);
    }

    static Plan Forecast(Input input, long monthly, bool avalanche)
    {
        var cards = input.Cards;
        var balances = cards.ToDictionary(card => card.Slot, card => card.Balance);
        var rows = new List<Cycle>();
        long interest = 0;
        if (balances.Values.Sum() == 0) return new("Clear", null, 0, rows);
        for (int index = 0; index < 600; index++)
        {
            var month = input.Start.AddMonths(index);
            var ordered = cards.OrderBy(card => avalanche ? -card.Apr : balances[card.Slot])
                .ThenBy(card => card.Slot).ToArray();
            long charge = 0;
            var paid = new Dictionary<int,long>();
            foreach (var card in cards)
            {
                var slot = card.Slot;
                var fee = MonthlyInterest(balances[slot], card.Apr);
                charge += fee;
                balances[slot] += fee;
                paid[slot] = Math.Min(card.Minimum, balances[slot]);
                balances[slot] -= paid[slot];
            }
            var remaining = monthly - paid.Values.Sum();
            if (remaining < 0) return new("Shortfall", null, null, rows, -remaining);
            foreach (var card in ordered)
            {
                var extra = Math.Min(remaining, balances[card.Slot]);
                balances[card.Slot] -= extra;
                paid[card.Slot] += extra;
                remaining -= extra;
            }
            var debt = balances.Values.Sum();
            if (debt > 1000000000000L) return new("Balance limit", null, null, rows);
            interest += charge;
            rows.Add(new(month, charge, debt, paid));
            if (debt == 0) return new("Complete", month, interest, rows);
        }
        return new("Beyond 50 years", null, null, rows);
    }
}
