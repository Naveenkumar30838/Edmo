import test from "node:test";
import assert from "node:assert/strict";
import { readEvent, channelChange } from "../frontend/src/utils/chat.js";
import { suggestIncrease, EVENT_TYPES, getTotals } from "../shared/plan.js";
import { recommendChannels } from "../Backend/services/recommendations.js";
import { generateDrafts, templateCopy } from "../Backend/services/generator.js";
import { checkAsset, FIELDS } from "../shared/checks.js";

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

test("chat reads thousands consistently and leaves ambiguous budget edits alone", () => {
  const channels = [{ id: "google" }, { id: "meta" }];
  assert.equal(readEvent("Plan a webinar for Nursing with $1.5k").budget, 1500);
  assert.equal(channelChange("Set Google to $1.5k", channels).budget, 1500);
  assert.equal(channelChange("Set Meta to $1,040", channels).budget, 1040);
  assert.equal(channelChange("Set Meta to $3.50", channels), null);
  assert.equal(channelChange("Move $200 from Meta to Google", channels), null);
  assert.equal(channelChange("Set Google to $1,20", channels), null);
});

const webinar = {
  type: "Webinar", program: "Online MBA", title: "Inside the Online MBA", date: "2099-01-14",
  time: "18:00", audience: "Working professionals", budget: 4000, goal: 120
};

test("offline drafts need no key or network request", async t => {
  const request = t.mock.method(globalThis, "fetch", () => {
    throw new Error("Unexpected network request");
  });
  const drafts = await generateDrafts(webinar, ["google", "landing", "form"], 0, {});
  assert.equal(request.mock.callCount(), 0);
  assert.equal(drafts.google.source, "Template");
  assert.equal(drafts.form.copy.emailConsent, true);
  assert.match(drafts.landing.copy.description, /Online MBA/);
});

test("one OpenRouter request can return a mix of valid, unsafe and missing drafts", async t => {
  const google = { headline: "Online MBA Q&A", description: "Ask our team about evening classes." };
  const content = JSON.stringify({
    google,
    meta: { headline: "Guaranteed admission", description: "Register today." },
    form: { ...templateCopy(webinar, "form"), emailConsent: false },
    linkedin: { headline: "Meet us", description: "Learn more.", approved: true }
  });
  const request = t.mock.method(globalThis, "fetch", async () => {
    return Response.json({ model: "example/model", choices: [{ message: { content } }] });
  });

  const ids = ["google", "meta", "linkedin", "landing", "form"];
  const drafts = await generateDrafts(webinar, ids, 0, { OPENROUTER_API_KEY: "test-only" });
  assert.equal(request.mock.callCount(), 1);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(options.headers.Authorization, "Bearer test-only");
  const body = JSON.parse(options.body);
  assert.equal(body.model, "openrouter/free");
  assert.equal(body.reasoning.effort, "none");
  assert.equal(body.messages[0].role, "system");
  assert.deepEqual(Object.keys(JSON.parse(body.messages[1].content).examples), ids);
  assert.deepEqual(drafts.google, { copy: google, source: "OpenRouter", model: "example/model" });
  for (const id of ["meta", "linkedin", "landing", "form"]) {
    assert.equal(drafts[id].source, "Template fallback");
    assert.deepEqual(drafts[id].copy, templateCopy(webinar, id));
    assert.equal(drafts[id].approved, undefined);
  }
});

test("regeneration requests only one asset and respects the selected model", async t => {
  const request = t.mock.method(globalThis, "fetch", async () => {
    return Response.json({ choices: [{ message: { content: "invalid JSON" } }] });
  });
  const env = { OPENROUTER_API_KEY: "test-only", OPENROUTER_MODEL: "example/model" };
  const drafts = await generateDrafts(webinar, ["google"], 1, env);
  const body = JSON.parse(request.mock.calls[0].arguments[1].body);
  assert.equal(body.model, env.OPENROUTER_MODEL);
  assert.deepEqual(Object.keys(JSON.parse(body.messages[1].content).examples), ["google"]);
  assert.equal(drafts.google.source, "Template fallback");
  assert.deepEqual(drafts.google.copy, templateCopy(webinar, "google", 1));
});

test("rate limits and timeouts still leave a reviewable campaign", async t => {
  const env = { OPENROUTER_API_KEY: "test-only" };
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 429 }));
  const first = await generateDrafts(webinar, ["google", "form"], 0, env);
  assert.equal(first.google.source, "Template fallback");
  assert.equal(first.form.copy.emailConsent, true);

  request.mock.mockImplementation(async () => { throw new Error("Timeout"); });
  const retry = await generateDrafts(webinar, ["google", "form"], 0, env);
  assert.deepEqual(retry, first);
});

test("every asset accepts its exact field limits and flags one extra character", () => {
  for (const [id, limits] of Object.entries(FIELDS)) {
    const draft = templateCopy(webinar, id);
    for (const [field, limit] of Object.entries(limits)) {
      const start = field === "consentLabel" ? "I agree to receive emails about " : "";
      const value = start.padEnd(limit, "a");
      const copy = { ...draft, [field]: value };
      assert.deepEqual(checkAsset(id, copy), {}, id + " " + field);
      copy[field] += "a";
      assert.ok(checkAsset(id, copy)[field], id + " " + field);
    }
  }
});

test("universal outcome promises are blocked even without the word guarantee", () => {
  for (const description of [
    "Every applicant gets accepted.",
    "All applicants get in.",
    "Everyone who registers gets a scholarship.",
    "Each graduate receives a job offer.",
    "Every student wins a full scholarship.",
    "ALL candidates gain admission!",
    "We accept all applicants.",
    "Everyone who attends gets hired."
  ]) {
    assert.ok(checkAsset("google", { headline: "Online MBA", description }).promise, description);
  }
  assert.ok(checkAsset("google", { headline: "Every applicant", description: "gets accepted." }).promise);
});

test("ordinary event invitations and scholarship information still pass", () => {
  for (const description of [
    "All applicants get in touch with our admissions team.",
    "Everyone gets in touch with the program coordinator.",
    "Everyone who registers gets a link to the webinar.",
    "Every student can apply for a scholarship.",
    "Each applicant receives a guide to financial aid."
  ]) {
    assert.deepEqual(checkAsset("google", { headline: "Online MBA", description }), {}, description);
  }
});
