import { EVENT_TYPES } from "../../../shared/plan.js";

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function readBudget(message) {
  const amount = message.match(/\$\s*([\d,.]+)(k)?\b/i);
  if (!amount) return null;

  const [, value, thousands] = amount;
  const plainNumber = /^\d+(\.\d+)?$/;
  const groupedNumber = /^\d{1,3}(,\d{3})+(\.\d+)?$/;
  if (!plainNumber.test(value) && !groupedNumber.test(value)) return null;

  let budget = Number(value.replaceAll(",", ""));
  if (thousands) budget *= 1000;

  if (!Number.isSafeInteger(budget) || budget < 1 || budget > 10000000) return null;
  return budget;
}

function readProgram(message) {
  const start = message.match(/\b(for|about)\s+(the\s+)?/i);
  if (!start) return "";

  const rest = message.slice(start.index + start[0].length);
  return rest.split(/\s+(on|with|at|for)\s+|[,!.]/i)[0].trim();
}

function readDate(message, now) {
  const date = message.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/i);
  if (!date) return null;

  const [, monthName, dayText, yearText] = date;
  const month = months.indexOf(monthName.toLowerCase());
  const day = Number(dayText);
  let year = Number(yearText) || now.getUTCFullYear();

  // Without a year, use the next occurrence of this date.
  if (!yearText && Date.UTC(year, month, day, 23, 59) < now.getTime()) {
    year++;
  }

  const eventDate = new Date(Date.UTC(year, month, day));
  if (eventDate.getUTCMonth() !== month) return "";
  return eventDate.toISOString().slice(0, 10);
}

function readTime(message) {
  const time = message.match(/\b(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);
  if (!time) return null;

  const [, hour, minutes = "00", period] = time;
  let hours = Number(hour);
  if (hours === 12) hours = 0;
  if (period.toLowerCase() === "pm") hours += 12;

  return String(hours).padStart(2, "0") + ":" + minutes;
}

export function readEvent(message, now = new Date()) {
  const text = " " + message.toLowerCase().replace(/\W+/g, " ") + " ";
  const type = EVENT_TYPES.find(event => text.includes(" " + event.toLowerCase() + " "));
  if (!type) return null;

  const program = readProgram(message);
  const brief = { type, program, title: "" };
  if (program) brief.title = program + " " + type;

  if (message.includes("$")) {
    const budget = readBudget(message);
    if (!budget) return null;
    brief.budget = budget;
  }

  const goal = message.match(/([\d,]+)\s*(registrations|attendees|signups)/i);
  if (goal) brief.goal = Number(goal[1].replaceAll(",", ""));

  const date = readDate(message, now);
  const time = readTime(message);
  if (date !== null) brief.date = date;
  if (time) brief.time = time;

  return brief;
}

export function channelChange(message, channels) {
  const text = message.toLowerCase();
  const matches = channels.filter(channel => text.includes(channel.id));
  if (matches.length !== 1) return null;

  const channel = matches[0];
  if (text.includes("$")) {
    if (text.indexOf("$") !== text.lastIndexOf("$")) return null;

    const budget = readBudget(text);
    if (!budget) return null;
    return { ...channel, selected: true, budget };
  }

  if (/\b(remove|exclude|drop|deselect|disable)\b/.test(text)) {
    return { ...channel, selected: false };
  }

  if (/\b(add|include|select|enable)\b/.test(text)) {
    return { ...channel, selected: true };
  }

  return null;
}
