# Study 2 — Consolidated readiness plan (Findings 1–15)

Prepared 2026-12-15 from `docs/STUDY2_AUDIT_REGISTER.md`. That register holds
the full evidence and wording behind each item.

**Status of this document:**

- Planning only. No item here is implemented, unless it is marked **DONE**.
- Nothing starts without the project owner's explicit approval.
- Supervisor agreement is recorded as reported by the project owner. It is
  **not** institutional ethics clearance.
- Already-implemented functionality is kept as it is. Only necessary changes
  are listed.

**Source of each decision:**

- **[SV]**: supervisor feedback, as reported by the owner.
- **[OW]**: the project owner's decision.
- **[REC]**: a technical recommendation the owner accepted.

---

## 1. Final decision register

| # | Topic | Decision | State |
|---|---|---|---|
| F1 | Reward odds | **DONE 2026-12-14:** the production TEST session (publicly showing test-only wording) was closed; no records were deleted. Weighted draw: standard 1.00, qualifying disclosure 1.15 [SV provisional, OW]. Not to be implemented until the qualifying fields, exact calculation, participant wording and ethics are confirmed. | Provisional |
| F2a | Name field | Stays required, for addressing and identity confirmation on the phone [OW]. Encrypted; never in the research export; deleted with the phone; its purpose stated in the notice/protocol. | Decided |
| F2b | Facebook field | Stays optional; not removed [OW]. A candidate qualifying field, pending ethics [SV/OW]. The actual value is never in the research export; only a Yes/No status is used, with consent. Optional values are not kept longer than needed. No new fields. | Decided; incentive part pending |
| F2c | Verification | Primary: name + phone + response code. Optional info is supplementary, used only if it was given. No unnecessary social-profile investigation. There is an alternative route for winners who gave no optional info. Website wording must match this [OW]. | Decided |
| F3a | Draw exclusion | Allowed only for: test entry, duplicate, under-18, or a documented fraudulent/invalid entry. Never for: a consent decline, no interview, a withdrawal, or being unreachable [OW]. | Decided (procedure) |
| F3b | Future weighted draw | Binding: consent, interviews and retention deletions never change an established eligibility or chance. The weight is fixed at submission from the Yes/No flags. Reward-administration data is kept separate from research data [OW]. | Decided (conditional) |
| F4 | Wheel presentation | The predetermined bKash landing is agreed [SV]. The existing items are preserved [OW]. Streamer rewards only with the streamer's agreement; the distribution ratio is decided separately [SV]. Debrief by phone only (Option A) [SV]. The ethical concerns (M1–M4, W3, W4, I1) are recorded. **The live blocker stays** until the misleading claims are resolved. | Partly pending |
| F5 | Amount / count / odds | The amount is configurable from the panel (on approval); its value is not final [OW]. The count is set manually from the pre-published rules; no automatic calculation (Option A) [OW]. Shortfall: pending [SV guideline]. Odds: the provisional 1.00/1.15 [OW]. | Partly pending |
| F6 | Draw mechanics | 19/19 draw tests pass. Shortfall pending. The winner count is locked by a written procedure (Option B) [OW]. A production end-to-end test is approved for the final phase [OW]. | Decided |
| F7 | Under-18 | Keep the current flow and the "Below 18" option; no age popup (data-reliability reason) [OW]. Excluded from the draw and from individual-level research; prompt deletion of identifiable data; no follow-up; aggregate statistics only; no misleading confirmation [OW]. | **Open (ethics)** |
| F8 | Non-submitters | Modified Option B [OW]: keep the tracking; aggregate use only; no individual-level analysis or linkage; never call pseudonymous data "anonymous"; no unnecessary identifiers. Retention: until 90 days after **thesis submission** [SV/OW], then delete raw/visit/identifier data and keep the anonymous aggregates. The cookie and tracking notice is approved [OW]. | Decided; ethics verification pending |
| F9 | Unreachable | Rule: 3 calls in 7 days, on different days and times. A common "Remove identifiable data" action (design approved). Unreachable winner: pending with F5.3; the interim rule is 14 days of contact attempts [OW]. | Decided; winner part pending |
| F10 | Decline vs aggregates | Option B [OW, per SV]: decliners count only in consistent anonymous aggregates; their individual data is deleted; no disclosure analysis or linkage; reward unaffected; the phone script says so. | Decided; ethics pending |
| F11 | Consent | A 4th consent type, LINKAGE [OW]. Combined analysis only with website + interview answers + linkage all granted. Interview data is usable without website consent. No common id without linkage. Withdrawal is enforced. Timing: interview-proceed before the interview; answers and linkage at the end [OW]. | Decided |
| F12 | Collection window | 21/21 closure tests pass. Written procedure: record the start, record the end, close manually 2 h later. No auto-safety [OW]. A late close means post-deadline data is excluded from the main analysis [OW]. | Decided |
| F13 | Wording versions | Procedure only: finalize everything before the start; freeze during collection; record the final wording and deploy commit; document any unavoidable change [OW]. | Closed |
| F14 | Test data | The cleanup procedure is approved. Delete all test sessions and their data at final cleanup (Option B). Accounts `dummy.*.qa.*` are confirmed as the owner's test accounts; **DONE 2026-12-15:** unbanned, role kept PARTICIPANT, to be deleted at cleanup. No test submissions during live [OW]. | Decided |
| F15 | Leaked-password protection | Not Required (free tier). Moved to the pre-launch checklist [OW]. | Closed |

---

## 2. Required website modifications

Only the necessary ones. Each needs approval before work starts.

| ID | Modification | From | Status | Needed before |
|---|---|---|---|---|
| **M1** | Reward amount configurable in the panel: the amount is stored with the winner-count decision and the draw copies it to each winner. Remove the hard-coded "BDT 100" / "10 or 20" admin text. | F5.1 | Approved in principle | First live draw |
| **M2** | Common audited **"Remove identifiable data"** action, with reason Under-18 / Unreachable / Declined. It deletes the name, phone and optional values and keeps the submission row and Yes/No flags. Unreachable: only after the draw is finalized, and not for an unpaid winner. | F9.2, F7, F10 | Design approved | Live |
| **M3** | **Decline purge keeps the aggregates consistent:** before the individual rows are deleted, the decliner's funnel stages are added to an anonymous per-session counter. The dashboard, funnel and aggregate export use the same rule. | F10 | Option B approved; ethics pending | Live |
| **M4** | **LINKAGE consent type.** The interview export no longer depends on website consent. `study_id` appears only with website + interview answers + linkage granted. Withdrawal is enforced. The panel consent form and detail page are updated. | F11 | Approved | Live |
| **M5** | **Under-18 handling within the current flow:** a truthful confirmation for "Below 18" (required by the owner's decision). Recommended with it: discard under-18 contact data at receipt (no name/phone/optional values/phone hash stored). The M2 action covers a minor discovered later. | F7 | Confirmation required; discard-at-receipt awaits approval and ethics | Live |
| **M6** | **Participant-facing content** (mostly CMS/session config, plus a few code strings): prize-pool wording; a clarification that items are display-only; a "not a win" line; amount, winner-count rule and campaign scope; under-18 rule (per the ethics outcome); verification wording (F2c); the collection notice (cookie, tracking, data types, purpose, retention). A new LIVE session config with a clean FAQ. | F4, F5c, F7, F8.3, F2c | Blocked on pending decisions | Live |
| **M7** | Retention run extended to visits, browser visitors, spins and rate-limit rows, for the date-based deletion at thesis + 90 days. | F8.2 | Decided in principle | Deletion date (not launch) |
| M8 | Weighted draw (1.00/1.15) plus truthful incentive wording. | F1, F5.4 | **Conditional** on approval | Only if approved |
| M9 | Shortfall draw: eligible entries only, no duplicates, no failure. | F5.3, F6.1 | **Conditional** on the SV guideline | First live draw |

**Not changed (already implemented and verified):**

- server-side closure;
- idempotent submissions and refresh handling;
- duplicate detection;
- consent-independent draw eligibility;
- encryption of contact data;
- research/aggregate export separation;
- RLS and revoked public access;
- audit logging;
- no third-party analytics.

---

## 3. Pending decisions

| ID | Decision | Owner |
|---|---|---|
| P1 | Incentive: qualifying optional fields (including Facebook), exact calculation, participant wording, ethical suitability. | Supervisor + Ethics |
| P2 | Reward amount and reward-determination rules (winner-count thresholds), finalized and published before the start. | Owner + Supervisor |
| P3 | Shortfall pool and selection; replacement for an unreachable winner. | Supervisor guideline |
| P4 | Reward presentation: are the clarifications in M6 acceptable? Treatment of display-only items. Streamer rewards and their distribution ratio (streamer meeting). | Supervisor + Ethics + Streamer |
| P5 | Under-18: is transient receipt acceptable? Must the 18+ rule be disclosed before submission? Are under-18 aggregates permitted? Reconcile with F2a ("eligibility check before personal info"), which F7 (flow preserved) supersedes in practice. | Ethics |
| P6 | Retention of pseudonymous non-submitter data until thesis + 90 days; retention of decliners' anonymous aggregates. | Ethics |
| P7 | Limited (phone-only) debriefing, including that non-submitters and unreachable entrants are not debriefed. | Ethics |
| P8 | Order of the draw and follow-up interviews (non-blocking in the app). | Owner + Supervisor |
| P9 | The 3 older `thesis.*@mailinator.com` accounts, at cleanup. | Owner |
| P10 | Unverified: do bKash charges reduce the amount received? Does a prize draw need institutional or local approval? | Owner / institution |
| P12 | Legacy tables: 79 participants, 26 encrypted contacts, 21 responses, 35 consents, 382 events, 28 debriefs (2026-08-25 → 10-23). Are they test/seed/pilot data? Include in the final cleanup, or apply the retention/ethics rules? (Register: F14 correction.) | Owner |
| P11 | **Institutional ethics confirmation.** Then record the in-app decisions as APPROVED, with references: Collection notice, Partial disclosure, Under-18 collection, Under-18 contact & reward, Retention, Reward presentation (blocking live), and Winner count (blocking a live draw). | Ethics → Owner |

---

## 4. Written procedures

No code needed.

1. **Draw exclusion (F3a).** Exclude only for: test, duplicate, under-18, or a
   documented fraud/invalid entry. Never for consent, interview,
   withdrawal or unreachability. Every exclusion needs a note.
2. **Winner count lock (F6.2).** No change after a draw is finalized. A
   correction means: void with a documented reason (only if no payment is
   recorded), then redraw.
3. **Session runbook (F12).**
   1. Record the Actual Start when the stream starts.
   2. Record the Actual End when it ends.
   3. Press Close Entries 2 h later.

   If the close is late, post-deadline visits and events are excluded from the
   main analysis.
4. **Unreachable (F9).** Three call attempts within 7 days, on different days
   and at different times, each logged in the panel; then the status becomes
   UNREACHABLE. Winners: 14 days of contact attempts after the draw
   (interim).
5. **Winner verification (F2c).**
   - Primary: name + phone + response code.
   - Supplementary: optional info, only if it was given.
   - No unnecessary social-profile investigation.
   - Use the alternative route when no optional info was given.
   - Never ask for a PIN, OTP or password. Record only the transaction
     reference.
6. **Phone consent script (F10, F11).**
   - Interview proceed: BEFORE the interview.
   - At the END, separately: interview-answers use, then data linkage.
   - Website-data consent: say that, if declined, only anonymous aggregate
     statistics are kept.
   - Say that no consent decision affects the reward.
7. **Debrief (F4.4).** By phone, covering the predetermined wheel, the
   display-only items and any other approved partial disclosure.
8. **Content freeze (F13).**
   - Finalize all wording, the notice and the configuration before the start.
   - No wording, CMS or deploy change during collection.
   - Record the final wording and the deployment commit.
   - Log any unavoidable change in the register.
9. **Non-submitter data (F8.1).** Aggregate use only; no individual-level
   analysis or linkage to submissions; never called "anonymous" while it is
   pseudonymous.
10. **Retention and deletion (F8.2).** At thesis submission + 90 days, delete
    the raw data, visit records, identifiers and backups; keep only genuinely
    anonymous aggregates.
11. **Test-data cleanup (F14).** Backup, dry run, owner approval, single
    transaction delete, verification, then delete the temporary backup. Run
    once, after the final production test.
12. **No test submissions during live collection (F14.4).**

---

## 5. Database migration requirements

| ID | Migration | For | Type | Condition |
|---|---|---|---|---|
| D1 | A new table for the anonymous per-session aggregate counter | M3 / F10 | Additive; no data change | Approved; ethics pending |
| D2 | Add the `LINKAGE` value to the `PermissionType` enum | M4 / F11 | Additive | Approved |
| D3 | A weight column on `submissions`, fixed at submission | M8 / F1 | Additive | **Only if the weighted draw is approved** |

No migration is needed for: M1 (stored in the existing decision record; the
`amountBdt` column already exists), M2, M5, M6, M7 or M9.

**Rules for every migration:**

1. Back up first (`npm run backup` + a Supabase dashboard export).
2. Test it on the local database and run the full test suite.
3. Any **new table must `ENABLE ROW LEVEL SECURITY` in the same migration**
   (as `20261102000000_media_assets` does). Default privileges already revoke
   anon and authenticated access.
4. Apply with `prisma migrate deploy`.
5. Re-check the Security Advisor.

---

## 6. Final testing checklist

**A. Automated (local test DB):**

- `npm test` (all unit and integration tests), `npm run typecheck`,
  `npm run lint`, `npm run build`.
- New tests for M1–M5 (and M8/M9 if approved), including:
  - the full consent combination matrix (M4);
  - aggregates are unchanged after a decline purge (M3);
  - the winning chance is unchanged by consent or retention (F3b).

**B. Functional (production, the approved E2E run, F6.3):**

1. Synthetic submission: required and optional fields; Bangladesh phone
   formats (01…, +880…); invalid email, Discord and Facebook inputs.
2. Duplicate phone, which is saved as DUPLICATE. A double click or retry does
   not create a second row. A refresh resumes the visit.
3. "Below 18" path: the confirmation and the storage behave as decided (M5).
4. The spin repeats the same result; the confirmation page appears only in
   the submitting browser; support form.
5. Close the collection; check that a submit and a spin after closure are
   rejected (server-side) and that the old data stays visible and exportable.
6. Preflight, then the winner draw: no duplicate winners; the amount is
   recorded (M1); payout record (no real payment); void and redraw rules.
7. All 6 exports: correct columns; no names, phones or social values in the
   research exports; linkage rule (M4).
8. Consent recording (4 types), the decline purge with consistent aggregates
   (M3), the Remove-identifiable-data action (M2), a retention dry run.

**C. Mobile and UX:**

- A 360 px Android screen (Chrome) and iPhone Safari.
- The form dialog scrolls; the keyboard does not hide fields; the wheel
  animation; reduced-motion; a slow network (3G throttle).

**D. Error handling:**

- Offline during submit (the same key is reused on retry).
- A visit expired after 30 min.
- Rate-limit messages.
- The Supabase project paused (free tier auto-pause) fails gracefully.

**E. Security:**

- An anon-key REST request to `submissions` returns no rows.
- Researcher pages need a login.
- A VIEWER cannot reveal or export contacts; a streamer account has no
  researcher access.
- Contact reveals are audited.
- No secrets in the client bundle.
- Sign-up through the Supabase API fails after it is disabled.

**F. Deployment:**

- The production build succeeds on Vercel.
- All environment variables are set in Vercel.
- The final deployment commit is recorded (F13).
- Free-tier limits are adequate for the expected traffic.

**G. Afterwards:** the test-data cleanup (procedure 11).

---

## 7. Pre-launch checklist

**Ethics and decisions**

- [ ] Institutional ethics confirmation covers: the predetermined wheel and
      display-only items, the incentive (if any), under-18 handling,
      retention, limited debriefing, aggregates from decliners and
      non-submitters, and the consent procedure.
- [ ] P1–P10 resolved, or explicitly deferred with a reason.
- [ ] In-app decisions recorded as APPROVED, with references (P11). Winner
      count before the draw.
- [ ] Streamer agreement recorded (participation, any streamer rewards).

**Website**

- [ ] Approved modifications (M1–M6, plus M8/M9 if approved) implemented,
      tested, merged and deployed.
- [ ] Collection notice final: cookie, tracking, data types, purpose,
      retention, name purpose (F2a). Version recorded.
- [ ] Reward rules published: amount (as received), winner-count rule,
      campaign-wide scope, eligibility, weighting (if approved).
- [ ] New LIVE session config with a clean FAQ (no old stimulus wording).
- [ ] Final wording and deployment commit recorded; content freeze starts.

**Security** (Supabase dashboard / Vercel; done by the owner)

- [ ] **URGENT, do first:** rotate the previously exposed database password
      and the Supabase service-role key (steps in
      `STUDY2_PHASE1_IMPLEMENTATION_PLAN.md` §4).

- [ ] Disable public sign-up (Authentication → "Allow new users to sign up"
      off).
- [ ] Minimum password length 12; strong, unique researcher password.
- [ ] Rotate exposed credentials: the Supabase DB password and service-role
      key (and any key ever shared), then update the Vercel environment
      variables and redeploy BEFORE the freeze.
      **Caution:** rotating `CONTACT_ENCRYPTION_KEY` makes existing encrypted
      contacts unreadable. Only rotate it after the test cleanup and before
      any live entry.
- [ ] Security Advisor shows no new warnings; RLS is enabled on all tables.

**Data and operations**

- [ ] Final production E2E test passed (section 6B).
- [ ] Test-data cleanup done; `campaign_phone_entries` holds no test phones;
      backup deleted.
- [ ] Supabase project active (restore it if it is paused). Backup taken
      before go-live.
- [ ] Phone consent, debrief, verification and payout scripts ready.
- [ ] Session runbook at hand (start, end, close 2 h later).
- [ ] LIVE session created as a draft, set to LIVE mode (the ethics reference
      is present), and activated at stream start.
