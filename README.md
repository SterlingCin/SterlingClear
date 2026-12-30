# Sterling Clear
Free-to-use mobile credit card planner. Start with the [requirements](docs/product.md), [architecture](docs/architecture.md), [data model](docs/schema.md), [roadmap](docs/roadmap.md) and [acceptance tests](docs/acceptance.md).

## Local setup
Use .NET 10 SDK and Node 24. From the repository root run the following in PowerShell.

```powershell
dotnet run --project tests
Set-Location web
npm.cmd ci
node database.test.mjs
npm.cmd run build
Set-Location ..
```

The web build writes to api/wwwroot. Serve it through ASP.NET Core. Database tests use disposable PGlite with a mock Auth schema and simulated user IDs.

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
