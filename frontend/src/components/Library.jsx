import { ChevronRight, Clock3, FolderOpen, History } from "lucide-react";
import { eventDate } from "../../../shared/plan.js";
import "./Library.css";

export default function Library({ campaigns, activity, onOpen, onNew }) {
  if (!campaigns.length) {
    return (
      <div className="card empty">
        {activity ? <History /> : <FolderOpen />}
        <h2>{activity ? "No activity yet" : "No saved campaigns yet"}</h2>
        <p>Generate a channel plan to start a campaign and its activity log.</p>
        <button className="primary" onClick={onNew}>New campaign</button>
      </div>
    );
  }

  if (activity) {
    const history = campaigns.flatMap(campaign => campaign.history.map(log => ({ ...log, campaign })));
    history.sort((a, b) => b.time.localeCompare(a.time));
    return (
      <section className="card library">
        {history.map((entry, i) => (
          <button key={i} onClick={() => onOpen(entry.campaign)}>
            <Clock3 />
            <div><strong>{entry.action}</strong><p>{entry.campaign.brief.title} · {entry.detail}</p></div>
            <div><span>{entry.user}</span><p>{new Date(entry.time).toLocaleString()}</p></div>
          </button>
        ))}
      </section>
    );
  }

  return (
    <section className="card library">
      {campaigns.map(campaign => (
        <button key={campaign.id} onClick={() => onOpen(campaign)}>
          <FolderOpen />
          <div><strong>{campaign.brief.title}</strong><p>{campaign.brief.program} · {eventDate(campaign.brief.date)}</p></div>
          <span className={"status " + (campaign.stage === "live" ? "good" : "")}>
            {{ plan: "Channel plan", review: "Asset review", live: "Launched" }[campaign.stage]}
          </span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}
