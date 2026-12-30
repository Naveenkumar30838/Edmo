export const EVENT_TYPES = ["Webinar", "Open house", "Info session", "Campus tour", "Workshop"];
export const TIME_ZONE = "America/New_York";

export function eventDate(date) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric"
  });
}

export function eventTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours % 12 || 12) + ":" + String(minutes).padStart(2, "0") + (hours < 12 ? " AM" : " PM") + " ET";
}

export function money(amount) {
  return "$" + Number(amount).toLocaleString("en-US");
}

export function estimate(channel) {
  return Math.floor(Number(channel.budget) / channel.cpr);
}

export function getTotals(channels) {
  let spend = 0;
  let registrations = 0;
  const selected = channels.filter(channel => channel.selected);

  for (const channel of selected) {
    spend += Number(channel.budget);
    registrations += estimate(channel);
  }

  return { spend, registrations, selected };
}

export function planIssue(channels, budget) {
  const { spend, selected } = getTotals(channels);
  if (!selected.length) return "Select at least one channel.";
  if (selected.some(channel => !Number.isSafeInteger(channel.budget) || channel.budget < 1)) {
    return "Enter a positive whole dollar amount for each selected channel.";
  }
  if (spend > budget) return "Reduce your spend by " + money(spend - budget) + " to stay within budget.";
  return "";
}

export function suggestIncrease(channels, goal, budget) {
  const { selected, spend, registrations } = getTotals(channels);
  const gap = goal - registrations;
  if (gap <= 0 || planIssue(channels, budget)) return null;

  // Existing remainders matter. A channel with $31 on a $32 CPR needs only $1 more.
  let best = null;
  for (const channel of selected) {
    const increase = gap * channel.cpr - channel.budget % channel.cpr;
    if (increase > budget - spend) continue;
    if (!best || increase < best.increase) {
      best = { id: channel.id, name: channel.name, budget: channel.budget + increase, increase };
    }
  }
  return best;
}
