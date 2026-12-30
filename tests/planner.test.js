import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import app from "../Backend/index.js";
import { checkAsset, checkEventDate, promisesOutcome } from "../shared/checks.js";
import { getTotals } from "../shared/plan.js";

const brief = {
  type: "Webinar", title: "Explore the Online MBA", program: "Online MBA",
  date: "2099-01-14", time: "17:30", audience: "Working professionals", goal: 120, budget: 4000
};

// Use a new database for each run, separate from the planner's database.
const database = "edmo_test_" + randomUUID().replaceAll("-", "");
const testUri = "mongodb://127.0.0.1:27017/" + database;
let server;
let url;

async function startServer() {
  await mongoose.connect(testUri, { serverSelectionTimeoutMS: 5000 });
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port + "/api";
}

before(async () => {
  // Never send a test campaign to a configured provider.
  delete process.env.OPENROUTER_API_KEY;
  await startServer();
});
after(async () => {
  server?.close();
  if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("The API root returns a public status message without a session", async () => {
  const response = await fetch(new URL("/", url));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { message: "EDMO API is running" });
});

function browser() {
  let cookie = "";
  let campaign;

  async function request(route, body, method = body ? "POST" : "GET", status = 200, extraHeaders = {}) {
    const result = await fetch(url + route, {
      method,
      headers: { cookie, "content-type": "application/json", ...extraHeaders },
      body: body && JSON.stringify(body)
    });
    const data = await result.json();
    assert.equal(result.status, status, route + " · " + (data.error || result.status));
    const cookies = result.headers.getSetCookie();
    if (cookies.length) cookie = cookies.map(item => item.split(";")[0]).join("; ");
    if (data.campaign) campaign = data.campaign;
    return data;
  }

  async function login(email = "maya@example.edu") {
    return request("/session", { email });
  }

  async function create() {
    await login();
    await request("/campaigns", { brief });
    return campaign;
  }

  async function change(route, body = {}, status = 200) {
    const method = ["/plan", "/brief"].includes(route) ? "PUT" : "POST";
    return request("/campaigns/" + campaign.id + route, { revision: campaign.revision, ...body }, method, status);
  }

  async function review() {
    await create();
    await change("/approve");
    return campaign;
  }

  async function approveAll() {
    for (const asset of campaign.assets) await change("/assets/" + asset.id + "/approve");
  }

  return {
    request, login, create, change, review, approveAll,
    current: () => campaign, cookie: () => cookie,
    async reload() {
      server.close();
      await mongoose.disconnect();
      await startServer();
    }
  };
}

test("no session or invented account cannot open a planner", async () => {
  const client = browser();
  await client.request("/campaigns", null, "GET", 401);
  await client.request("/session", { email: "fake@example.edu", role: "Marketing" }, "POST", 401);
});

test("advisor cannot list, create, edit, approve, regenerate or launch, even with a forged role", async () => {
  const client = browser();
  const campaign = await client.review();
  const oldCookie = client.cookie();
  await client.login("alex@example.edu");
  await client.request("/campaigns", null, "GET", 401, { cookie: oldCookie });
  await client.request("/campaigns", null, "GET", 403, { "x-role": "Marketing" });
  await client.request("/campaigns", { brief, role: "Marketing" }, "POST", 403);
  for (const action of ["/brief", "/plan", "/approve", "/assets/google/edit", "/assets/google/approve", "/assets/google/regenerate", "/launch"]) {
    await client.change(action, { confirm: true, role: "Marketing" }, 403);
  }
  const sessionOnly = client.cookie().split(";")[0];
  await client.request("/session", { email: "maya@example.edu" }, "POST", 403, { cookie: sessionOnly });
  await client.login();
  assert.deepEqual((await client.request("/campaigns")).campaigns[0], campaign);
});

test("another browser cannot read or change a known campaign ID", async () => {
  const client = browser();
  const campaign = await client.create();
  await client.request("/session", { email: "maya@example.edu" }, "POST", 200, { cookie: "" });
  assert.deepEqual((await client.request("/campaigns")).campaigns, []);
  await client.request("/campaigns/" + campaign.id + "/approve", { revision: 1 }, "POST", 404);
});

test("brief rejects impossible dates, invalid numbers and blank input", async () => {
  const client = browser();
  await client.login();
  for (const invalid of [{ date: "2099-02-30" }, { time: "25:00" }, { goal: 0 }, { budget: 4.3 }, { budget: "4000" }, { audience: "  " }, { title: null }]) {
    await client.request("/campaigns", { brief: { ...brief, ...invalid } }, "POST", 422);
  }
  assert.ok(checkEventDate("2001-01-01", "01:01"));
  assert.ok(checkEventDate("2099-03-08", "02:30"));
});

test("five options use editable allocations, fixed CPRs and rounded down estimates", async () => {
  const client = browser();
  const { channels } = await client.create();
  assert.equal(channels.length, 5);
  assert.equal(getTotals(channels).spend, 4000);
  assert.equal(getTotals(channels).registrations, 126);
  for (const channel of channels) channel.selected = channel.id === "google";
  Object.assign(channels[0], { budget: 101, cpr: 1 });
  await client.change("/plan", { channels });
  assert.equal(getTotals(client.current().channels).registrations, 3);
  await client.change("/approve");
  assert.deepEqual(client.current().assets.map(asset => asset.id), ["google", "landing", "form"]);
});

test("plan requires a selection, positive budgets and no overspend", async () => {
  const client = browser();
  const { channels } = await client.create();
  for (const channel of channels) channel.selected = false;
  await client.change("/plan", { channels });
  await client.change("/approve", {}, 422);
  channels[0].selected = true;
  for (const budget of [0, 4001]) {
    channels[0].budget = budget;
    await client.change("/plan", { channels });
    await client.change("/approve", {}, 422);
  }
  await client.change("/plan", { channels: channels.map(() => channels[0]) }, 422);
});

test("asset approvals and launch cannot skip plan approval", async () => {
  const client = browser();
  await client.create();
  await client.change("/assets/google/approve", {}, 409);
  await client.change("/launch", { confirm: true, assets: [] }, 409);
});

test("Google permits 30/90 exactly and rejects one character more on either field", async () => {
  const client = browser();
  await client.review();
  const copy = { headline: "A".repeat(30), description: "B".repeat(90) };
  for (const field of ["headline", "description"]) {
    await client.change("/assets/google/edit", { copy: { ...copy, [field]: copy[field] + "!" } });
    await client.change("/assets/google/approve", { copy }, 422);
  }
  await client.change("/assets/google/edit", { copy });
  await client.change("/assets/google/approve");
});

test("outcome checks apply to ads, landing pages and the form", async () => {
  const client = browser();
  const { assets } = await client.review();
  for (const asset of assets) {
    await client.change("/assets/" + asset.id + "/edit", { copy: { ...asset.copy, headline: "Admission is guaranteed" } });
    await client.change("/assets/" + asset.id + "/approve", {}, 422);
  }
});

test("promises and outcome phrasing are flagged, normal admissions language passes", () => {
  for (const text of ["You’ll get a job", "100% placement", "We guarantee admission", "Guaranteed salary", "You will be accepted", "Get admitted today", "Admission assured", "We promise a scholarship"]) {
    assert.equal(promisesOutcome(text), true, text);
  }
  assert.equal(promisesOutcome("Meet our admissions team and discuss career opportunities."), false);
  assert.equal(promisesOutcome("You will meet the admissions team."), false);
  assert.equal(promisesOutcome("We'll admit you if you register today."), true);
  assert.equal(promisesOutcome("You will get admission here."), true);
  assert.equal(promisesOutcome("Everyone gets in!"), true);
  assert.ok(checkAsset("linkedin", { headline: "Guaranteed", description: "employment" }).promise);
  assert.ok(checkAsset("meta", { headline: "A".repeat(41), description: "Welcome" }).headline);
});

test("form needs an explicit boolean email checkbox and actual email label", async () => {
  const client = browser();
  const { assets } = await client.review();
  const copy = assets.find(asset => asset.id === "form").copy;
  for (const invalid of [{ emailConsent: false }, { emailConsent: "true" }, { emailConsent: undefined }, { consentLabel: "OK" }, { consentLabel: "Email address" }]) {
    await client.change("/assets/form/edit", { copy: { ...copy, ...invalid } });
    await client.change("/assets/form/approve", {}, 422);
  }
  await client.change("/assets/form/regenerate");
  await client.change("/assets/form/approve");
});

test("editing or regenerating invalidates approval and blocks launch", async () => {
  const client = browser();
  const { assets } = await client.review();
  await client.approveAll();
  const copy = { ...assets[0].copy, headline: "A fresh headline" };
  await client.change("/assets/google/edit", { copy, approved: true });
  await client.change("/launch", { confirm: true }, 409);
  await client.change("/assets/google/approve");
  await client.change("/assets/google/regenerate");
  assert.notDeepEqual(client.current().assets[0].copy, copy);
  await client.change("/launch", { confirm: true }, 409);
});

test("upstream edits clear stale assets and require a fresh plan approval", async () => {
  const client = browser();
  const { channels } = await client.review();
  await client.change("/plan", { channels });
  assert.deepEqual(client.current().assets, []);
  await client.change("/approve");
  await client.change("/brief", { brief: { ...brief, title: "New title" } });
  assert.equal(client.current().stage, "plan");
  assert.deepEqual(client.current().assets, []);
});

test("concurrent tabs cannot overwrite a newer revision", async () => {
  const client = browser();
  const campaign = await client.create();
  await client.change("/approve");
  await client.change("/brief", { revision: campaign.revision, brief }, 409);
});

test("confirmed launch is immutable, itemized and audited across an API restart", async () => {
  const client = browser();
  const { assets } = await client.review();
  await client.change("/launch", { confirm: true }, 409);
  await client.approveAll();
  await client.change("/launch", { confirm: "true" }, 422);
  await client.change("/launch", { confirm: true });
  await client.change("/launch", { confirm: true }, 409);
  await client.change("/assets/form/regenerate", {}, 409);
  await client.reload();
  const [saved] = (await client.request("/campaigns")).campaigns;
  assert.equal(saved.stage, "live");
  assert.deepEqual(saved.launch.assets, assets.map(asset => asset.id));
  assert.equal(saved.history.length, assets.length + 3);
  assert.equal(saved.history[0].action, "Launched simulation");
  for (const log of saved.history) {
    assert.equal(log.user, "maya@example.edu");
    assert.ok(log.action && Date.parse(log.time));
  }
});

test("simultaneous approvals cannot create two approvals for one revision", async () => {
  const client = browser();
  const campaign = await client.create();
  const send = () => fetch(url + "/campaigns/" + campaign.id + "/approve", {
    method: "POST",
    headers: { cookie: client.cookie(), "content-type": "application/json" },
    body: JSON.stringify({ revision: campaign.revision })
  });

  const responses = await Promise.all([send(), send()]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  const [saved] = (await client.request("/campaigns")).campaigns;
  assert.equal(saved.history.filter(log => log.action === "Approved channel plan").length, 1);
});

test("a selected ad, the page and the form all need separate approval", async () => {
  const client = browser();
  const { channels } = await client.create();
  for (const channel of channels) channel.selected = channel.id === "google";
  await client.change("/plan", { channels });
  await client.change("/approve");
  await client.change("/assets/youtube/approve", {}, 404);
  await client.change("/assets/google/approve");
  await client.change("/launch", { confirm: true }, 409);
  await client.change("/assets/landing/approve");
  await client.change("/launch", { confirm: true }, 409);
  await client.change("/assets/form/approve");
  await client.change("/launch", { confirm: true });
  assert.deepEqual(client.current().launch.assets, ["google", "landing", "form"]);
});

test("edits and regeneration record the signed-in user, time and affected asset", async () => {
  const client = browser();
  const { assets } = await client.review();
  const copy = { ...assets[0].copy, headline: "Explore our courses" };
  await client.change("/assets/google/edit", { copy, user: "other@example.edu" });
  await client.change("/assets/google/regenerate");
  const [regenerated, edited] = client.current().history;
  assert.equal(edited.action, "Edited asset");
  assert.equal(regenerated.action, "Regenerated asset");
  for (const entry of [edited, regenerated]) {
    assert.equal(entry.detail, "Google Search");
    assert.equal(entry.user, "maya@example.edu");
    assert.ok(Date.parse(entry.time));
  }
});

test("a malformed brief cannot be coerced into a date by the database", async () => {
  const client = browser();
  await client.login();
  await client.request("/campaigns", { brief: { ...brief, date: ["2099-01-14"] } }, "POST", 422);
});

test("a consent checkbox cannot be worded as a refusal or opt-out", async () => {
  const client = browser();
  const { assets } = await client.review();
  const copy = assets.find(asset => asset.id === "form").copy;
  for (const consentLabel of ["I do not agree to receive emails", "Don't send me email", "Yes, unsubscribe me from emails", "I may check my email"]) {
    await client.change("/assets/form/edit", { copy: { ...copy, consentLabel } });
    await client.change("/assets/form/approve", {}, 422);
  }
  await client.change("/assets/form/edit", { copy: { ...copy, consentLabel: "I consent to event e-mails." } });
  await client.change("/assets/form/approve");
});

test("an invisible headline fails and an online format is not an admission promise", () => {
  assert.ok(checkAsset("google", { headline: "\u200B\u2060", description: "Join the webinar" }).headline);
  assert.equal(promisesOutcome("We en\u200Bsure admission"), true);
  assert.equal(promisesOutcome("Everyone will be accepted"), true);
  assert.equal(promisesOutcome("Meet the admissions team for our 100% online degree."), false);
});

test("only the configured frontend can open a cross-site session", async t => {
  const original = process.env.FRONTEND_URL;
  process.env.FRONTEND_URL = "https://planner.example.edu";
  t.after(() => {
    if (original === undefined) delete process.env.FRONTEND_URL;
    else process.env.FRONTEND_URL = original;
  });

  const headers = {
    origin: "https://planner.example.edu",
    "sec-fetch-site": "cross-site",
    "content-type": "application/json"
  };
  const body = JSON.stringify({ email: "maya@example.edu" });
  const denied = await fetch(url + "/session", {
    method: "POST", headers: { ...headers, origin: "https://other.example.edu" }, body
  });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.has("access-control-allow-origin"), false);
  assert.equal(denied.headers.has("set-cookie"), false);

  const preflight = await fetch(url + "/campaigns", {
    method: "OPTIONS",
    headers: { origin: headers.origin, "access-control-request-method": "PUT" }
  });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get("access-control-allow-methods"), /PUT/);

  const session = await fetch(url + "/session", { method: "POST", headers, body });
  assert.equal(session.status, 200);
  assert.equal(session.headers.get("access-control-allow-origin"), headers.origin);
  assert.equal(session.headers.get("access-control-allow-credentials"), "true");
  const cookies = session.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  for (const cookie of cookies) {
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.match(cookie, /SameSite=None/);
    assert.match(cookie, /Partitioned/);
  }
});

test("OpenRouter can draft copy but cannot approve a campaign or change its budget", async t => {
  const client = browser();
  const plan = await client.create();
  const request = globalThis.fetch;
  let providerCalls = 0;
  t.mock.method(globalThis, "fetch", async (endpoint, options) => {
    if (endpoint.startsWith(url + "/")) return request(endpoint, options);
    providerCalls++;
    const content = JSON.stringify({
      google: { headline: "Inside the Online MBA", description: "Join us for a live Q&A." },
      form: { emailConsent: false },
      approved: true,
      budget: 1,
      stage: "live"
    });
    return Response.json({ model: "example/model", choices: [{ message: { content } }] });
  });
  process.env.OPENROUTER_API_KEY = "test-only";
  t.after(() => { delete process.env.OPENROUTER_API_KEY; });

  await client.change("/approve");
  const campaign = client.current();
  const ad = campaign.assets.find(asset => asset.id === "google");
  const form = campaign.assets.find(asset => asset.id === "form");
  assert.equal(providerCalls, 1);
  assert.equal(campaign.stage, "review");
  assert.deepEqual(campaign.channels, plan.channels);
  assert.ok(campaign.assets.every(asset => !asset.approved));
  assert.equal(ad.source, "OpenRouter");
  assert.equal(ad.model, "example/model");
  assert.equal(form.source, "Template fallback");
  assert.equal(form.copy.emailConsent, true);
  await client.change("/launch", { confirm: true }, 409);

  await client.change("/assets/google/approve");
  await client.change("/assets/google/regenerate");
  const regenerated = client.current().assets.find(asset => asset.id === "google");
  assert.equal(regenerated.approved, false);
  assert.equal(regenerated.source, "OpenRouter");
  await client.change("/assets/google/edit", { copy: { ...ad.copy, headline: "Meet our faculty" } });
  const edited = client.current().assets.find(asset => asset.id === "google");
  assert.equal(edited.source, "Edited");
  assert.equal(edited.model, undefined);
});

test("a universal admission promise cannot be approved through the API", async () => {
  const client = browser();
  await client.review();
  const copy = { headline: "Online MBA", description: "Every applicant gets accepted." };
  await client.change("/assets/google/edit", { copy });
  const response = await client.change("/assets/google/approve", {}, 422);
  assert.match(response.error, /promises/);
  assert.equal(client.current().assets.find(asset => asset.id === "google").approved, false);
});
