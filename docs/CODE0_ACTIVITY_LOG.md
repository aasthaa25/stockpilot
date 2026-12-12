# Code0-assisted development log

> **Status: empty — to be filled in by the developer.**
> This file is a template. Only record activities that were genuinely performed with the Code0
> VS Code extension specified in the assessment instructions. Do not copy in work done with other tools.

## Extension used

| Field | Value |
|---|---|
| Extension name (as listed in the assessment brief) | CodeZero AI IDE ("Code0") by Frigga Labs |
| Marketplace publisher ID (e.g. `publisher.extension`) | `frigga.code0` |
| Version installed | 2.3.2 |
| Source repository | https://github.com/frigga-cloud/code-zero |
| Verified against the assessment brief on | 2026-12-12 |

**Setup:** CodeZero Chat panel in VS Code, AI provider **Copilot** (GitHub Copilot CLI 1.0.125, signed in), agent **Code-Zero**.

## Activities (3–5)

### Activity 1 — Understanding the stock-transfer safety logic

- **Date:** 2026-12-12
- **File(s) / area:** `server/src/services/inventory.service.js`, `server/src/models/Inventory.js`
- **What I asked Code0:** "Explain how transferStock in server/src/services/inventory.service.js prevents negative stock, and what happens if the ledger write fails halfway through a transfer."
- **What Code0 did:** It browsed the repository and ran a code search (`rg` for `execute` and `decrement`) before answering. It explained that:
  - the source warehouse is debited with one conditional atomic update (`quantity >= requested` together with `$inc`), so concurrent transfers can't oversell, and the loser gets `INSUFFICIENT_STOCK`;
  - `Inventory.quantity` has `min: 0` as a final safeguard;
  - with transactions, `session.withTransaction()` rolls back both balance changes if the ledger write fails;
  - without transactions, the registered compensations run in reverse order (destination first, then source), and if a compensation itself fails, the error is logged for manual reconciliation.
- **What I kept / changed:** No code changes. I used the explanation to understand the design before writing more tests and documentation.
- **How I verified it:** I checked every line reference Code0 cited against the source (`withTransaction` in lines 25–34, the reverse compensation loop in 35–46, the conditional `$gte` decrement and `INSUFFICIENT_STOCK` in 94–107, the `TRANSFER` ledger write in 202–225, and `min: 0` in `Inventory.js`). All of them were accurate. The behaviour it described is also covered by the passing backend tests "rejects a transfer exceeding available stock and changes nothing" and "compensates both balances if the ledger write fails mid-transfer".
- **Evidence:** `docs/code0-evidence/activity1-transfer-explanation.png`

---

Template for the next activities:

### Activity N — <short title>

- **Date / time:**
- **File(s) / area:** e.g. `server/src/services/inventory.service.js`
- **What I asked Code0 to do:** (prompt or action, verbatim if possible)
- **What Code0 produced:**
- **What I kept, changed or rejected — and why:**
- **How I verified it:** (test command run + result, or manual check)
- **Evidence:** screenshot filename in `docs/code0-evidence/`, commit hash
