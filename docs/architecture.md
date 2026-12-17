# Architecture
React and strict TypeScript run in a mobile browser. Supabase Auth handles email OTP with in-memory sessions. The browser uses the publishable key and a user token for Supabase Data API calls. PostgreSQL enforces ownership on every table. A security definer RPC explicitly scopes the atomic payment update to auth.uid() and uses an empty search path. No privileged key in either runtime.

ASP.NET Core serves the built SPA and same-origin JSON endpoints. Validate bearer tokens through the configured Supabase Auth user endpoint before computing. POST /api/plan takes a bounded snapshot and explicit first payment month. Return both strategies. The API stores no portfolio. React formats server results. No financial data in URLs, analytics, logs or persistent browser storage. Require HTTPS in deployment.

## Model v1
Use integer cents and APR basis points. Each month charge opening cents times basis points divided by 120000, rounded half up per card. Reserve each minimum capped at amount owed. If insufficient, return the gap and month. Distribute remaining money by descending APR or ascending opening balance, ties by slot ascending. Roll excess within the month. Stop at zero or 600 months. Bound runaway balances and withhold incomplete payoff estimates. Month one is explicitly supplied. Fixed rates and minimums, no fees or purchases. Actual issuers may use daily balances ([CFPB](https://www.consumerfinance.gov/ask-cfpb/how-does-my-credit-card-company-calculate-the-amount-of-interest-i-owe-en-51/)).
Utilization equals balance divided by limit as percent, rounded to two decimals half up. Use summed amounts for the portfolio. Empty portfolio has undefined utilization.

## Education
Send only a selected topic to a server-configured model. Keep calculations isolated. Use reviewed teaching text and restrict model choices to approved lesson components. Never send user tokens or financial inputs to inference.

See [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Auth verification](https://supabase.com/docs/reference/javascript/auth-getuser).
