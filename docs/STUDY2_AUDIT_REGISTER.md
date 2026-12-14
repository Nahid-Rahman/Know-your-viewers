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
