# SmartBroker System Logic Audit, QA, and Security Review

**Audit date:** 7 December 2026  
**Scope:** Source-code review and automated verification in the supplied workspace. No production database, customer records, or deployed Firebase project was accessed.

## Executive assessment

SmartBroker has a working React/Vite interface, an Express API, Firebase Authentication, and a Prisma/PostgreSQL persistence layer. The focused automated checks now pass, including authenticated API integration tests against an isolated, temporary PostgreSQL database.

**Deployment readiness: not ready for production use with sensitive brokerage data.** Firebase ID-token verification is in place for record APIs, but the API does not enforce roles or record-level permissions. Any signed-in account can read and mutate the supported shared record collections. Firestore rules were tightened in source but not deployed or checked with the Firebase emulator. These are release blockers. The UI’s role and permission settings do not close the server-side authorization gap.

The financial and workflow fixes in this audit improve validation and consistency, but the current generic JSON record store does not provide the relational integrity, transaction history, or atomic multi-step operations needed to treat payments, renewals, or claims as a production ledger.

## Architecture and module inventory

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Recharts, and Lucide icons.
- **Backend:** Express in `server.ts`; Prisma client and PostgreSQL persistence.
- **Authentication:** Firebase Authentication in the browser; Firebase Admin verifies bearer ID tokens in server routes.
- **Persistence:** A single Prisma `AppRecord` table keyed by collection and ID, with JSON payloads. There are no typed relational tables or foreign keys for brokerage entities.
- **Legacy data:** Firestore rules and an authenticated import endpoint support legacy record reads/imports. Normal record CRUD writes PostgreSQL.
- **Enabled top-level views:** Dashboard, Clients, Policies, Claims, Reminders, Documents, Settings, Reports, and profile/support surfaces.
- **Visible support surfaces:** Reminders and Feedback in the floating support widget.
- **Disabled/incomplete areas:** Accounts/transactions and Marketing/prospecting are commented out or excluded from active routes/collections. PaymentTransaction state and its database collection are commented out. Do not treat those views or type definitions as working ledger features.

## Business logic and data integrity findings

### Client and insurer records

- Clients, insurers, settings, policies, and claims are JSON records without database foreign keys or field schemas. Application-level references can become stale or inconsistent through imports or record updates.
- New policy creation now validates that a client exists, the insurer is active, the premium and coverage are positive, NIC is in range, and the effective/expiration dates are valid and ordered. New policies filter out inactive insurers, risk types, branches, and officers.
- Client duplicate detection, complete client field validation, and an audit trail for edits/status changes were not established by this audit. Existing client upload/import flows were not exercised end to end.

### Policies, premiums, and commission figures

- The policy-entry calculation is now centralized in `src/utils/insuranceCalculations.ts` and reused for the saved receipt, avoiding the prior mismatch where the receipt omitted VAT. It follows the existing UI rules: subtract NIC, extract inclusive VAT from the pre-VAT remainder, calculate brokerage from the post-VAT premium, calculate withholding on brokerage, and derive net amounts. **This records the application’s current rule; it does not verify that the rule matches applicable tax or insurance regulations.**
- Premium balance calculations now prefer an explicit `paidAmount`, clamp collected value to the policy premium, and derive outstanding balance consistently. A 50% fallback remains only for legacy “Part Payment” records that do not contain an amount. New payment status/amount entries validate against each other.
- Policy and claim identifiers now use UUIDs rather than a timestamp suffix. Displayed policy/claim numbers are still generated in a limited random range; the API checks duplicates, but the check-and-write is not atomic and can race under concurrent requests.
- Policy create requests validate references, dates, amounts, and duplicate policy numbers; claim create requests validate duplicate claim numbers, client-policy association, policy payment, loss date, claimed amount, and coverage limit. Updates do not apply the same complete business validation, imports intentionally bypass these business checks, and unique-number checks are application scans rather than database constraints.
- Commission figures are derived from policy premium amounts and configured brokerage rates, with collected/outstanding premium amounts used as the basis in some views. The business definition and payment semantics for commission were not independently specified. Dashboard trend charts contain hard-coded sample proportions rather than dated transactions, so they are not historical financial reports.
- Payments, allocations, references, reversals/refunds, insurer settlements, and commission receipts are not backed by a durable transaction ledger in the active schema. The Accounts module is disabled. End-to-end payment and commission reconciliation cannot be certified.

### Claims and renewals

- New claim creation no longer silently substitutes a first client or policy when a selected reference is stale. It validates that the policy belongs to the client, has a recorded payment, covers the loss date, and has sufficient coverage for the claim amount.
- The claim UI previously logged delivery as complete despite there being no configured email/SMS provider. The new-claim activity and success text now avoid claiming that an alert was sent. Other claim-stage notification code still models notification events without a real delivery adapter; notification delivery and claim-status transition rules need a product-level implementation and tests.
- Renewal reminders are stored as records and exposed to the support widget, but no atomic renewal workflow/history was found. Creation of a policy and its reminder uses two separate writes; failure after the first write can leave a partial workflow.

### Documents and support

- The Documents UI had no file input or storage service but generated a PDF filename, file size, random hash, AES-256/HSM claims, and a simulated download. This has been corrected to save metadata only, label the record accordingly, and state that file upload/encrypted storage are not configured. Empty document text is now rejected by the API rather than replaced with a sample policy.
- The Gemini routes now require Firebase authentication, return 503 when no API key is configured, and no longer return fabricated example extraction results. The reminder and document clients send Firebase ID tokens. There is no API rate limit or per-user quota, so authenticated users can still consume the configured AI quota.
- Feedback/reminder endpoints use authenticated access, but authorization is not scoped to a user, tenant, or role.

## Security findings

### High — no server-side role/permission enforcement

The record endpoints verify that a Firebase ID token is valid, then return all supported records or allow CRUD for any supported collection. They do not resolve the Firebase UID to an active team account, check role permissions, or scope records to an organization. The frontend’s settings permission check is not an API security boundary. `INITIAL_USERS` is empty, and the UI preserves access for signed-in accounts without a matching local team record. Until this is deliberately designed and enforced server-side, every authenticated user must be treated as having broad access to client, policy, claim, user, and settings records.

### High — Firestore policy is not deployed or emulator-verified

`firestore.rules` now denies client writes and allows authenticated reads only for the supported legacy collections. That is safer than the former unrestricted rule, but it still allows any authenticated user to read every document in those collections, and deployment state is unknown. The rules were not deployed and no Firebase emulator/CLI configuration was available, so this source change is not proof of production protection.

### Medium — shared records and financial operations lack isolation/atomicity

The generic store has no tenant boundary, typed constraints, or multi-step transactions. Duplicate number checks use read-then-write scans and can race. A policy plus reminder, or a claim plus related notifications, can partially succeed. Concurrent financial updates and duplicate payment submission protection were not verified because the active payment ledger is absent.

### Medium — authenticated AI quota exposure

AI endpoints now require authentication and reject missing configuration instead of fabricating success. No rate limiting, request-cost limit, or per-user quota was found. A compromised signed-in account can still generate provider cost.

### Other security notes

- API JSON bodies allow up to 10 MB; request size is bounded, but general rate limiting and abuse controls were not found.
- Authentication failure is handled as 401 for invalid/expired tokens and 503 for verification service errors.
- No credential values were copied into this report. The default application database was not contacted.

## Automated testing and verification

### Tests added

- Unit tests for accounting number parsing/formatting, premium calculations, payment-status amounts, record IDs, and policy/claim workflow validation.
- API integration tests for Firebase token handling, record import validation/idempotence, ID consistency, CRUD behavior, policy and claim validation, and support endpoints.
- Vitest configuration and `test`, `test:watch`, and `test:integration` scripts.

### Final run

The final run used a dedicated PostgreSQL database named `brokersoft_audit_test` in a temporary cluster under `/private/tmp`; repository migrations were applied to that database only. API test data uses audit-prefixed IDs and is cleaned by the test suite.

| Check | Result |
|---|---:|
| Automated tests | **28 passed / 28 total** |
| Test files | **6 passed / 6 total** |
| Failed tests | **0** |
| Skipped tests | **0** |
| Coverage | **Not measured** |
| TypeScript check (`npm run lint`) | **Passed** |
| Production build (`npm run build`) | **Passed with warnings** |

The final configured run had no failing or skipped tests. An intermediate `npm test` without `SMARTBROKER_TEST_DATABASE_URL` exited during integration-suite setup (the suite correctly refused to guess a database); it was rerun successfully with the dedicated audit database shown below. The initial project baseline had no test files before this audit added the suite.

Commands:

```sh
npm run lint
SMARTBROKER_TEST_DATABASE_URL='postgresql://<local-user>@127.0.0.1:<test-port>/brokersoft_audit_test?schema=public' npm test
npm run build
```

Run integration tests only with a dedicated database whose name contains `test` or `audit`; the test suite refuses other database names. Do not point it at the application or production database.

### Test limitations

- No Playwright end-to-end/browser workflow was run. Although Playwright is installed, there is no configured browser test suite or seeded Firebase test identity in this workspace.
- The 28 tests cover utility/business validation and authenticated API behavior. They do not provide broad React component tests, Firebase rules tests, role-permission tests, concurrency tests, or complete client→policy→payment→commission→claim journeys.
- Coverage percentage was not measured.
- Firebase Admin token verification was exercised through an injected test verifier, not against a live Firebase project. The Gemini provider and SMS/email providers were not called.
- No live production data, Firebase deployment, actual uploads, mobile/browser layouts, or external service configuration was available for verification.

## Findings fixed in this audit

- Added Firebase token middleware for record, support, Gemini, and reminder-send APIs; exposed a testable record router.
- Replaced unrestricted Firestore client rules in source with authenticated legacy reads and denied client writes.
- Removed fabricated Gemini success responses and sample-document fallbacks; added an input requirement.
- Added API validation for new policies and claims, association/coverage checks, duplicate number checks, and record-ID consistency.
- Added shared premium breakdown and payment balance helpers and corrected dependent dashboard, policies, settings, and Accounts calculations to use explicit amounts where available.
- Replaced collision-prone generated record IDs with UUIDs.
- Tightened accounting-number parsing and added business-logic/API tests.
- Made policy/claim forms wait for persistence before showing completion or navigating away.
- Corrected document metadata UI that claimed unimplemented upload, encryption, hashing, and download capabilities.
- Removed claim creation copy/activity that falsely stated notifications were delivered.

## Outstanding issues and recommendations

1. **Block release until authorization is designed and enforced server-side.** Resolve Firebase UID to an active user, enforce module/action permissions on every API route, scope records by broker/tenant, and cover both allow and deny cases in API integration tests. Decide explicitly how first-user/bootstrap access works; do not infer authorization from a valid login.
2. Deploy and emulator-test Firestore rules, including whether legacy data needs per-user/tenant read restrictions. Confirm the deployed ruleset rather than assuming the source file is live.
3. Move policies, claims, users, payments, and settings to validated relational models or add equivalent constraints; enforce unique policy/claim numbers in the database.
4. Add transactions/idempotency for policy-plus-reminder creation, claims and notifications, payment entry, commission settlement, and renewals. Store immutable payment events with amount, method, reference, date, actor, and reversal linkage.
5. Define and document commission, VAT, NIC, withholding, payment allocation, claim eligibility, and status-transition rules with the business owner/accounting authority. Reconcile dashboard/report figures to persisted events; replace sample trend data.
6. Implement or remove UI claims for actual document upload, encrypted storage, hashing, download, OCR provenance, and outbound messaging. Current document records are metadata only.
7. Add rate limiting and per-user quotas for AI routes, request/response schema validation, observability, and abuse protections.
8. Add a seeded Firebase emulator/browser environment and Playwright flows for client→policy, policy payments, renewal, claim, role denial, and failure recovery. Include duplicate/concurrent payment and partial-write cases.
9. Split the 2.14 MB minified frontend entry bundle and resolve the CJS `import.meta` build warning. These did not fail the build, but can affect load time and server path resolution.
10. Remove `// @ts-nocheck` from broad application code incrementally and enable stronger type/schema validation for persisted JSON records.

## Files changed or added

- `firestore.rules`, `server.ts`, `package.json`, `package-lock.json`, `vitest.config.ts`
- `src/App.tsx`, `src/api/auth.ts`, `src/api/recordRoutes.ts`, `src/recordCollections.ts`, `src/types.ts`
- `src/components/AccountsView.tsx`, `DashboardView.tsx`, `DocumentsView.tsx`, `NewClaimView.tsx`, `NewPolicyView.tsx`, `PoliciesView.tsx`, `RemindersView.tsx`, `SettingsView.tsx`
- `src/utils/formatUtils.ts`, `insuranceCalculations.ts`, `policyFinancials.ts`, `recordIds.ts`, `workflowValidation.ts`
- `tests/api/recordRoutes.integration.test.ts`, `tests/unit/formatUtils.test.ts`, `insuranceCalculations.test.ts`, `policyFinancials.test.ts`, `recordIds.test.ts`, `workflowValidation.test.ts`
- `docs/SMARTBROKER_SYSTEM_AUDIT_REPORT.md`

