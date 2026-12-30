using System.Text.Json;
using NUnit.Framework;

namespace SterlingClear.Tests;

[TestFixture]
public class PlannerTests
{
    private static readonly DateOnly Start = new(2026, 12, 1);
    private static readonly Card First = new(1, 10000, 1200, 1000, 10000);
    private static readonly Card Second = new(2, 3000, 0, 1000, 90000);

    private static Report Run(long budget, params Card[] cards)
        => Planner.Calculate(new(cards, budget, Start));

    [Test]
    public void AutomaticBudgetUsesMinimumsAndFivePercentBuffer()
    {
        var report = Planner.Calculate(new([First, Second], null, Start));

        Assert.Multiple(() =>
        {
            Assert.That(report.MinimumDue, Is.EqualTo(2000));
            Assert.That(report.SuggestedBudget, Is.EqualTo(2400));
            Assert.That(report.Avalanche.Rows[0].Paid.Values.Sum(), Is.EqualTo(2400));
        });
    }

    [Test]
    public void ZeroBudgetOverridesAutomaticSuggestion()
    {
        Assert.Multiple(() =>
        {
            Assert.That(Run(0, First).Avalanche.Gap, Is.EqualTo(1000));
            Assert.That(Run(0, First with { Balance = 50 }).SuggestedBudget, Is.EqualTo(51));
            Assert.That(Run(0, First with { Minimum = 1003 }).SuggestedBudget, Is.EqualTo(1204));
            Assert.That(Run(0).SuggestedBudget, Is.Zero);
        });
    }

    [Test]
    public void RolloverPaysExpectedBalanceAndInterest()
    {
        var plan = Run(6000, First).Avalanche;

        Assert.Multiple(() =>
        {
            Assert.That(plan.Payoff, Is.EqualTo(Start.AddMonths(1)));
            Assert.That(plan.Interest, Is.EqualTo(141));
            Assert.That(plan.Rows.Last().Paid[1], Is.EqualTo(4141));
        });
    }

    [Test]
    public void AvalancheAndSnowballAllocateDifferently()
    {
        var report = Run(5000, First, Second);

        Assert.Multiple(() =>
        {
            Assert.That(report.Avalanche.Rows[0].Paid[1], Is.EqualTo(4000));
            Assert.That(report.Snowball.Rows[0].Paid[1], Is.EqualTo(2000));
        });
    }

    [Test]
    public void InsufficientBudgetReportsShortfall()
    {
        var plan = Run(1500, First, Second).Snowball;

        Assert.Multiple(() =>
        {
            Assert.That(plan.Gap, Is.EqualTo(500));
            Assert.That(plan.Payoff, Is.Null);
            Assert.That(plan.Interest, Is.Null);
        });
    }

    [Test]
    public void EmptyPortfolioAndGrowthBoundaries()
    {
        Assert.Multiple(() =>
        {
            Assert.That(Run(0).Usage, Is.Null);
            Assert.That(Run(0).Avalanche.Interest, Is.Zero);
            Assert.That(Run(0, Second with { Minimum = 0 }).Snowball.Status, Is.EqualTo("Beyond 50 years"));
            Assert.That(Run(0, First with { Minimum = 0, Apr = 10000 }).Avalanche.Status,
                Is.EqualTo("Balance limit"));
        });
    }

    [TestCase(50, 1)]
    [TestCase(49, 0)]
    public void InterestRoundsHalfUp(long balance, long expectedInterest)
    {
        Assert.That(Run(100, First with { Balance = balance }).Avalanche.Interest,
            Is.EqualTo(expectedInterest));
    }

    [Test]
    public void UtilizationUsesWholePortfolioAndRoundsPerCard()
    {
        Assert.Multiple(() =>
        {
            Assert.That(Run(100, First with { Balance = 5000 }, Second with { Balance = 15000 }).Usage,
                Is.EqualTo(20));
            Assert.That(Run(100, First with { Balance = 12000 }).Individual[1], Is.EqualTo(120));
            Assert.That(Run(100, First with { Balance = 1, Ceiling = 32 }).Usage, Is.EqualTo(3.13m));
        });
    }

    [Test]
    public void TieAllocationUsesSlotOrder()
    {
        var tie = Run(3000, First with { Slot = 2 }, First);

        Assert.Multiple(() =>
        {
            Assert.That(tie.Avalanche.Rows[0].Paid[1], Is.EqualTo(2000));
            Assert.That(tie.Snowball.Rows[0].Paid[1], Is.EqualTo(2000));
        });
    }

    [TestCase(-1, 10000, 1000, 10000)]
    [TestCase(10000, -1, 1000, 10000)]
    [TestCase(10000, 10000, -1, 10000)]
    [TestCase(10000, 10000, 1000, 0)]
    public void InvalidCardValuesThrow(int apr, int balance, int minimum, int ceiling)
    {
        var card = new Card(1, balance, apr, minimum, ceiling);
        Assert.Throws<ArgumentException>(() => Run(100, card));
    }

    [Test]
    public void ResultsAreDeterministicAndBalancesStayConserved()
    {
        for (var budget = 2000; budget <= 16000; budget += 137)
        {
            var report = Run(budget, First, Second);
            Assert.That(JsonSerializer.Serialize(report),
                Is.EqualTo(JsonSerializer.Serialize(Run(budget, First, Second))));

            foreach (var strategy in new[] { report.Snowball, report.Avalanche })
            {
                long debt = report.Debt;
                foreach (var row in strategy.Rows)
                {
                    Assert.That(row.Paid.Values.Sum(), Is.EqualTo(Math.Min(budget, debt + row.Interest)));
                    debt += row.Interest - row.Paid.Values.Sum();
                    Assert.Multiple(() =>
                    {
                        Assert.That(row.Balance, Is.EqualTo(debt));
                        Assert.That(debt, Is.GreaterThanOrEqualTo(0));
                    });
                }

                Assert.Multiple(() =>
                {
                    Assert.That(debt, Is.Zero);
                    Assert.That(strategy.Interest, Is.EqualTo(strategy.Rows.Sum(row => row.Interest)));
                });
            }
        }
    }
}
