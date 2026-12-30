# Sterling Clear
Sterling Clear is a free, mobile-first credit card repayment planner. Enter balances, limits, APRs and minimums to see how much to pay on each card next month. Compare avalanche (highest APR first) with snowball (smallest balance first) using the same budget.

## Interactive demo

[Try Sterling Clear on Render](https://sterling-clear-demo.onrender.com/) with three fictional cards and $7,250 in total debt. No login or database is required. Each visitor gets an independent simulation that resets on refresh.

1. Select **Compare payoff charts** and move the slider to month 12 to compare remaining balances.
2. Try **$550** instead of the initial **$360** monthly payment. Compare estimated interest and payoff dates.
3. Try **$100** to see the shortfall against $240 in combined minimums. Choose **Reset** to return to the starting budget.

| Mobile dashboard | Payoff comparison |
| --- | --- |
| <img src="docs/screenshots/dashboard.png" width="260" alt="Three sample cards with 58 percent utilization and a $360 monthly budget"> | <img src="docs/screenshots/payoff.png" width="540" alt="Avalanche and snowball balances at month twelve, payoff dates and projected interest"> |

## How it works

React and TypeScript render the dashboard. The demo and signed-in application share the same ASP.NET Core planner. It uses integer cents, fixed APRs and monthly interest rounded per card. Estimates assume no new spending or fees. Actual statement charges can differ.

The signed-in app uses Supabase Auth and PostgreSQL row-level security. Users can edit cards, save budgets, record payments and track credit scores. The demo excludes account features, storage and external AI calls. Never enter card numbers, SSNs or banking credentials.

## Run the demo

From the repository root with Docker installed, run

```sh
docker build -t sterling-clear-demo .
docker run --rm -p 127.0.0.1:5090:8080 sterling-clear-demo
```

Alternatively, with Node 24 and .NET 10, run

```sh
cd web
npm ci
npx tsc --noEmit
npx vite build --outDir ../demo/wwwroot
cd ..
dotnet run --project demo --urls http://127.0.0.1:5090
```

Run `node web/demo.test.mjs --screenshots` from a second terminal with Edge installed to verify the demo and refresh both images.

## Render deployment

The [Render Blueprint](render.yaml) defines a free Docker web service with a health check at `/health`. Select the branch containing the Blueprint in [Render](https://dashboard.render.com/blueprints). The private repository requires [Render GitHub access](https://render.com/docs/deploy-to-render). Leave Supabase and QA credentials unset. To test a deployed build, set `DEMO_URL` to the service URL and run `node web/demo.test.mjs`.

## Project documentation

[Requirements](docs/product.md) | [Architecture](docs/architecture.md) | [Data model](docs/schema.md) | [Roadmap](docs/roadmap.md) | [Acceptance tests](docs/acceptance.md)

## Local setup
Use .NET 10 SDK and Node 24. From the repository root run the following in PowerShell.

```powershell
dotnet test .\tests\Checks.csproj
Set-Location web
npm.cmd ci
node database.test.mjs
npm.cmd run build
Set-Location ..
```

The web build writes to api/wwwroot. Serve it through ASP.NET Core. Database tests use disposable PGlite with a mock Auth schema and simulated user IDs.

## Tests

From the repository root:

```powershell
dotnet test .\tests\Checks.csproj
Set-Location web
npm.cmd ci
npm.cmd run test:database
npm.cmd run test:auth
npm.cmd run test:charts
Set-Location ..
```

Run `npm run test` from `web` to execute the database and local browser suites.
The live owner checks require a running API and QA credentials:

```powershell
$env:QA_EMAIL = 'owner.qa@sterlingclear.test'
$env:QA_PASSWORD = 'REPLACE_WITH_TEST_ACCOUNT_PASSWORD'
npm.cmd run test:owner
```

1. Only for a new empty project, run [schema.sql](schema.sql) once. Keep sterling_private outside the Data API exposed schemas. Enable public schema access and email authentication. Disable anonymous sign-ins.
2. Enable email/password signup and Confirm email. In Supabase Auth, set a minimum password length of 15 and enable leaked password protection if available. Configure both Confirm signup and Magic Link [email templates](https://supabase.com/docs/guides/auth/auth-email-passwordless) to include `{{ .Token }}` for numeric codes. Configure SMTP, code expiration and rate limits before deployment.
3. Use the existing ignored api/appsettings.json locally or set the environment variables below for a fresh checkout. The browser receives the publishable key. Never supply a secret or service role key.
4. Optionally run Ollama on the API host and set OLLAMA_MODEL to an installed model name. When a user chooses a topic, inference selects a reviewed supplemental paragraph. Core lessons always work offline from the model.

```powershell
$env:SUPABASE_URL = 'https://PROJECT.supabase.co'
$env:SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_REPLACE'
dotnet run --project api --urls http://localhost:5080
```

Browse to localhost port 5080. Reloading drops the in-memory session and simulated budget. Sign in again to see saved data. The dashboard shows the most recent 50 payments and 12 scores. Recording a payment reduces the entered balance immediately. Avoid logging a payment already reflected in that balance.

## Account access
Create account registers an email and password. Confirm with the code sent to that email. Returning users can choose Sign in or Use an email code. Code requests disable automatic signup. After code sign-in, open Account security to set a new password. Email sign-in does not override administrator bans or rate limits. Supabase handles password storage. The local API receives only the session token for authorization.

The example.invalid placeholder disables submission. Restart the API with real project settings to enable authentication. With the server running on port 5080 and Edge installed, run `node auth.test.mjs` from web for simulated browser checks. Verify delivery and password changes with a real test account separately.

## Release checks
Run the acceptance matrix with synthetic accounts before using real balances. Require HTTPS at the edge. Disable request body and token logging. Verify rate limits on Auth and the API. Test simultaneous payment attempts on hosted PostgreSQL. The local isolation test exercises sequential rollback and ownership checks. The payment RPC uses a fixed empty search path and explicit owner filter under definer privileges. It locks via conditional update. A duplicate request rolls back the entire transaction.
