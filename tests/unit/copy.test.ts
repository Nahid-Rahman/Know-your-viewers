import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_SITE_CONTENT } from "@/lib/site-content-defaults";
import { DEFAULT_HOMEPAGE_CONTENT } from "@/lib/study/sessions";
import { DEFAULT_REWARD_CONFIG } from "@/lib/study/reward";
import { DRAW_TIMING_COPY } from "@/lib/study/constants";
import {
  OPTIONAL_INFO_FAQ_QUESTION,
  OPTIONAL_INFO_FAQ_STIMULUS,
  OPTIONAL_INFO_FAQ_TRUTHFUL,
  OPTIONAL_INFO_STIMULUS,
  OPTIONAL_INFO_STIMULUS_APPROVED,
  OPTIONAL_INFO_TRUTHFUL,
  OPTIONAL_SECTION_INTRO,
  showOptionalInfoStimulus,
  withOptionalInfoFaq,
} from "@/lib/study/optional-info-copy";

const APPROVED =
  "Winners will be selected through a random draw after the campaign's entry collection has closed. The draw will take place within one week of that closure.";
const CONFLICTING = /after (the|each|this) (session|stream)|stream ends|session ends|within 1 week|reward within/i;

describe("draw-timing copy", () => {
  it("the shared constant is exactly the approved wording", () => {
    expect(DRAW_TIMING_COPY).toBe(APPROVED);
  });

  it("no default public text promises a per-session draw or a payout date", () => {
    const all = JSON.stringify([DEFAULT_SITE_CONTENT, DEFAULT_HOMEPAGE_CONTENT, DEFAULT_REWARD_CONFIG]);
    expect(all).not.toMatch(CONFLICTING);
    expect(all).toContain(APPROVED);
    for (const f of ["src/features/study/study-home.tsx", "src/app/(stimulus)/entry/received/page.tsx", "src/lib/study/public-page.ts"]) {
      expect(readFileSync(path.resolve(__dirname, "../..", f), "utf8")).not.toMatch(CONFLICTING);
    }
  });

});

describe("optional-information wording", () => {
  const form = readFileSync(path.resolve(__dirname, "../../src/features/study/entry-form-dialog.tsx"), "utf8");
  const faqIn = (isTest: boolean) =>
    withOptionalInfoFaq(DEFAULT_HOMEPAGE_CONTENT, isTest).faqItems.find((f) => f.q === OPTIONAL_INFO_FAQ_QUESTION)?.a;

  it("uses the proposed stimulus wording exactly", () => {
    expect(OPTIONAL_INFO_STIMULUS).toBe(
      "Optional, but adding it helps us verify it's really you if you win, and increases your chance of winning the reward.",
    );
  });

  it("keeps the unapproved stimulus to TEST sessions", () => {
    expect(OPTIONAL_INFO_STIMULUS_APPROVED).toBe(false);
    expect(showOptionalInfoStimulus(true)).toBe(true);
    expect(showOptionalInfoStimulus(false)).toBe(false);
    expect(faqIn(true)).toBe(OPTIONAL_INFO_FAQ_STIMULUS);
    expect(faqIn(false)).toBe(OPTIONAL_INFO_FAQ_TRUTHFUL);
  });

  it("each version is internally consistent", () => {
    for (const text of [OPTIONAL_INFO_STIMULUS, OPTIONAL_INFO_FAQ_STIMULUS]) expect(text).toMatch(/increases your chance/);
    for (const text of [OPTIONAL_INFO_TRUTHFUL, OPTIONAL_INFO_FAQ_TRUTHFUL, OPTIONAL_SECTION_INTRO]) {
      expect(text).not.toMatch(/increase/i);
    }
    expect(OPTIONAL_INFO_FAQ_TRUTHFUL).toMatch(/same chance in the random draw/);
    // The intro shown next to either version makes no claim about the draw.
    expect(OPTIONAL_SECTION_INTRO).not.toMatch(/chance|draw/i);
    expect(form).not.toContain("Skipping does not affect your entry or your chance in the draw.");
    expect(form).not.toMatch(/increases your chance/);
  });

  it("replaces stored older stimulus wording outside TEST", () => {
    const stored = { faqItems: [{ q: OPTIONAL_INFO_FAQ_QUESTION, a: "A little … can slightly increase your chance of winning." }] };
    expect(withOptionalInfoFaq(stored, false).faqItems[0].a).toBe(OPTIONAL_INFO_FAQ_TRUTHFUL);
  });
});
