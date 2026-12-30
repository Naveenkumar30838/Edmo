// Illustrative cost per registration in USD. The order reflects the type of event.
export function recommendChannels(brief) {
  const { program, audience, type, budget } = brief;
  const professional = /\b(mba|masters?|graduate|executive|professionals?|working|career)\b/i.test(program + " " + audience);
  const onCampus = ["Open house", "Campus tour"].includes(type);
  const event = type.toLowerCase();
  const channels = {
    google: {
      id: "google", name: "Google Search", cpr: 32,
      audience: audience + " · " + program + " event searches",
      reason: "Capture active intent on searches like “" + program + " " + event + "”."
    },
    linkedin: {
      id: "linkedin", name: "LinkedIn", cpr: 50,
      audience: audience + " · Relevant roles and fields of study",
      reason: professional
        ? "Reach professionals comparing " + program + " with other ways to advance their careers."
        : "Find alumni and early-career prospects through education and job filters."
    },
    meta: {
      id: "meta", name: "Meta Ads", cpr: 25,
      audience: audience + (onCampus ? " · Within commuting distance" : " · Related education interests"),
      reason: onCampus
        ? "Use campus photos and local targeting to encourage an in-person visit."
        : "Introduce the " + event + " to people who haven’t started searching for " + program + " yet."
    },
    retarget: {
      id: "retarget", name: "Retargeting", cpr: 20,
      audience: "Recent " + program + " visitors who haven’t registered",
      reason: "Remind interested visitors about the " + event + ". Exclude completed registrations."
    },
    youtube: {
      id: "youtube", name: "YouTube", cpr: 40,
      audience: audience + " · Education and student-life viewers",
      reason: "Preview " + (onCampus ? "the campus" : "a faculty Q&A") + " in a short clip before inviting viewers to the " + event + "."
    }
  };

  let order = ["google", "meta", "retarget", "youtube", "linkedin"];
  if (onCampus) {
    order = ["meta", "google", "retarget", "youtube", "linkedin"];
  } else if (professional) {
    order = ["google", "linkedin", "meta", "retarget", "youtube"];
  }

  const allocations = [0.4, 0.3, 0.2, 0.1, 0.2].map(share => Math.floor(budget * share));
  allocations[0] = budget - allocations[1] - allocations[2] - allocations[3];

  return order.map((id, i) => ({
    ...channels[id],
    budget: Math.max(1, allocations[i]),
    selected: i < 4 && allocations[i] > 0
  }));
}
