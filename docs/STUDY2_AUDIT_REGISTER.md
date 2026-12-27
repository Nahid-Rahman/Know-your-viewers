# Study 2 readiness audit register

Started 2026-12-14, after the supervisor meeting. Its purpose is to prepare the
existing website for live collection with the minimum necessary changes.
Findings are discussed one at a time. Nothing is implemented without the
project owner's explicit approval.

Supervisor agreement is **not** an institutional ethics approval. The items
marked "ethics" still need confirmation.

Classifications:
- Already Implemented
- Requires Modification
- Requires Testing
- Requires My Decision
- Requires Supervisor/Ethics Clarification
- Not Required

## Confirmed supervisor decisions (as reported by the project owner)

- The existing experimental flow stays.
- Study 2 has not started.
- A limited, approved optional-disclosure incentive may **genuinely** raise
  the chance of winning. The figure of 15% is provisional.
- The wheel outcome is predetermined, and the actual winners are selected
  separately by a random draw. Debriefing is limited.

## Findings and decisions

### F1 — Reward odds (Requires My Decision + Ethics)

- **Found:** the production TEST session `d6f630f8` (active since 2026-11-02,
  no end recorded, so no deadline) publicly showed the test-only claim that
  optional info "increases your chance". The real draw is uniform
  (`src/lib/study/draw.ts`).
- **Action taken (approved 2026-12-14):** the session was closed: status
  CLOSED, a `session_timing_changes` row and an audit row `SESSION_CLOSED`.
  No records were deleted. The public homepage now shows the idle page.
- **Decision (provisional, NOT approved for implementation):**
  - Mechanism: a relative-weight random draw without replacement.
  - Weights: standard entry 1.00; qualifying optional disclosure 1.15.
- **Open:**
  - which optional fields qualify (if any);
  - ethics suitability;
  - the exact participant-facing wording, which must describe the real rule.
- **Constraints:**
  - Reward eligibility stays independent of research consent.
  - Don't implement the weighted draw.
  - Don't change the reward wording yet.

### F2a — Name field (Decided: keep required)

- Name stays required. It is needed to address the participant on the phone
  and to confirm the intended person.
- Keep the existing encryption.
- The actual name never goes into the research export (already true).
- The name is deleted together with the phone under the retention policy
  (already true in `retention.ts` and `purgeResearchData`).
- **Required before collection:**
  - An age eligibility check must happen **before** any personal information
    is collected (see F7).
  - The purpose of collecting the name must be documented in the collection
    notice and the ethics protocol.

### F2b — Facebook field (Decided: keep optional)

- The field stays optional and is not removed.
- It is under consideration as a qualifying field for the incentive, pending
  ethics suitability. The percentage and the calculation are not final.
- The actual Facebook value never goes into the research export (already
  true). The analysis uses only the Yes/No disclosure status, and only with
  consent.
- Optional values must not be kept longer than needed. The retention period
  is still to be set (RETENTION policy).
- No new fields are added.
- Not implemented until the incentive mechanism and ethics suitability are
  confirmed.

### F2c — Use of optional info for verification (Decided)

- After winner selection, the optional info is used for **supplementary**
  verification when it was given.
- Primary verification uses the name, phone number and response code.
- Social profiles are not investigated unnecessarily.
- Winners who gave no optional info have an alternative verification route.
- **To do (with approval):** the website's verification wording must match
  this procedure, and the written payout procedure must describe it.

### F3 — Reward eligibility independent of consent (Already Implemented + 2 approved safeguards)

The draw (`src/lib/study/draw.ts`) ignores consent, interviews and optional
fields. A decline or withdrawal keeps the name and phone of a prize-entitled
entry. The payout export doesn't check consent.

**F3a — Draw exclusion rule (APPROVED 2026-12-14; written procedure, no code
change):**

- An entry may be excluded from the reward draw only as:
  - a test entry;
  - a duplicate entry;
  - an under-18 participant;
  - a properly documented fraudulent or invalid entry.
- An entry must NOT be excluded because the participant:
  - declined research consent;
  - declined or did not take part in an interview;
  - withdrew consent;
  - was unreachable.
- Each exclusion needs a documented note. The panel already requires one, and
  it is audit-logged.

**F3b — Future weighted draw requirement (APPROVED 2026-12-14 as BINDING, if
a weighted draw is later finalized and approved):**

- None of these may change a participant's previously established reward
  eligibility or winning chance:
  - research-consent status;
  - interview participation;
  - deletion of optional information under retention or after a decline.
- The weight must be fixed at submission from the Yes/No disclosure status.
  It must never be computed from stored optional values.
- The minimum information needed for reward administration is kept separate
  from research data.
- Not implemented now; the mechanism and ethics suitability are not final.

### F4 — Wheel and reward presentation (Supervisor/Ethics; LIVE BLOCKER kept)

**Supervisor feedback (as reported by the project owner; NOT institutional
ethics clearance):**

- **4.1:** The supervisor has seen the wheel and knows that, in the default
  condition, it lands on bKash in a predetermined way. He agreed to this
  arrangement.
- **4.2:** The supervisor knows the wheel shows multiple reward items while
  the actual default reward is bKash only. The project owner's preference is
  to PRESERVE the existing wheel items.
- **4.3:** Streamer-specific rewards ("1v1 Me!", "Party Up with Me!") were
  discussed with the supervisor.
  - If the streamer agrees, actually offering additional rewards may be
    considered, with a reward distribution ratio decided separately.
  - The default reward is bKash; additional rewards are to be discussed at
    the streamer meeting.
  - No reward involving the streamer's participation may be promised without
    the streamer's agreement.
- **4.4:** The supervisor chose phone-based debriefing (Option A). There is
  no instruction to post a post-experiment explanation on the homepage.

**Ethical concerns recorded (open):**

- **M1:** The luck wording and animation present a predetermined result as
  chance. This must be named in the deception protocol (PARTIAL_DISCLOSURE).
- **M2:** "You landed the bKash Reward!" plus confetti appears before, and
  larger than, the "not every entrant wins" explanation. It can be read as a
  cash win.
- **M3:** Nine displayed items are not awarded. "Prize from the prize pool"
  (hero, FAQ) and "chance to win prizes" (Terms) imply they can be won.
  Participants may disclose expecting a reward that does not exist. This is
  the most serious concern, and it is separate from the agreed fixed-landing
  arrangement.
- **M4:** The streamer items read as the streamer's promises; the streamer
  must agree.
- **W3:** About/Terms say data is used "only" for the draw and contacting
  winners. The research use and behaviour tracking are not mentioned. To be
  resolved by the collection notice.
- **W4 (limited debriefing):** Phone-only debriefing reaches only the
  submitters who are reached. Non-submitters and unreachable submitters never
  learn the wheel was fixed or that items were display-only. Whether that is
  acceptable must be independently confirmed against institutional
  requirements (still pending).
- **I1:** The stored session config FAQ still holds old stimulus wording. It
  is overridden at render only by an exact question-text match. A new LIVE
  config must have a clean FAQ.

**Clarifications needed to keep the participant-facing reward information
truthful while preserving the wheel items (proposals; nothing changed):**

1. Replace "a prize from the prize pool" (hero subtext, FAQ "Does everyone
   win?") and "a chance to win prizes" (Terms) with the actual reward:
   "a bKash cash prize". If streamer rewards are later agreed, list exactly
   those as well.
2. Add one visible line near the wheel, for example: "The wheel shows the
   kinds of viewer rewards. In this campaign, the prize given by the draw is
   bKash cash." This keeps the items but stops implying they can be won. It
   does not reveal the fixed landing.
3. Directly under "You landed", add: "This is not a win. Submitting enters
   you into the bKash draw."
4. Show "1v1 Me!" / "Party Up with Me!" as rewards only if the streamer has
   agreed and they are actually offered with a decided distribution.
   Otherwise they fall under line 2.
5. Whether lines 2–3 are acceptable (they reduce the stimulus) or more
   disclosure is required is a supervisor/ethics decision.

**Status:**

- LIVE BLOCKER kept: the REWARD_PRESENTATION and PARTIAL_DISCLOSURE decisions
  are not recorded until the misleading claims are resolved.
- No code, CMS, database or configuration change has been made.

### F5 — Reward amount, winner count and odds

**Current state:**

- `draw_winners.amountBdt` has a DB default of 100; the draw never sets it.
- Admin text in `policy.ts:61` hard-codes "BDT 100" and "10 or 20".
- The winner count is a policy record (1–1000, needs an approval note,
  audit-logged).
- No amount, count or odds are shown to participants.
- There is one draw per campaign, across all sessions.

**Decisions (2026-12-14):**

- **5.1 Reward amount:** make it manually configurable from the admin panel
  (proposal 5a). Implement ONLY when the implementation is approved. The
  amount is not final; it depends on participant response and budget. The
  reward determination rules must be finalized before the experiment starts.
- **5.2 Winner count:** Option A approved. The count is configurable manually
  (as now); no automatic calculation. After collection, the owner sets the
  count from participant numbers according to the PREVIOUSLY ESTABLISHED
  reward rules. Those rules must be published before collection starts.
- **5.3 Fewer eligible entries than winners: PENDING DECISION.** The
  supervisor's guideline will be followed for additional winner selection.
  Requirements already fixed:
  - winners only from eligible participants;
  - no duplicate winners;
  - no system crash and no draw failure.

  The pool for any additional winners is not final. Current behaviour: the
  draw refuses with a handled error ("not reduced automatically"). Nothing is
  saved and there is no crash, but no draw happens. This must change once the
  pool decision is made.
- **5.4 Odds:** a provisional weight of 1.00 for a standard entry and 1.15
  for a qualifying optional disclosure. Not implemented until the exact
  calculation, the qualifying fields, the participant-facing wording and
  ethics suitability are confirmed. Research consent must not affect reward
  eligibility or winning chance (see F3b).

**Still required before live collection:**

- Participant-facing text stating the amount (as received), the winner-count
  rule, the campaign-wide scope and eligibility (5c).
- Check whether bKash charges affect the received amount (unverified).
- Check whether any institutional or local approval is needed for a prize
  draw (unverified).

### F6 — Winner count and draw mechanics (mostly Already Implemented)

**Evidence:** 2026-12-14, `tests/integration/admin.test.ts` on the local
test DB: **19/19 passed**. Covered:

- canonical-only draws, without replacement;
- reruns blocked;
- the draw waits for closure;
- no default winner count;
- voiding needs a reason and is blocked after payment;
- declining consent keeps prize eligibility;
- access control.

**Decisions (2026-12-14):**

- **6.1 Winner shortfall: PENDING**, together with 5.3. The additional pool
  and the selection procedure follow the supervisor's guideline. Current
  behaviour is a handled refusal: no save, no crash, no draw.
- **6.2 Winner-count lock: Option B (written procedure, NO code
  restriction).** Written procedure:
  - Once a draw is finalized, the winner count must not be changed.
  - If a correction is necessary, and only if no payment is recorded: void
    the draw with a documented reason (existing procedure), then redraw.
- **6.3 Production end-to-end test: APPROVED in principle.** It is run before
  live collection, in the final testing phase, after all necessary
  modifications are complete, and starts only with the owner's approval at
  that time. Steps:
  1. synthetic participant submission;
  2. collection closure;
  3. preflight validation;
  4. winner selection;
  5. duplicate-winner prevention;
  6. payout record;
  7. data export;
  8. test-data cleanup.

  No actual payment is made.

### F7 — Under-18 entrants (OPEN; not resolved until the ethical requirements are confirmed)

**Current state:**

- The form is Name → Phone → Age group (Below 18 / 18–30 / 31+), all
  required.
- An under-18 entry stores its name and phone (encrypted). It is excluded from
  the draw, research, follow-up, payout export and poll, and every contact
  path is blocked.
- Gaps:
  - The confirmation still says the entry is entered into the draw
    (misleading).
  - The data cannot be purged: a purge needs a recorded decline, which needs
    phone contact, which is blocked.
  - There is no deletion path for minors discovered later.
- Production: 0 under-18 submissions.

**Owner decisions (2026-12-14):**

- PRESERVE the current flow and age-group selection. No separate age
  eligibility popup. Reason: a pre-form block may make under-18 viewers pick
  a false age, which hurts data reliability.
- Keep the existing "Below 18" option.
- Under-18 entrants are excluded from the reward draw and from
  individual-level research analysis (already implemented).
- There must be a reliable procedure to delete their identifiable personal
  information promptly.
- No interviews or research follow-up with them (contact is already blocked
  in code).
- Only permitted anonymous aggregate statistics are kept.
- No misleading confirmation that tells under-18 entrants they are in the
  draw.

**Minimum necessary alternative (proposal, NOT approved; current flow
unchanged):**

- **7-A1 Discard at receipt.** When a submission says Below 18, the server
  saves NO contact record: no name, phone, email, IGN, Discord or Facebook,
  and no phone hash. It keeps only the submission row (age group,
  timestamps, visit link) for aggregate counts. Identifiable data is then
  never written, so nothing needs deleting later.
  - Trade-off: without a phone hash, repeat under-18 entries can't be
    de-duplicated, so the aggregate count may include repeats.
- **7-A2 Truthful confirmation for Below 18**, for example: "Thanks for your
  interest. The prize draw is open to viewers aged 18 and over, so this entry
  is not part of the draw, and your contact details were not kept." No
  response-code or support prompt; no poll (already skipped).
- **7-A3 Deletion path for minors discovered later** (said 18+, found under
  18 on a call): an audited researcher action removes the identifiable data
  without needing a consent record, plus a draw exclusion with a documented
  reason (allowed under F3a).

**Open (Supervisor/Ethics):**

- Even under 7-A1, a minor's details are typed and transmitted before being
  discarded. Is transient receipt acceptable?
- Must the 18+ rule be disclosed BEFORE submission (Terms / form
  explanation)? Truthful pre-disclosure creates the incentive to misreport
  age that the owner wants to avoid; withholding it is a disclosure question.
- May under-18 visitors' pseudonymous visits/events be kept at all, and is an
  aggregate count of under-18 submissions permitted?

### F8 — Non-submitters' data (decided; ethics verification pending)

**Current state:**

- First-party cookie `ldv` (90 days); only its SHA-256 is stored.
- Visit, event and spin rows are pseudonymous; there is no IP, device
  information, fingerprint or third-party analytics.
- Only aggregate exports exist for non-submitters.
- Gaps:
  - The cookie links a browser's visits across sessions, so a later
    submission links that browser's earlier visits to an identity.
  - Retention deletes events only, not visits, visitors, spins or
    rate-limit rows.
  - `rate_limit_buckets` is never cleaned.
  - The cookie and tracking are not mentioned in any notice.

**Decisions (2026-12-14):**

- **8.1 A modified Option B.**
  - Keep the existing behavioural tracking and engagement measurement.
    Non-submitters' data is used ONLY to calculate aggregate statistics.
  - Raw data is NOT deleted right after analysis; it may be needed for
    thesis writing, supervisor feedback, recalculation and result
    verification.
  - No individual-level research analysis of non-submitters.
  - Non-submitters' data is not linked to submission records at individual
    level (an analysis rule; the DB link via `visitorId` still exists until
    deletion).
  - Pseudonymous data is never described as anonymous.
  - No unnecessary identifiers are retained.
- **8.2 Retention timeline (subject to the applicable ethical
  requirements).**
  - Necessary research data is kept until 90 days after the THESIS
    SUBMISSION date (not counted from the collection date), as discussed with
    the supervisor.
  - At the end of that period, delete the relevant raw data, individual visit
    records and identifiers. Only genuinely anonymous aggregate statistics
    may be kept.
  - Keeping non-submitters' pseudonymous raw data for that long needs
    separate ethics verification.
  - Implementation note (not approved yet):
    - The existing retention run works from record age, not a fixed date. It
      can be run on the deletion date.
    - It must also cover visits, browser visitors, spins and rate-limit rows,
      which it currently does not.
    - Local backup files from `npm run backup` must also be deleted by that
      date.
- **8.3 Collection notice: APPROVED.** The notice must accurately state:
  - cookie use;
  - behavioural activity tracking;
  - the data types collected;
  - the actual purpose;
  - the applicable retention policy.

  No new invasive tracking, third-party analytics or paid service.

### F9 — Unreachable submitters (decided 2026-12-15)

**Current state:**

- The follow-up status `UNREACHABLE` and a contact-attempt log exist.
- Unreachable entries have no permission record, so they are automatically
  out of research exports; they stay in aggregate counts.
- They remain draw-eligible (F3a).
- Their identifiable data can only be removed by the retention run, because
  the purge needs a recorded decline.

**Decisions (owner approved the proposed defaults, 2026-12-15):**

- **9.1 Unreachable rule (written procedure, no code):** 3 call attempts
  within 7 days, on different days and at different times of day (e.g.
  morning, afternoon, evening). Each attempt is logged in the panel's attempt
  log. After 3 unanswered attempts the status becomes `UNREACHABLE`.
- **9.2 A common "Remove identifiable data" admin action: design APPROVED;
  implementation only after a separate go-ahead.**
  - One audited action with a reason: Under-18 / Unreachable / Declined.
  - Deletes the name, phone, email, IGN, Discord and Facebook. Keeps the
    submission row and Yes/No flags for aggregates.
  - For Unreachable: only after the draw is finalized, and only if the person
    is not a winner (or, for a winner, after the payout is closed).
  - The same action covers F7-A3 (a minor discovered later) and F10
    (decline).
- **9.3 Unreachable winner: PENDING with 5.3/6.1.** The replacement pool
  follows the supervisor's guideline. Interim written rule: the team tries to
  contact a winner for 14 days after the draw (the owner may change the
  number).

### F10 — Decline purge vs aggregate statistics (decided 2026-12-15)

**Current state:**

- `purgeResearchData` deletes the decliner's events but keeps the visit row,
  the submission row and the Yes/No flags.
- The dashboard visit and submission counts (and optional-field rates) still
  include the decliner, while the event-based funnel stages (landing, spin,
  form opened, submission saved) no longer do.
- Result: the aggregates are internally inconsistent.

**Decision: Option B APPROVED** (consistent inclusion as anonymous counts).
Per the earlier agreement with the supervisor, non-consenting participants'
data is used ONLY as anonymous aggregate statistics.

- The dashboard, engagement funnel and aggregate export must be consistent
  with each other.
- Individual-level research data is deleted.
- Their data is never used in individual disclosure analysis or interview
  linkage.
- Declining research consent does not affect reward eligibility (F3a/F3b).
- The phone consent script must state accurately that permitted anonymous
  aggregate statistics are retained.
- **Open (ethics):** confirm that retaining aggregate data from people who
  declined is suitable.
- Implementation: a small migration, an anonymous per-session aggregate
  counter added to before the individual rows are deleted. It is on the
  revision list; NOT implemented.

### F11 — Separate consent management (decided 2026-12-15)

**Current state:**

- Three independent, append-only permission types (INTERVIEW_PROCEED,
  WEBSITE_DATA_USE, INTERVIEW_ANSWERS_USE). Each records the notice version,
  method, note, who recorded it and when.
- Gaps:
  - There is no linkage consent.
  - Both research exports share `study_id`, so linkage happens
    automatically.
  - The interview export requires WEBSITE_DATA_USE = GRANTED
    (`exports.ts:134-136`), coupling interview use to website consent.
- An offline-only workflow is not enough: the export still emits the common
  id.

**11.1 Decision: a 4th consent type, LINKAGE, APPROVED (proposal).**

- Interview proceed, website data, interview answers and linkage consent are
  recorded separately. No consent implies another.
- With interview-answers consent, interview data can be used independently,
  even without website-data consent.
- Combined individual-level analysis is allowed ONLY when website data,
  interview answers AND linkage are all granted.
- Without linkage consent, research exports carry no common identifier.
- Withdrawing any consent enforces the matching data-use and linkage
  restriction.

**11.2 Consent timing (phone script):**

- Interview proceed: BEFORE the interview starts.
- Interview answers use and data linkage: separately, AT THE END of the
  interview.
- No research-consent decision affects reward eligibility (F3).

Migration and export changes are on the revision list; NOT implemented.

### F12 — Collection window and closure

See the discussion (2026-12-15). Evidence:
`tests/integration/submissions.test.ts` on the local test DB, **21/21
passed**. Covered:

- the server-enforced deadline (a form opened before the deadline cannot be
  submitted after it);
- actual end + 2 h derived, not invented;
- manual close is final;
- idempotent retries;
- a refresh resumes the visit;
- overlapping sessions refused;
- the LIVE gate blocks pending decisions.

**Gaps found:**

1. The 2-hour window starts only when the actual end is recorded. A missing
   end keeps a session open indefinitely, as the production TEST session was
   from 2026-11-02.
2. A session past its deadline stays ACTIVE until closed manually. New
   visits and events can still be recorded, without personal data; spins and
   submissions are rejected.

**Decisions (2026-12-15):**

- **12.1 Option A, written procedure, NO automatic safety mechanism:**
  1. When the livestream starts, record the Actual Start Time in the panel.
  2. When the stream ends, record the Actual End Time.
  3. After 2 hours, press "Close Entries" manually.
- **12.2 Option A, close on time manually; no separate statistics label and
  no code change.**
  - If closing is delayed for any reason, visits and events after the
    deadline are EXCLUDED from the main experimental analysis.
  - Final production testing (6.3) verifies collection closure, backend
    deadline enforcement and data export.

### F13 — Which wording each participant saw (CLOSED 2026-12-15)

**Found:**

- Visits and submissions store the immutable session `configId`.
- NOT recorded:
  - the optional-info wording version (a code switch);
  - the notice version shown on the site;
  - the deploy commit for text hard-coded in the code;
  - About/Terms CMS edits (single row, overwritten, no audit).

**Decision: Option A, procedure only.**

- All wording, the collection notice and the website configuration are
  finalized BEFORE the experiment starts.
- No wording, CMS-content or deployment change while data collection is
  running.
- Keep a record of the final website wording and the deployment commit.
- No per-visit version tracking, extra DB columns, migration or CMS audit
  history.
- Any unavoidable change during collection is documented in this register
  (what, when, why).

### F14 — Test records cleanup (decided 2026-12-15)

**Inventory on 2026-12-15 (read-only; all test-mode, 0 live submissions):**

- 3 TEST sessions (1 CLOSED, 2 DRAFT), 7 configs, 3 tracking links.
- 4 submissions, 4 contacts, 3 phone entries.
- 138 visits, 855 events, 13 spins, 97 browser visitors.
- 2 support requests (1 linked to a test submission).
- 131 rate-limit rows, 20 audit logs, 2 timing changes.

**Found:** `campaign_phone_entries` (duplicate check) is scoped by campaign
and phone, NOT by TEST/LIVE mode. A phone used in testing would make a real
entry from the same person a DUPLICATE, and so not draw-eligible.

**Decisions:**

- **14.1 Procedure APPROVED.** Run ONCE, after all website modifications
  and the final production test (6.3), before the first live session.
  1. Backup (`npm run backup` + a Supabase dashboard export).
  2. Read-only dry run with counts per table.
  3. The owner's explicit approval of those counts.
  4. A single-transaction delete in FK order.
  5. Post-cleanup verification: test counts are 0 and `campaign_phone_entries`
     holds no test phones.
  6. Safely delete the temporary backup, which contains test contact data.
- **14.2 Option B.** At final cleanup DELETE all test sessions and their
  configurations, submissions, contacts, visits, behavioural events, wheel
  spins and duplicate-check records. Preserve the necessary live
  configuration (experiment, streamer profiles, researcher account, site
  content) and the required audit logs.
- **14.3 Accounts.** The owner confirmed that
  `dummy.researcher.qa.1790610224406@mailinator.com` and
  `dummy.streamer.qa.1790610230396@mailinator.com` are the owner's own test
  accounts, not unauthorized.
  - **Done 2026-12-15 (approved):** unbanned (`banned_until` set to null)
    with audit rows `ACCOUNT_ENABLED`. The app role was LEFT as PARTICIPANT:
    a Mailinator inbox is public, so no panel access was restored.
  - Both accounts are deleted at final cleanup.
  - Also to decide at cleanup: the 3 older test accounts
    `thesis.{test,researcher,streamer}.*@mailinator.com`. They are not banned
    and have no app role.
- **14.4 Option A.** No separate test/live duplicate mechanism. Final cleanup
  removes all test phone records. NO test submissions are made while the
  live experiment is running.

### F14 correction (2026-12-15) — legacy tables are NOT empty

The F14 inventory used `pg_stat` estimates for the legacy tables, and those
were stale. Exact counts (read-only):

| Table | Rows |
|---|---|
| `participants` | 79 (created 2026-08-25 → 2026-10-23) |
| `participant_contacts` | 26 (encrypted) |
| `responses` | 21 |
| `consents` | 35 |
| `engagement_events` | 382 |
| `interviews` | 1 |
| `debriefs` | 28 |
| `contact_workflows` | 1 |
| `surveys` | 1 |
| `tracking_links` | 3 |

The first rows match `prisma/seed.ts` (seeded 2026-08-25 10:08), so at least
part of this is demo or seed data.

**P12 decided (2026-12-15):**

- The owner confirmed that ALL legacy-table data is test/seed data; there is
  no real pilot participant data.
- All legacy test data is ADDED to the final cleanup list:
  - `participants`, `participant_contacts`, `responses`, `consents`,
    `engagement_events`, `interviews`, `debriefs`, `contact_workflows`;
  - related `contact_attempts`, `interview_consents` and
    `research_eligibility` rows;
  - legacy `tracking_links`, `conditions` and `surveys`/`questions`, as far
    as they are test artefacts.
- Not deleted now. Cleanup happens after all modifications and the final
  production testing, with the F14.1 procedure (backup, dry run, owner
  approval, delete, verify, remove backup).

### Phase 1 approval (2026-12-15)

M1, M2 and M4 are approved for LOCAL implementation (plan:
`docs/STUDY2_PHASE1_IMPLEMENTATION_PLAN.md`). Additional requirements:

- **M2:** non-consenting participants' individual-level research data must
  never be usable in analysis. M2 must stay compatible with the future M3:
  M2 does not delete events, so M3 can aggregate them before any purge.
- **M4:** without linkage consent, research exports must not be linkable by
  `study_id` or ANY other identifier.
- No unnecessary change to existing functionality or UI; free tiers only.
- After each item: tests, typecheck, lint and build.
- Still needs separate approval: production migration, commit, push,
  deployment and data deletion.
- `CONTACT_ENCRYPTION_KEY` is NOT changed now. Verify whether it was exposed;
  if rotation is needed, coordinate it with the final cleanup.

### Urgent security task (2026-12-15)

Rotate the previously exposed database credentials and the Supabase
service-role key. See `docs/STUDY2_PHASE1_IMPLEMENTATION_PLAN.md` §4.
Impact checks before any `CONTACT_ENCRYPTION_KEY` rotation:

- 26 legacy contacts, 4 test contacts and 1 support request are encrypted
  with it.
- 4 phone hashes are derived from it.

### F15 — Supabase leaked-password protection (CLOSED 2026-12-15)

- Closed as **Not Required**: it is a paid-plan feature, and the project
  stays on the free tier.
- Moved to the pre-launch security checklist:
  - disable public sign-up;
  - set the minimum password length to 12;
  - rotate exposed credentials.

The consolidated plan is in `docs/STUDY2_CONSOLIDATED_PLAN.md`.

## Revision list (pending implementation — nothing below is implemented)

Each item needs the owner's explicit go-ahead before work starts.

| Ref | Change | Status | DB migration |
|---|---|---|---|
| F1/F5.4 | Weighted draw (1.00 / 1.15), weight fixed at submission from Yes/No flags (F3b) | Provisional; mechanism, qualifying fields, wording and ethics not final | Likely 1 column |
| F4 | Reward-presentation clarifications (prize-pool wording, display-only line, "not a win" line) | Proposed; supervisor/ethics decision | No |
| F5a | Reward amount configurable from the panel (decision record → winner amount) | Approved in principle (5.1); waits for go-ahead | No |
| F5.3/F6.1 | Shortfall draw without failure or duplicates | Pending the supervisor's pool guideline | No |
| F7-A1/A2/A3 | Under-18: discard contact at receipt, truthful confirmation, later-discovered-minor deletion | Proposed; ethics open | No |
| F8.2 | Retention run also covers visits, browser visitors, spins and rate-limit rows; delete-by-date run | Decided in principle; ethics verification pending | No |
| F8.3 | Collection notice: cookie, tracking, data types, purpose, retention | Approved (content); wording to be drafted | No |
| F9.2 | Common "Remove identifiable data" action (Under-18 / Unreachable / Declined) | Design approved; waits for go-ahead | No |
| F10 | Anonymous aggregate counter before the decline purge; consistent stats/export | Option B approved; ethics confirmation pending | **Yes (small, additive)** |
| F11 | LINKAGE consent type; interview export independent of website consent; common `study_id` only when website + interview answers + linkage are all granted; withdrawal enforced; panel consent form + detail page | Approved (11.1); waits for go-ahead | **Yes (enum value, additive)** |

## Remaining findings (not yet discussed)

| # | Area | Classification |
|---|---|---|
| F4 | The fixed wheel is presented as luck; the 9 displayed prizes are never awarded; "prize pool" wording | Supervisor/Ethics |
| F5 | BDT 100 hard-coded as a DB default; amount, winner count and odds are not communicated | Modification + Decision |
| F6 | Winner count is configurable via a policy record | Already Implemented |
| F7 | Under-18 data is collected before the age question; excluded from the draw without telling them; no direct delete path | Modification (high) |
| F8 | Non-submitter data is pseudonymous (cookie id), not strictly anonymous | Decision |
| F9 | Unreachable entrants: kept out of exports; identifiable data deleted only by retention | Ethics (retention) |
| F10 | The decline purge also removes events from the anonymous aggregates | Decision |
| F11 | No separate linkage consent; interview export depends on website-data consent; shared study_id | Modification (small) |
| F12 | Closure is backend-enforced; the 2-hour window starts only once the stream end is recorded | Implemented + Testing |
| F13 | The wording version each participant saw is not recorded | Modification (small) |
| F14 | Test records cleanup procedure (no deletion without approval) | Decision |
| F15 | Supabase leaked-password protection (paid feature) | Not Required |

## Phase 1 — local implementation status (2026-12-15)

Implemented locally on `study-revision-v2`. **Not committed, not pushed, not deployed; no production migration.**

| Item | Status | Local verification |
|---|---|---|
| M1 configurable reward amount | Done | tests, typecheck, lint, build pass |
| M2 remove identifiable data (audited) | Done | tests, typecheck, lint, build pass |
| M4 LINKAGE permission + unlinked interview export | Done; migration `20261215000000_linkage_permission` (ADD enum value only) | applied on the local test DB only; full suite 132/132 |

CONTACT_ENCRYPTION_KEY exposure check: the value was not found in git history (all commits), tracked or untracked repo files, `.env.local`, ~/.claude (incl. transcripts), Downloads, Desktop, Documents or D:/Nahid. Not checkable from here: the Vercel env settings and anything pasted outside this machine. Decision: no rotation now; reconsider at final cleanup.

Open notes for review:
- An entry's follow-up status (e.g. INTERVIEW_COMPLETED) still appears in the research-submissions export. It shows that an interview happened, not the answers. Keep or drop: owner decision.
- M2 does not clear interview notes or summaries (research data under INTERVIEW_ANSWERS_USE). Writing procedure: no names or numbers in interview notes.

## Decisions after Phase 1 (2026-12-15)

**Q1: interview participation status in the research export.** Kept (`follow_up_status` in research-submissions). It supports the interview participation rate, sample coverage and selection-bias analysis. It shows only whether an interview took place, never the answers, and it appears only in rows that already pass research eligibility (WEBSITE_DATA_USE GRANTED, adult, canonical, non-test, not excluded, not purged).

**Q2: written procedure WP-13, interview notes.**
- Interview notes, summaries and themes must not contain names, phone numbers, email addresses, social media identifiers or any other directly identifying personal information.
- When contact data is removed (M2), interview notes are kept if INTERVIEW_ANSWERS_USE is GRANTED.
- When INTERVIEW_ANSWERS_USE is withdrawn, that participant's interview notes are deleted under the withdrawal procedure.
- Website data and interview data are never combined without LINKAGE consent.

**Verification of existing enforcement (no new feature added):**
- Export: interview answers appear only with INTERVIEW_ANSWERS_USE GRANTED. study_id appears only with WEBSITE_DATA_USE, INTERVIEW_ANSWERS_USE and LINKAGE all GRANTED. Tested.
- M2 removal leaves interview records untouched. Tested.
- GAP: after INTERVIEW_ANSWERS_USE is withdrawn, the notes leave the export but stay in the database. The panel cannot delete them, and neither the purge nor the retention run removes them. Owner decision pending on how to delete them.

## Option B approved: notes deleted on interview-answer withdrawal (2026-12-15)

Implemented locally, inside the Phase 1 scope.
- Recording INTERVIEW_ANSWERS_USE = WITHDRAWN permanently clears that participant's interview summaries, themes and notes. The interview record stays (status, mode, duration, script version), so participation status and rates are unchanged.
- Only that withdrawal triggers deletion. Withdrawing WEBSITE_DATA_USE or LINKAGE keeps the notes; they stay in the export, unlinked.
- The withdrawal needs explicit confirmation: a checkbox in the panel and `confirmNotesDeletion` on the server. Without it, nothing is recorded or deleted.
- An audit row `INTERVIEW_NOTES_DELETED` records the counts only, never the content.
- Reward eligibility is not touched (tested).
- Tests: 3 new; full suite 135/135; typecheck, lint and build pass. The earlier GAP is closed.

**WP-14: removing withdrawn data from research files exported earlier**
1. When any research permission (WEBSITE_DATA_USE, INTERVIEW_ANSWERS_USE, LINKAGE) is withdrawn, note the date and the entry's response code in the private withdrawal log. Do not put the response code in any research file.
2. Within 7 days, regenerate the affected export(s) from the panel; the panel applies the withdrawal automatically. Then delete every earlier copy of those exports: local disk, cloud drive, email attachments, the supervisor's copy (ask them to confirm deletion).
3. Analysis files derived from earlier exports (spreadsheets, R/SPSS data) must be rebuilt from the new export, or have the withdrawn rows removed by study_id where linkage existed. Results already reported in aggregate in a submitted thesis are not changed; record this in the methods/limitations section.
4. LINKAGE withdrawn: remove the study_id from every copy of the interview data; keep the answers if INTERVIEW_ANSWERS_USE is still granted.
5. Record completion (date and which files) in the withdrawal log. No participant data goes in that record.

## Production QA run (2026-12-15) and key finding

Production QA was approved by the owner. A dedicated TEST session `722cda0e` ("PROD QA test 2026-12-15 (delete after)") was created, activated and then closed.
- 5 browser submissions on the live site: desktop, mobile duplicate, all optional fields, under-18, plain. 50/55 checks passed. All 5 failures are the script expecting the local seed streamer name ("RafiqPlaysBD") where production shows "Nahid Mercer"; they are not site bugs.
- DB verification: the duplicate was linked to its canonical entry, optional-field flags were correct, and the under-18 flag was correct.
- 17/17 checks of the panel functions against the production DB passed: amount, test draw (BDT 100), LINKAGE, notes deletion, M2 removal, audits without values.
- All data from this run is to be deleted once the owner confirms.

**Key finding:** the production CONTACT_ENCRYPTION_KEY (in Vercel) is NOT the key in the local `.env`. None of the production ciphertexts decrypt with the local key: 0 of 7 submission contacts, 0 of 1 support request. So:
- The earlier exposure check covered the local key only, and the production key's exposure is unverified.
- Any local script that decrypts or hashes phones against production gives wrong results.
- Decryption on production (contact reveal, the operational-followup and reward-administration exports) has to be checked in the live panel.

## M3 and M7 — local implementation (2026-12-17)

Owner asked to build M3 and M7. Implemented on `study-revision-v2`; **production migration and deploy not done yet** (needs the owner's go-ahead).

**Migration D1** `20261217000000_session_aggregate_counts`: one new table `session_aggregate_counts` (session id, metric, count). Additive, RLS on, no existing row changes. It stores counts only, never a visit, visitor or submission id.

**M3 (F10 Option B).** The decline purge first adds the decliner's events to the per-session counters, then deletes them. A visit counts once per stage, when its last event of that type is removed. The funnel, attempt outcomes, phase split and aggregate export add the counters, so their totals are the same before and after a purge (tested, including two purges on one visit).

**M7 (F8.2), owner choice "non-submitter only".** Driven by the approved `eventDays` period, per whole visit (a visit is past the period when its last activity is):
- Events of those visits: counted, then deleted.
- Visits with no submission: counted (total and by stream phase), then deleted with their spin.
- Browser visitors left with no visit and no submission: deleted. Visitors also seen in another campaign or recently are kept.
- Submitters' browser visitors: the cookie hash is replaced (`unlinked:…`), so the cookie no longer links. Visit and submission rows stay.
- Expired rate-limit rows (window older than 24 h): deleted on every run, all campaigns, whatever the decisions.
- Without an approved `eventDays`, no website data is touched (unchanged rule).

Limits (by design): durations, traffic time series and the "browsers" count cover only the rows still stored; deleted visits are counted in visits, stages, events and phase split only. Local backups from `npm run backup` still have to be deleted by hand at the deletion date.

Verification: 5 new integration tests; full suite 140/140; typecheck and lint pass (2 warnings in the untracked `.localdb/startnow.mjs`, not project code). `next build --webpack` compiles. The default Turbopack build fails on this machine with a Google Fonts loader error, on the unchanged code too, so it is local and not from this change.

## M5 decision: under-18 confirmation (2026-12-17)

Owner decision, with the supervisor's instruction: entrants who choose "Below 18" see exactly the same confirmation as everyone else. Nothing on the site tells them that they are excluded from the draw. This replaces the earlier F7 line "no misleading confirmation" and M5 part 1 (truthful confirmation). No code change: the current behaviour already matches.
- Unchanged: under-18 entries stay excluded from the draw and from individual-level research, and are never contacted.
- Must be covered in the ethics application: under-18 entrants are led to believe their entry is in the draw (deception involving minors), how and whether they are ever told, and the handling of their identifiable data (M2 action / M5 part 2).
- M5 part 2 (discard at receipt) is still open with ethics.

## M8 / M9 decision: manual draw by the supervisor (2026-12-17)

Owner decision, per the supervisor: the supervisor does the winner draw manually from participant numbers, including any slight extra chance for optional disclosure. No website change for M8 (weighted draw) or M9 (shortfall draw). The panel's draw stays as it is, unused for the real draw. The supervisor wants the experiment run first.
- To record before the draw: the list the supervisor draws from (which entries count, e.g. canonical, 18+, not draw-excluded), the weighting he applies, and the result, so the draw can be described in the thesis.
- Open: how the winners are entered back for payout records (panel draw record or outside the panel).

## LIVE decisions recorded in production (2026-12-17)

The owner reported that the supervisor has approved everything and asked for the decisions to be recorded. Recorded directly in the production DB as APPROVED (approval ref "Supervisor approval"), each with an audit row:
- Experiment ethics reference: the seed placeholder `IRB-2026-0417` was replaced with "No IRB required (supervisor decision, 2026-12-17)". Supervisor's reason: under-18 data is used only in aggregate statistics.
- UNDER18_CONTACT_AND_REWARD: not reward-eligible, never contacted.
- UNDER18_COLLECTION: current flow, same confirmation as everyone.
- PARTIAL_DISCLOSURE: predetermined bKash landing, display-only items, under-18 same confirmation, phone-only debrief.
- REWARD_PRESENTATION: the current 10-item wheel; wording revised by the supervisor after the experiment; manual draw.
- RETENTION: everything deleted no later than thesis submission + 90 days; day counts left empty, so the retention run deletes nothing until they are set on that date.
- COLLECTION_NOTICE v1 (the text drafted from the F8.3 content; the owner chose it). Shown on the homepage hero during sessions.

Not recorded: WINNER_COUNT (the supervisor draws manually; not needed for collection). Result: LIVE activation is no longer blocked by the app.

## Full test run (2026-12-17/18)

Owner asked for a full test of every type and age group. Production TEST session `0c6a469d` ("PROD QA full test 2026-12-17 (delete after)") was created, used and closed. A finalized test draw from 2026-12-15 was voided with a QA reason so a new test draw could run.

**Results**
- Automated (local test DB): 140/140 tests; typecheck clean.
- Participant browser flows on the live site, 119 checks: 3 devices (desktop 1366 px, Android 360 px, iPhone 390 px with a Safari user agent in Chrome), all 3 age groups, Slow 3G (home 28 s), reduced motion, offline during submit then retry, double click, refresh before submit, +880 duplicate. 116 passed; 2 failures were the script checking the hero on /support (no hero there). The third is a real difference, below.
- Database + panel functions against production: 36 checks. All passed after the fixes below: storage, duplicates, optional flags, no extra rows from retry/double click, FIXED bKash spins, encrypted contacts, reason-code-only validation events, closure (submit and spin refused, data kept), reveal rules, live draw blocked (no winner count), test draw (3 distinct, no duplicate/under-18, BDT 100), 4 consent types, M3 on production, 4 research/aggregate exports without names/phones, M2 removal, audits without values, retention dry run deletes nothing.
- Security, 31 checks: anon REST denied on 12 tables (401), RLS on every table, no anon/authenticated grants, researcher pages redirect to login, export APIs 401/403 without login, no server secrets or service-role tokens in 20 client scripts. **Failed:** Supabase sign-up is still enabled (`disable_signup=false`). Owner task in the dashboard; a bare sign-up gets no app access.
- Local e2e (dev server, synthetic DB) incl. every researcher panel page: 70/70. Rate-limit message ("Too many submissions") shown, nothing saved; expired visit resumes and saves.

**Bugs found and fixed (shipped)**
- `c196e15`: the decline purge timed out on production (Prisma's 5 s transaction default; one upsert per counter over a distant DB). Fixed with one statement for all counters and a 30 s timeout. The failed attempt rolled back; nothing was lost.
- The event totals are now sorted by type. The QA comparison saw a different key order (SUBMISSION_REJECTED existed only in the purged visit); the values were equal.

**Findings, not changed**
- Under-18 confirmation differs from an adult's in one way: the optional favourite-game poll is not shown to under-18 entrants (by design, to collect nothing extra from minors). The "Age group: Below 18" row shows what they entered. Owner decision pending.
- Tracking events are fire-and-forget: events in flight when the network drops are lost (the offline visit lost 2 validation events and 2 attempts). Counts are slight lower bounds under bad networks.
- Under-18 entries can have consents recorded in the panel. This is by design: the decline-purge path uses it. Contact reveal stays blocked.
- Contact decryption (reveal, operational-followup and reward-administration exports) uses the Vercel key and must be checked in the live panel.
- Security headers: HSTS set; X-Frame-Options, CSP, X-Content-Type-Options and Referrer-Policy are not set (informational).
- Not testable here: a real iPhone Safari, a paused Supabase project.

QA data (session `0c6a469d`, 9 entries, the test draw, consents, a support-page visit) stays until the owner approves the final cleanup (F14).

**Decision (2026-12-18), owner:** under-18 entrants also see the optional favourite-game poll, so their confirmation looks the same as an adult's. Their answers stay out of every research export (individual rows exclude under-18). The retention run clears poll answers with the optional fields.

## Always-live site and notice v2 (2026-12-27)

**Decision (2026-12-27), owner, with the supervisor's agreement:** a collaborating streamer wants to see the full live page before agreeing, so the site stays live for the whole session. The actual end + 2 h deadline no longer closes entries. It is recorded for analysis only: the research export has a `within_entry_window` column. An active session takes entries until it is closed manually or the next session of the same campaign is activated, which closes the previous one (audited).

- LIVE demo session `3f0b7d9f` ("Streamer preview (demo)", Nahid Mercer, the owner's own channel) was activated so streamers can see the live page. It has no actual start recorded. **All of its data must be deleted before the main experiment**, because the draw includes every entry of the campaign's LIVE sessions.
- The collection notice moved from the homepage hero to small text at the bottom of the homepage.
- **COLLECTION_NOTICE v2 (owner decision, 2026-12-27):** v1 was shortened. Removed: the hashed-cookie detail, "device fingerprints" and the list of optional fields. v1 was shown from 2026-12-17 to 2026-12-27. The owner will inform the supervisor about v2 and the new position.
