# Banking API automation

Playwright Test and TypeScript API framework for the [public banking demo](http://64.227.160.186:8080/swagger-ui/index.html). It uses the live [OpenAPI document](http://64.227.160.186:8080/v3/api-docs) as its contract. It requires Node.js 24 and npm; API-only tests do not require browser binaries.

The default suite makes only non-mutating live requests and also tests request serialization against a local stub. Credentialed, read-oriented projects are available separately. No registration, account creation, transfer, account administration, profile update, or deletion is performed against the public service. This is intentional: it is a shared banking API and the contract does not describe an account deletion endpoint or how to obtain a profile-deletion confirmation code.

## Quick start

```powershell
npm ci
npm run typecheck
npm test
npm run report
```

`npm test` runs the public project and produces `playwright-report/index.html` even when tests fail. `npm run report` opens the report locally; stop its server with Ctrl+C. The public test for missing login fields currently fails: on 2026-12-06 the API returned HTTP 500 (`SYS_001`), while login documents HTTP 422 for invalid input. This failure is intentionally retained.

Other useful commands:

```powershell
npx playwright test --project=public --grep "@contract"
npx playwright test --project=public tests/public/auth.spec.ts
npx playwright test --list
npm run test:authenticated
npm run test:admin
npm run test:account
npm run test:all
```

`test:all` runs every project and therefore requires all credentialed-project variables below. Each project fails explicitly if required configuration is absent; credentialed tests are not silently skipped.

## Configuration

Values come from environment variables, not an automatically loaded `.env` file. `.env.example` lists supported variables; export only what you need in your shell or CI secret store.

| Variable | Purpose |
| --- | --- |
| `API_BASE_URL` | HTTP(S) origin, default `http://64.227.160.186:8080`; no path, query, user info or fragment |
| `API_TIMEOUT_MS` | Request timeout, positive integer up to 300000; default 15000 |
| `API_TOKEN` | Bearer token for the authenticated and account projects |
| `ADMIN_API_TOKEN` | Bearer token for the admin project |
| `TEST_ACCOUNT_NUMBER` | A disposable account owned by `API_TOKEN`, for the account project |
| `ALLOW_INSECURE_HTTP` | Set to exactly `true` to explicitly allow bearer tokens over HTTP |
| `CI` | Enables CI worker limit and forbids focused tests |

Use an HTTPS deployment for authenticated tests whenever possible. The provided demo URL is plain HTTP, so tokens and account data would travel unencrypted. The framework refuses to send tokens over HTTP unless you explicitly accept that risk with `ALLOW_INSECURE_HTTP=true`. Use only disposable, authorized credentials and accounts. Never commit tokens, place them in `.env.example`, or publish reports containing sensitive data.

Example for a trusted HTTPS environment in PowerShell:

```powershell
$env:API_BASE_URL = 'https://your-trusted-api.example'
$env:API_TOKEN = '<disposable-user-token>'
npm run test:authenticated
$env:TEST_ACCOUNT_NUMBER = '<owned-disposable-account>'
npm run test:account
$env:ADMIN_API_TOKEN = '<disposable-admin-token>'
npm run test:admin
```

For the supplied HTTP demo, explicitly set `$env:ALLOW_INSECURE_HTTP = 'true'` only if you accept transmitting the token in cleartext. Remove credentials from the environment after use. Login returns a JWT according to the specification; this framework does not create users or automatically obtain tokens.

## Architecture

```text
playwright.config.ts       projects, base URL, timeouts, reporter
src/config/                validated environment settings and token policy
src/clients/               common Playwright request handling
src/services/              operations grouped by API resource
src/fixtures/              per-test request context and service instances
src/data/                  isolated public negative-test data
src/types/                 request/response models and query parameters
src/utils/                 response assertion helpers
tests/public/              live public checks and local client stub checks
tests/authenticated/       user, account collection, KYC and UPI checks
tests/admin/               administrative list checks
tests/account/             owned account, transaction history and statements
docs/                      contract inventory, coverage and limitations
.github/workflows/         public test workflow
```

A test receives services through the fixture; a resource service builds the documented path and payload; `ApiClient` sends it through Playwright's `APIRequestContext`; the test validates the returned `APIResponse`. Each credentialed test receives a fresh context which is disposed after use. The client sets a timeout, rejects unsafe non-relative paths and does not follow redirects, so bearer credentials are not forwarded through redirects. Tracing is disabled. Local stub checks validate request construction, not the remote API.

See [API coverage and implementation notes](docs/api-coverage.md) for all discovered operations, request constraints, coverage, and limitations.

## Adding an endpoint

1. Check the current OpenAPI document for the method, path, parameters, body, responses, security, and constraints; clarify undocumented behavior rather than guessing.
2. Add or extend a model in `src/types/` where useful and a resource service method using `ApiClient`. Encode path parameters; pass query parameters with `params`.
3. Add independent tests in the appropriate project using the shared fixture and assertions. Assert only supported contract behavior, with clear diagnostic messages.
4. For a state-changing scenario, use a dedicated authorized environment and unique data. Establish a reliable cleanup process before enabling it. Do not mutate accounts belonging to other users or assume cleanup exists.
5. Run `npm run typecheck` and the relevant project/test, then update the coverage notes.

## Test data and troubleshooting

Public invalid-login usernames are generated per run. Credentialed checks only read explicitly configured resources, except for UPI verification of a malformed identifier. Reports and account statements can contain personal or financial data; store reports securely, restrict CI artifact access, and do not attach actual statements or tokens.

- **500 instead of 422 on missing login fields:** a known observed API/contract discrepancy, not an assertion to relax. Check the live response and service owner.
- **Missing token or account number:** export the required variables for the selected project. `npm test` does not need them.
- **HTTP token guard:** prefer HTTPS; the explicit HTTP override is unsafe on untrusted networks.
- **401/403:** check token expiry, role, environment and ownership. Do not paste credentials into issue reports.
- **Connection/timeout errors:** check service availability, network/firewall, `API_BASE_URL` and `API_TIMEOUT_MS`.
- **Response/schema mismatch:** check the current spec and API version; many response schemas declare no required fields, so tests can only validate documented properties when present.
- **No report:** run a test first; the HTML report is overwritten by the next run. Do not run multiple Playwright commands concurrently in the same workspace if you need their reports.

## GitHub Actions

The workflow in `.github/workflows/api-tests.yml` runs `npm ci`, type-checking, and the public suite on pushes, pull requests, and manual dispatch. It uploads the HTML report even if the suite fails. The documented login discrepancy currently makes this job fail. The workflow does not use or require secrets. To run credentialed projects in your own trusted workflow, configure protected GitHub Actions secrets and an HTTPS API origin, and ensure the runner and artifact permissions are appropriate for the data.
