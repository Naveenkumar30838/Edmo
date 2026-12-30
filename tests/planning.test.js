import test from "node:test";
import assert from "node:assert/strict";
import { readEvent, channelChange } from "../frontend/src/utils/chat.js";
import { suggestIncrease, EVENT_TYPES, getTotals } from "../shared/plan.js";
import { recommendChannels } from "../Backend/services/recommendations.js";
import { templateCopy } from "../Backend/services/generator.js";
import { checkAsset } from "../shared/checks.js";

test("assistant parses the sample command and rolls a past month into next year", () => {
  const event = readEvent("Plan a webinar for the Online MBA on Jan 14 with $4,000", new Date("2028-05-02"));
  assert.deepEqual(event, {
    type: "Webinar", program: "Online MBA", title: "Online MBA Webinar", date: "2029-01-14", budget: 4000
  });
});

test("assistant parses explicit dates, AM/PM, goals and budget commands without writing state", () => {
  const event = readEvent("Open house for Nursing on April 8, 2031 at 3:15pm for 200 registrations with $5k");
  assert.equal(event.date, "2031-04-08");
  assert.equal(event.time, "15:15");
  assert.equal(event.goal, 200);
  assert.equal(event.budget, 5000);
  const channels = [{ id: "linkedin", selected: false, budget: 200 }];
  assert.equal(channelChange("Set LinkedIn to $800", channels).budget, 800);
  assert.equal(channels[0].budget, 200);
  assert.equal(channelChange("Approve everything", channels), null);
});

test("budget suggestion accounts for rounding, selection and available funds", () => {
  const channels = [
    { id: "google", cpr: 32, selected: true, budget: 31 },
    { id: "meta", cpr: 25, selected: true, budget: 25 },
    { id: "retarget", cpr: 20, selected: false, budget: 19 }
  ];
  assert.equal(suggestIncrease(channels, 2, 57).increase, 1);
  assert.equal(suggestIncrease(channels, 2, 57).id, "google");
  assert.equal(suggestIncrease(channels, 2, 56), null);
  assert.equal(suggestIncrease(channels, 1, 57), null);
});

test("initial allocations add up even for tiny or uneven budgets", () => {
  for (const budget of [1, 2, 3, 9, 57, 4143, 88415]) {
    const channels = recommendChannels({ type: "Open house", program: "Nursing", audience: "Local students", budget });
    assert.equal(getTotals(channels).spend, budget);
    assert.equal(channels[0].id, "meta");
  }
});

test("both template versions pass checks across event types and long program names", () => {
  for (const type of EVENT_TYPES) {
    const brief = {
      type, program: "A".repeat(70), title: "B".repeat(100), date: "2099-09-30",
      time: "17:30", audience: "Local students", budget: 2000
    };
    for (const id of ["google", "meta", "linkedin", "youtube", "retarget", "landing", "form"]) {
      const draft = templateCopy(brief, id, 0);
      const alternate = templateCopy(brief, id, 1);
      assert.deepEqual(checkAsset(id, draft), {});
      assert.deepEqual(checkAsset(id, alternate), {});
      assert.notDeepEqual(draft, alternate);
    }
  }
});

test("undergraduate and professional events reach different audiences", () => {
  const brief = { type: "Webinar", program: "Undergraduate Nursing", audience: "High school seniors", budget: 4000 };
  const students = recommendChannels(brief);
  const professionals = recommendChannels({ ...brief, program: "MBA", audience: "Working professionals" });
  assert.equal(students[1].id, "meta");
  assert.equal(professionals[1].id, "linkedin");
});

test("a campus visit and a webinar have different agendas and consistent email permissions", () => {
  const brief = { program: "Nursing", title: "Meet the team", date: "2099-04-01", time: "12:00", type: "Campus tour" };
  assert.match(templateCopy(brief, "landing").description, /Walk through/);
  assert.match(templateCopy({ ...brief, type: "Webinar" }, "landing").description, /live Q&A/);
  for (const version of [0, 1]) {
    assert.match(templateCopy(brief, "form", version).consentLabel, /this event/);
  }
});
