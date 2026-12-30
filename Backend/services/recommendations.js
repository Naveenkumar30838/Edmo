// Illustrative cost per registration in USD. The order reflects the type of event.
export function recommendChannels(brief) {
  const { program, audience, type, budget } = brief;
  const professional = /mba|masters?|graduate\b|executive|professional|working|career/i.test(program + " " + audience);
  const onCampus = ["Open house", "Campus tour"].includes(type);
  const event = type.toLowerCase();
  const channels = [
    {
      id: "google", name: "Google Search", cpr: 32,
      audience: audience + " · " + program + " event searches",
      reason: "Capture active intent on searches like “" + program + " " + event + "”."
    },
    {
      id: "linkedin", name: "LinkedIn", cpr: 50,
      audience: audience + " · Relevant roles and fields of study",
      reason: professional
        ? "Reach professionals comparing " + program + " with other ways to advance their careers."
        : "Find alumni and early-career prospects through education and job filters."
    },
    {
      id: "meta", name: "Meta Ads", cpr: 25,
      audience: audience + (onCampus ? " · Within commuting distance" : " · Related education interests"),
      reason: onCampus
        ? "Use campus photos and local targeting to encourage an in-person visit."
        : "Introduce the " + event + " to people who haven’t started searching for " + program + " yet."
    },
    {
      id: "retarget", name: "Retargeting", cpr: 20,
      audience: "Recent " + program + " visitors who haven’t registered",
      reason: "Remind interested visitors about the " + event + ". Exclude completed registrations."
    },
    {
      id: "youtube", name: "YouTube", cpr: 40,
      audience: audience + " · Education and student-life viewers",
      reason: "Preview " + (onCampus ? "the campus" : "a faculty Q&A") + " in a short clip before inviting viewers to the " + event + "."
    }
  ];

  const order = onCampus ? [2, 0, 3, 4, 1] : professional ? [0, 1, 2, 3, 4] : [0, 2, 3, 4, 1];
  const allocations = [0.4, 0.3, 0.2, 0.1, 0.2].map(share => Math.floor(budget * share));
  allocations[0] = budget - allocations[1] - allocations[2] - allocations[3];

  return order.map((index, i) => ({
    ...channels[index],
    budget: Math.max(1, allocations[i]),
    selected: i < 4 && allocations[i] > 0
  }));
}
