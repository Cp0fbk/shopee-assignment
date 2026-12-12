# Vendor Onboarding Tracker

## Problem Analysis (Before Building)

Replacing the regional Operations team's shared onboarding spreadsheet requires addressing three root operational failure modes:

1. **Manual, untrustworthy `"Last Updated"` dates hide stuck vendors:** Coordinators must remember to update dates manually, and non-stage edits can overwrite them. Vendors remain in `KYC Docs Received` or `Contract Signed` for weeks without visibility.
   - _Approach:_ Track a server-managed `stage_entered_at` timestamp per vendor and compute elapsed duration and `isStuck` (`> 7 days` in non-`Active` stages) automatically on read.
2. **In-place cell overwrites destroy auditability:** Anyone can overwrite a `Stage` cell directly, leaving no record of _who_ made the change, _when_, _from which stage_, or _why_.
   - _Approach:_ Replace direct cell edits with an authenticated stage-transition command that atomically updates current vendor state and appends an immutable `vendor_stage_history` row in the same SQLite transaction.
3. **No stage workflow rules or multi-coordinator concurrency safety:** With three coordinators working concurrently, stages can be skipped accidentally (`Contract Sent` → `Active`) or concurrent edits can silently overwrite one another.
   - _Approach:_ Enforce sequential `+1` advances and `-1` rollbacks (requiring a reason note) via a shared transition table, protected by optimistic row-version checking (`409 Conflict` on stale updates).

## Upfront Workflow & Domain Assumptions

- **Five Ordered Stages:** `Contract Sent` → `Contract Signed` → `KYC Docs Received` → `KYC Verified` → `Active`.
- **Failed KYC Review:** When Compliance rejects KYC documents, the vendor stays at `KYC Docs Received` without resetting `stage_entered_at`, ensuring long document re-upload delays are flagged as stuck.
- **Stuck Threshold Boundary:** A vendor is stuck when remaining in any non-`Active` stage for **strictly more than 7 days** (`elapsed > 7d`; exact `7.0d` is not stuck, and `Active` is never stuck).
- **Coordinator Attribution & Coverage:** Seeded coordinator accounts establish a server-side session so `changed_by` is never trusted from client payloads; any signed-in coordinator may update vendors across the shared regional queue.
- **Scope Boundaries:** Vendor creation/deletion, user registration/password management, Compliance/activation sub-systems, and external notification integrations are out of scope.
