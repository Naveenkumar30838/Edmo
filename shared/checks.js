import { EVENT_TYPES, TIME_ZONE } from "./plan.js";

export const FIELDS = {
  google: { headline: 30, description: 90 },
  linkedin: { headline: 70, description: 150 },
  meta: { headline: 40, description: 125 },
  retarget: { headline: 30, description: 90 },
  youtube: { headline: 40, description: 90 },
  landing: { headline: 100, description: 550, button: 32 },
  form: { headline: 80, button: 32, consentLabel: 160 }
};

export function checkEventDate(date, time) {
  if (typeof date !== "string" || typeof time !== "string") return "Choose an event date and time.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return "Choose an event date and time.";
  }

  // Try both Eastern offsets. A skipped hour in March has no matching instant.
  const local = date + "T" + time;
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  });
  for (const offset of ["-04:00", "-05:00"]) {
    const instant = new Date(local + offset);
    if (isNaN(instant) || format.format(instant).replace(" ", "T") !== local) continue;
    return instant > new Date() ? "" : "Choose a future event time in Eastern time.";
  }
  return "Choose a valid date and time in Eastern time.";
}

function visibleText(value) {
  return value.normalize("NFKC").replace(/[\p{Cf}\uFE00-\uFE0F]/gu, "").trim();
}

export function checkBrief(brief) {
  if (!brief || !EVENT_TYPES.includes(brief.type)) return "Choose the event type.";
  for (const [field, limit] of Object.entries({ program: 70, title: 100, audience: 180 })) {
    const value = brief[field];
    if (typeof value !== "string" || !visibleText(value) || value.length > limit) {
      return `Enter a ${field} of up to ${limit} characters.`;
    }
  }
  if (!Number.isSafeInteger(brief.goal) || brief.goal < 1 || brief.goal > 1000000) {
    return "Enter a registration goal between 1 and 1,000,000.";
  }
  if (!Number.isSafeInteger(brief.budget) || brief.budget < 1 || brief.budget > 10000000) {
    return "Enter a budget of $1 to $10,000,000 in whole dollars.";
  }
  return checkEventDate(brief.date, brief.time);
}

export function promisesOutcome(text) {
  const copy = visibleText(text).toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\b100\s*(%|percent)\s+online\b/g, "online")
    .replace(/[^\p{L}\d%]+/gu, " ").trim();

  // A promise and an outcome can be in different fields or in either order.
  const promises = [
    "guarantee", "guarantees", "guaranteed", "guaranteeing", "promise", "promises",
    "promised", "assured", "assure", "certain", "automatic", "automatically",
    "definitely", "100 percent", "100%", "100 %", "surefire", "locked in",
    "ensure", "ensures", "ensured", "sure thing", "assures", "assure you"
  ];
  const outcomes = [
    "admission", "admissions", "admitted", "acceptance", "accepted", "entry", "get in",
    "enrollment", "seat", "spot", "offer", "placement", "placements", "employment",
    "hired", "job", "jobs", "salary", "income", "earnings", "promotion", "raise",
    "career", "scholarship", "scholarships", "degree", "graduation", "graduate",
    "success", "results", "outcomes", "financial aid", "funding", "visa", "internship"
  ];

  const sentence = " " + copy + " ";
  const hasPromise = promises.some(word => sentence.includes(" " + word + " "));
  const hasOutcome = outcomes.some(word => sentence.includes(" " + word + " "));
  if (hasPromise && hasOutcome) return true;

  const directClaims = [
    "we guarantee", "we promise", "guaranteed", "a job is waiting for you",
    "youre admitted", "you are admitted", "youre accepted", "you are accepted",
    "get admitted", "get accepted", "get hired", "land a job", "double your salary",
    "secure your admission", "ensure admission", "admission is yours", "admission is secured",
    "we will admit you", "we will accept you", "well admit you", "well accept you",
    "we will get you a job", "well get you a job", "earn a six figure salary"
  ];
  if (directClaims.some(claim => sentence.includes(" " + claim + " "))) return true;

  // A universal claim can promise a result without using the word "guarantee".
  const group = /\b(everyone|everybody|anyone|(all|every|each) (applicants?|students?|graduates?|participants?|attendees?|registrants?|candidates?))\b/;
  const admission = /\b(gets? in(?! touch)|gets? (accepted|admitted|hired)|(is|are) (accepted|admitted|hired)|gains? (admission|entry))\b/;
  const award = /\b(gets?|receives?|wins?|secures?|lands?|earns?|is awarded|are awarded) (an? |the )?(full |paid |merit |tuition |job |admission ){0,2}(scholarships?|jobs?|offers?|internships?|placements?|financial aid|funding|admission|acceptance|promotions?|raises?|degrees?)\b/;
  if (group.test(copy) && (admission.test(copy) || award.test(copy))) return true;
  if (/\b(we|our university) (will )?(admit|accept|hire)s? (everyone|everybody|all applicants|every applicant)\b/.test(copy)) return true;

  // Catch direct future claims while allowing “you will meet the admissions team”.
  const subject = /\b(youll|you will|you are going to|everyone will|every applicant will|every graduate will|all applicants will|all students will)\b/;
  const result = /\b(accepted|admitted|get in|earn|graduate|succeed|hired|a job|a scholarship|a raise|a promotion|a salary|gain admission|get admission|receive admission)\b/;
  return subject.test(copy) && result.test(copy);
}

function hasEmailConsent(label) {
  if (typeof label !== "string") return false;
  const text = visibleText(label).toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z]+/g, " ").trim();

  if (!/\be ?mails?\b/.test(text)) return false;
  if (/\b(no|not|never|dont|cannot|cant|decline|refuse|stop|unsubscribe|opt out|disagree|without)\b/.test(text)) {
    return false;
  }
  return /\b(i agree|i allow|i consent|i opt in|may email me|send me|subscribe me|sign me up|i want to receive|yes please)\b/.test(text);
}

export function checkAsset(id, copy) {
  const errors = {};
  const fields = Object.keys(FIELDS[id]);
  for (const field of fields) {
    const value = copy[field];
    const limit = FIELDS[id][field];
    if (typeof value !== "string" || !visibleText(value)) {
      errors[field] = "This field is required.";
    } else if (Array.from(value).length > limit) {
      errors[field] = `Shorten this to ${limit} characters or fewer.`;
    }
  }

  if (id === "form") {
    if (copy.emailConsent !== true || !hasEmailConsent(copy.consentLabel)) {
      errors.emailConsent = "Include a checkbox with an explicit opt-in, such as “I agree to receive emails.”";
    }
  }
  if (promisesOutcome(fields.map(field => copy[field]).join(" "))) {
    errors.promise = "Remove promises of admission or guaranteed outcomes.";
  }
  return errors;
}
