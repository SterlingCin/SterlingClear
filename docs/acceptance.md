# Acceptance criteria
| ID | Verification |
|---|---|
| A1 | $100 at 12%, $10 minimum and $60 budget from December 2026 pays $60 then $41.41 in January 2027. Interest totals $1.41. |
| A2 | $100 at 12% and $30 at 0%, both $10 minimum, $50 budget. First allocations are $40/$10 avalanche and $20/$30 snowball. |
| A3 | $15 against those minima reports $5 short. No payoff date for insufficient funds or horizon exhaustion. Empty debt incurs zero interest. |
| A4 | $50/$100 and $150/$900 yield 20% overall. Allow 120% per card. No cards shows unavailable. |
| A5 | Test half-cent rounding, tie order, final payment cap, conservation, invalid input and identical outputs across repeated calls. |
| A6 | Missing or invalid tokens fail. Two accounts cannot read or modify each other's rows or post against another owner's card. Test direct REST and RPC calls. |
| A7 | Concurrent $60 payments against $100 allow only one. Retrying the same identifier never double-debits. History and balance agree after reload. |
| A8 | At 360px and desktop, enter and correct all inputs by keyboard, read chart values without color, sign out and see no previous data. |
| A9 | Change simulated budget and compare both schedules. Reload restores saved budget and leaves history untouched. Scores never affect estimates. |
| A10 | Inspect outbound inference request for topic-only content. Invalid output or timeout shows reviewed text. No model response changes numbers. |
| A11 | Reject short or mismatched new passwords. Confirm signup by email. Test password login, invalid and valid codes, and password change. Verify the old password fails and a code request for an unknown email creates no account. |
| A12 | With A2 inputs, select month two and read $31.61 avalanche and $31.81 snowball. A $150 simulation shortens the chart to one month. A $15 simulation replaces the chart with a $5 shortfall. Reset returns to three months. Run `node charts.test.mjs` in web after building with Edge and .NET available. |
