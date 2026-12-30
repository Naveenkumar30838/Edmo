const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function readBudget(message) {
  const amount = message.match(/\$\s*([\d,.]+)(k)?\b/i);
  if (!amount) return null;

  const value = amount[1];
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value)) return null;
  const dollars = Number(value.replaceAll(",", "")) * (amount[2] ? 1000 : 1);
  if (!Number.isSafeInteger(dollars) || dollars < 1 || dollars > 10000000) return null;
  return dollars;
}

export function readEvent(message, now = new Date()) {
  const event = message.match(/\b(webinar|open house|campus tour|info session|workshop)\b/i);
  if (!event) return null;
  const type = event[1][0].toUpperCase() + event[1].slice(1).toLowerCase();
  const program = message.match(/(?:for|about)\s+(?:the\s+)?(.+?)(?=\s+(?:on|with|at|for)\s+|[,!.]|$)/i)?.[1];
  const budget = readBudget(message);
  if (message.includes("$") && !budget) return null;
  const goal = message.match(/([\d,]+)\s*(?:registrations|attendees|signups)/i);
  const date = message.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/i);
  const time = message.match(/\b(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);
  const brief = { type, program: program || "", title: program ? program + " " + type : "" };
  if (budget) brief.budget = budget;
  if (goal) brief.goal = Number(goal[1].replaceAll(",", ""));
  if (date) {
    const month = MONTHS.indexOf(date[1].toLowerCase());
    const day = Number(date[2]);
    let year = Number(date[3]) || now.getUTCFullYear();
    if (!date[3] && Date.UTC(year, month, day, 23, 59) < now.getTime()) year++;
    const chosen = new Date(Date.UTC(year, month, day));
    brief.date = chosen.getUTCMonth() === month ? chosen.toISOString().slice(0, 10) : "";
  }
  if (time) {
    const hour = Number(time[1]) % 12 + (time[3].toLowerCase() === "pm" ? 12 : 0);
    brief.time = String(hour).padStart(2, "0") + ":" + (time[2] || "00");
  }
  return brief;
}

export function channelChange(message, channels) {
  const text = message.toLowerCase();
  const matches = channels.filter(item => text.includes(item.id));
  if (matches.length !== 1) return null;
  const channel = matches[0];

  if (text.includes("$")) {
    const budget = readBudget(text);
    if (!budget || text.indexOf("$") !== text.lastIndexOf("$")) return null;
    return { ...channel, selected: true, budget };
  }
  if (/\b(remove|exclude|drop|deselect|disable)\b/.test(text)) return { ...channel, selected: false };
  if (/\b(add|include|select|enable)\b/.test(text)) return { ...channel, selected: true };
  return null;
}
