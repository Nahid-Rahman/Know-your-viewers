# Study 2 — Phase 1 implementation plan (M1, M2, M4)

Prepared 2026-12-15. This is a **plan only**: nothing here has been
implemented. Work starts only after the project owner approves this plan.

**Scope:**

- **In this phase:** M1, M2 and M4.
- **Pending (not in this phase):** M3, M5, M6, M7, M8 and M9. Their remaining
  decisions are resolved separately.

**Constraints for all work:**

- No change to existing functionality, the UI design, research tracking, the
  security architecture or the approved experimental flow, beyond what each
  item needs.
- Vercel and Supabase free tiers only.
- **No new npm dependencies.** Everything uses the existing Next.js, Prisma,
  zod and shadcn components.
- Work happens on `study-revision-v2` and is tested on the **local** embedded
  Postgres (`npm run localdb`; the tests refuse any non-local database).
- No commit, push, deployment, production migration or data deletion without
  separate approval (see §5).

---

## M1 — Configurable reward amount

**Goal:** set the per-winner bKash amount in the panel (decision 5.1), instead
of relying on the DB default of 100.

### Current behaviour

- `draw_winners.amountBdt Int @default(100)`. `runDraw` never sets it, so
  every winner is recorded as BDT 100.
- The "Final winner count" decision stores `{ winnerCount }` only.
- The admin text (`policy.ts:61`) hard-codes "BDT 100" and "10 or 20".

### Changes

| File | Change |
|---|---|
| `src/lib/study/policy.ts` | The WINNER_COUNT value becomes `{ winnerCount, amountBdt }`. Add `approvedRewardAmount(records)`, which returns a positive integer or `null` and never a default. Reword the description, removing "BDT 100" and "10 or 20", to: "Number of winners and the bKash amount each winner receives." Title shown in the panel: "Final winner count and reward amount". The internal key stays `WINNER_COUNT`. |
| `src/lib/actions/study-admin.ts` | The zod schema for WINNER_COUNT gets `amountBdt: z.number().int().min(1).max(100000)`. Approving now needs both values; the existing "fill in the value before approving" rule applies. |
| `src/features/study-admin/policy-editor.tsx` | A second number input, "Amount per winner (BDT, as received)", next to the winner-count input, in the same style. |
| `src/lib/study/draw.ts` | `drawPreflight` returns `amountBdt`. **Live draw:** if no approved amount, add a problem ("The reward amount has not been decided"), which blocks the draw like the missing count does. **Test draw:** the amount is typed in, like the test winner count. `runDraw` writes `amountBdt` on every `DrawWinner` row and adds the amount to the audit detail and the draw's `method` text. |
| `src/features/study-admin/draw-forms.tsx` | Live: show "Approved amount: BDT X" next to the approved winner count. Test: one extra number input for the amount. |
| `src/app/researcher/experiments/[id]/draw/page.tsx` | Show the amount in the preflight summary. The winners table and the reward-administration export already show `amountBdt`, so they need no change. |

### Points to note

- **Migration:** none. The column exists, and the DB default stays as it is
  but is never relied on.
- **Already-finalized draws keep their recorded amounts.** Changing the
  decision afterwards changes nothing; written procedure 6.2 applies.
- **Production:** there are no policy records yet, so nothing needs migrating.

### Tests

- Unit (`tests/unit/pure.test.ts` or a new file): `approvedRewardAmount`
  returns `null` when the record is pending, missing or invalid, and the
  number when approved.
- Integration (`tests/integration/admin.test.ts`):
  - A live preflight reports the problem when the amount is missing, and the
    live draw is refused.
  - With an approved count and amount, every winner row has the approved
    amount.
  - A test draw records the typed amount.
  - Changing the decision after finalization does not change the existing
    winners.
  - The existing 19 draw tests still pass. One existing test asserts there is
    "no default of 10 or 20"; it is extended, not weakened.

### Acceptance criteria

- The amount is entered and approved in the panel, with no code change and no
  DB edit.
- A live draw cannot run without an approved amount.
- Every winner row and the reward-administration export show the approved
  amount.
- No hard-coded "BDT 100" / "10 or 20" in the admin text.

---

## M2 — "Remove identifiable data" action

**Goal:** one audited researcher action that promptly removes a submission's
identifiable personal data for an approved reason (decisions 9.2 and F7
"prompt deletion", plus F10 for decliners). It keeps only what anonymous
aggregates need.

### Reasons and eligibility guards (all enforced on the server)

| Reason | Allowed when | Extra effect |
|---|---|---|
| `UNDER_18` | `ageGroup = BELOW_18`; **or** a researcher records that an 18+ entrant was confirmed under 18 (a note is required) | For a confirmed minor, also sets the draw exclusion with a note (allowed under F3a), unless a finalized draw exists. If they are a winner, follow procedure 6.2 (void and redraw). |
| `UNREACHABLE` | Follow-up status is `UNREACHABLE` **and** a finalized draw of the same mode (live/test) exists **and** the entry is not a winner whose payout is `PENDING` or `PAID`. A winner whose payout is closed as `FAILED` or `UNREACHABLE` may be processed. | — |
| `DECLINED` | The current `WEBSITE_DATA_USE` is `DECLINED` or `WITHDRAWN` **and** the same draw/payout guard as `UNREACHABLE` applies, so a possible prize claim is never destroyed (F3). | — |

Further guards:

- Every request is refused if the data was already removed (no-op).
- A request must give a reason (from the list above) and a note of at least
  10 characters.

### What is removed

All in one transaction:

- `submission_contacts`:
  - `encryptedName`, `encryptedPhone` and `phoneTail` are set to null, and
    `phonePurgedAt` is set;
  - `encryptedEmail`, `encryptedIgn`, `encryptedSocial`, `encryptedDiscord`
    and `encryptedFacebook` are set to null, and `optionalPurgedAt` is set.
- Free-text notes that may contain personal details:
  `submission_follow_ups.notes` and `submission_contact_attempts.note` are
  set to null. Statuses and timestamps are kept.
- Support requests linked by this response code: the same fields the
  retention run already clears (contact, message, nickname, encrypted
  variants; `purgedAt` is set).

### What is kept (needed for aggregates, the draw record and auditing)

- The submission row: age group, Yes/No disclosure flags, status, times and
  visit link.
- `phoneHash`: a keyed, non-reversible hash used only for duplicate
  detection. It is removed by the final retention deletion (thesis + 90 days).
- Events, visits and spins are **not touched**. Events stay governed by the
  existing decline purge and the pending M3; M2 does not change the aggregates.
- Any `DrawWinner` row, so the draw history stays intact.

### Access control (existing architecture, nothing new)

- **Server action:** `run(..., [ADMIN])`, which requires the RESEARCHER role.
- **Experiment access:** `getAccessibleSubmission(actor, id, "contact")`. Only
  the campaign owner or a RESEARCHER collaborator passes. VIEWER
  collaborators, streamer accounts and other researchers are refused with
  the same generic "Not found or not permitted".
- **UI:** the section is only rendered when `canContact` is true (the
  existing flag). The server check stands on its own.

### Audit trail

- `audit(tx, …)` writes `IDENTIFIABLE_DATA_REMOVED` with detail
  `{ reason, note, fieldsRemoved: [field names only], notesCleared: n, supportRequestsPurged: n }`.
- **Never any values** (the existing audit rule).
- The submission detail page already lists audit entries per submission.

### Deletion safeguards

1. **Preview first (dry run):** the panel shows which fields hold data, how
   many notes and support requests are affected, and which guard applies,
   before anything is deleted. This follows the pattern of the existing
   `purgeResearchData(…, { dryRun })`.
2. **Typed confirmation:** the researcher must type the entry's response code,
   for example `LD-ABCD-EFGH`, to confirm. This uses the existing
   `ConfirmDeleteButton` pattern.
3. **Single transaction:** either everything is removed or nothing is.
4. **Irreversible, and backups:** removed values cannot be restored by the
   app. Values in earlier backups remain until those backups are deleted
   under the retention procedure. The panel text says so.
5. **No bulk mode** in this phase. One submission at a time keeps every
   deletion deliberate.

### Affected files

- `src/lib/study/submission-admin.ts`: new `removeIdentifiableData(actor, submissionId, { reason, note, dryRun })`.
- `src/lib/actions/study-admin.ts`: `removeIdentifiableDataAction`.
- `src/features/study-admin/submission-forms.tsx`: a `RemoveIdentifiableDataForm` with a reason select (only applicable reasons enabled), the note, the preview, and the typed confirmation.
- `src/app/researcher/submissions/[id]/page.tsx`: a new "Remove identifiable data" block in the existing Research status section. After removal it shows "Identifiable data removed on <date> (reason)".

**Migration:** none. The reason and note live in the audit log; the
`phonePurgedAt` and `optionalPurgedAt` timestamps already exist.

### Tests (`tests/integration/admin.test.ts`)

- **Access:**
  - A VIEWER collaborator, a streamer and another researcher are refused.
  - The owner and a RESEARCHER collaborator are allowed.
- **Guards:**
  - UNDER_18 is refused for an 18+ entry without the "confirmed minor" note.
  - UNREACHABLE is refused before a finalized draw, and refused for a winner
    whose payout is `PENDING`.
  - DECLINED is refused unless website consent is declined or withdrawn.
  - A second run on the same entry is refused.
- **Dry run:** it changes nothing, and its counts match what the real run
  removes.
- **Result:**
  - All contact columns and notes are null, linked support requests are
    purged, and events, visits, spins, flags and the `DrawWinner` row are
    unchanged.
  - The aggregate counts are the same before and after.
- **Audit:** exactly one `IDENTIFIABLE_DATA_REMOVED` entry, containing field
  names but no values.
- **Follow-on effects:**
  - The contact reveal and the operational/reward exports show the data as
    removed, without an error.
  - The draw eligibility of a non-winner is unchanged, except for a
    confirmed minor's documented draw exclusion.

### Acceptance criteria

- Only the campaign owner or a RESEARCHER collaborator can run it, only for
  the three approved reasons under their guards, and only after a preview
  and a typed confirmation.
- Afterwards, no identifiable value for that entry remains in the live
  database, while every aggregate statistic is unchanged.
- Every removal is in the audit log with its reason and note, and no values.
- A pending prize claim can never be destroyed.

---

## M4 — Separate linkage consent and consent-based exports

**Goal:** implement decisions 11.1 and 11.2.

- Four independent consents.
- Interview data usable without website consent.
- Linked (combined) individual-level data only when website, interview
  answers AND linkage are all granted.
- No common identifier otherwise.
- Withdrawal enforced.

### Database migration (additive, one statement)

`prisma/migrations/2026MMDD000000_linkage_permission/migration.sql`:

```sql
ALTER TYPE "PermissionType" ADD VALUE 'LINKAGE';
```

In `prisma/schema.prisma`, the `PermissionType` enum gets `LINKAGE`.

- No table or data change.
- The existing rows keep their values.
- RLS is unaffected (no new table).

### Code changes

| File | Change |
|---|---|
| `src/lib/study/permissions.ts` | `PERMISSION_TYPES` adds `"LINKAGE"`, and `currentPermissions` defaults it to `PENDING`. The "latest row per type" rule is unchanged, so withdrawal works the same way for every type. |
| `src/lib/study/submission-admin.ts` (`recordPermission`) | No logic change: it already records one type per call and never copies it to other types. LINKAGE automatically gets the notice-version requirement and the "only a granted permission can be withdrawn" rule. |
| `src/features/study-admin/submission-forms.tsx` (`PermissionForm`) | One more option: "Link website data and interview answers". |
| `src/app/researcher/submissions/[id]/page.tsx` | A fourth badge, "Data linkage". The help text notes that linkage is asked at the end of the interview. |
| `src/lib/study/exports.ts` | Export rules below. |

### Export rules (`exports.ts`)

- **`research-submissions` (website data):** unchanged. It still requires
  website consent granted, and the other existing rules (no test entries,
  canonical only, not under-18, not excluded, not purged).
  - `study_id` stays the submission id.
- **`research-interviews` (interview answers):**
  - **Inclusion:**
    - It uses its own base filter: live (not test), canonical, not under-18,
      not manually excluded, **and the current `INTERVIEW_ANSWERS_USE` =
      GRANTED**.
    - It **no longer** requires website consent, and is **not** blocked by a
      website-data purge (that purge concerns website data only).
  - **Columns:**
    - `interview_id` is always present.
    - `study_id` is filled **only** when the current `WEBSITE_DATA_USE`,
      `INTERVIEW_ANSWERS_USE` and `LINKAGE` are all GRANTED and the website
      data is not purged. Otherwise it is empty.
    - A `linked` (yes/no) column makes the state explicit.
    - There are no submission timestamps or session columns, so rows without
      linkage cannot be joined to the website export by other means.
- **`operational-followup`:** add a `data_linkage` status column next to the
  existing three, so the caller can see what is recorded.
- **Withdrawal:** exports always use the current (latest) status, so the next
  export applies a withdrawal automatically. Previously downloaded files are
  covered by a written procedure: after a withdrawal, delete or regenerate
  local copies of earlier exports. This is added to the register's written
  procedures.
- **Reward:** the draw never reads permissions; that is unchanged, and the
  existing test continues to guard it.

### Tests

- **Unit:**
  - `currentPermissions` includes LINKAGE (PENDING by default).
  - The latest-row rule holds for LINKAGE.
- **Integration (new consent matrix test):**

  | Website | Interview answers | Linkage | Website export | Interview export | `study_id` in interview export |
  |---|---|---|---|---|---|
  | G | G | G | yes | yes | yes, equal to the website `study_id` |
  | G | G | P / D | yes | yes | empty |
  | D | G | G | no | yes | empty |
  | G | D | G | yes | no | — |
  | G | G | G, then W | yes | yes | empty after withdrawal |
  | G | G, then W | G | yes | no | — |

  (G = granted, P = pending, D = declined, W = withdrawn.)

- **Integration, other cases:**
  - Under-18, duplicate and test entries never appear in the interview
    export.
  - Recording one type never creates rows of another type.
  - Withdrawing LINKAGE without a prior grant is refused.
  - Draw eligibility is identical across all the combinations above.
- **Migration:** apply it on the local database from a clean reset (the test
  setup does this) and confirm that existing permission rows are still read
  correctly.

### Acceptance criteria

- The four consents are recorded and shown separately, and none implies
  another.
- Interview answers are exportable with interview-answers consent alone.
- The two research exports share an identifier **only** for entries with all
  three of website, interview answers and linkage granted.
- A withdrawal takes effect in the next export.
- Reward eligibility is unaffected by any consent.

---

## Implementation order and process (after approval)

1. **M1:** lowest risk, no migration.
2. **M2:** no migration.
3. **M4:** the only migration.

For each item:

1. Implement it.
2. Run the full local check: `npm test`, `npm run typecheck`, `npm run lint`,
   `npm run build`.
3. Report the results to the owner.

Commit, push, merge to `main` (deployment) and the production migration are
**separate approvals**. The production migration procedure (for M4):

1. Back up (`npm run backup` + a Supabase dashboard export).
2. `prisma migrate status`: only the new migration is pending.
3. `prisma migrate deploy`.
4. Check the Security Advisor.
5. Verify the app.

This must happen before the content freeze (F13).

**Free-tier impact:** none. There is no new service, no new table (except the
pending M3), and no meaningful extra storage or function time.

---

## §4 — Urgent security task: credential rotation

**Status:** urgent. It is done in the Supabase and Vercel dashboards by the
owner, with guidance. It does not depend on M1, M2 or M4.

**What is exposed or to rotate:**

- the database password, used in `DATABASE_URL` and `DIRECT_URL`;
- the Supabase service-role key, used server-side only by
  `src/lib/supabase/admin.ts` → `src/lib/actions/streamers.ts` to create
  streamer auth accounts.

### Steps (they cause a short outage of the idle site until the redeploy finishes)

1. **Database password:** Supabase → Project Settings → Database → reset the
   password. Then update `DATABASE_URL` (pooled, port 6543) and `DIRECT_URL`
   (port 5432) in Vercel (Production) and in the local `.env`.
2. **Service-role key:**
   - If the project uses the new API keys: create a new **secret** key,
     update `SUPABASE_SERVICE_ROLE_KEY` in Vercel and `.env`, then revoke the
     old one.
   - If it uses the legacy JWT keys: rotating the JWT secret **also changes
     the anon key**. Update `NEXT_PUBLIC_SUPABASE_ANON_KEY` as well, and
     expect all researcher logins to be signed out.
3. **Redeploy** production on Vercel so it picks up the new variables. This
   is a deployment and is done only when the owner approves it.
4. **Verify:**
   - the site loads;
   - a researcher can log in;
   - creating a streamer account works (service-role path);
   - `prisma migrate status` works with the new `DIRECT_URL`.
5. Record the rotation date in the register. Do not paste the new values
   anywhere, including chats.

### `CONTACT_ENCRYPTION_KEY`: impact check before any rotation

This one key is used for:

- AES-256-GCM encryption of every contact value (`submission_contacts`,
  `support_requests`, legacy `participant_contacts`);
- the HKDF-derived phone-match HMAC (`phoneHash`, duplicate detection);
- rate-limit hashing.

There is no key versioning or re-encryption tool.

Production today (read-only check):

| Encrypted with the key | Rows | Effect of rotating without re-encryption |
|---|---|---|
| `submission_contacts` (test) | 4 | Unreadable; removed at the test cleanup anyway |
| `support_requests` with encrypted fields | 1 | Unreadable |
| Legacy `participant_contacts` | **26** | **Unreadable**; ownership and status to be decided (register: F14 correction) |
| `submissions.phoneHash` | 4 (test) | A returning phone would no longer match, so duplicate detection breaks across the rotation |
| Rate-limit buckets | 131 | Harmless; the counters reset |

**Recommendation:**

- Rotate `CONTACT_ENCRYPTION_KEY` only if it was actually exposed, and only:
  1. **after** the legacy data decision and the final test cleanup;
  2. **before** the first live entry;
  3. when a read-only check confirms that no encrypted rows remain that are
     still needed.
- At that point the impact is zero and no re-encryption tool is needed.
- Never rotate it after live collection has started.
