import { Check, CheckCircle2, ChevronRight, Rocket } from "lucide-react";
import { eventDate, eventTime, getTotals, money } from "../../../shared/plan.js";
import { AssetMark, CopyPreview } from "./Assets.jsx";
import "./Launch.css";

export default function Launch({ campaign, onLaunch, onBack, onNew, busy }) {
  const { brief, stage, assets, launch } = campaign;
  const { selected, spend, registrations } = getTotals(campaign.channels);
  const live = stage === "live";

  return (
    <section className="card launch">
      <div className="section-title">
        <CheckCircle2 className="green" />
        <h2>{live ? "Launch complete" : "Ready for launch"}</h2>
        <span className="status good">{live ? "Simulated" : "All assets approved"}</span>
      </div>
      <h3>{brief.title}</h3>
      <p>{eventDate(brief.date)} · {eventTime(brief.time)} · {brief.program}</p>
      <div className="metrics">
        <div><span>Paid channels</span><strong>{selected.length}</strong></div>
        <div><span>Spend</span><strong>{money(spend)}</strong></div>
        <div><span>Estimated registrations</span><strong>{registrations} / {brief.goal}</strong></div>
      </div>
      <h3>{live ? "What went live" : "Included in this launch"}</h3>
      {assets.map(asset => {
        const channel = selected.find(item => item.id === asset.id);
        return (
          <details key={asset.id}>
            <summary>
              <AssetMark id={asset.id} /> {asset.name}
              <span>{channel ? money(channel.budget) : "Shared"}</span>
              <Check size={17} className="green" /><ChevronRight />
            </summary>
            <CopyPreview asset={asset} copy={asset.copy} />
          </details>
        );
      })}
      <p className="muted">{live ? "Simulated on " + new Date(launch.time).toLocaleString() + ". " : ""}No ads will run, no emails will be sent and no money will be spent.</p>
      <div className="actions">
        {live ? <button className="primary" onClick={onNew}>Plan another campaign</button> : <>
          <button className="plain" disabled={busy} onClick={onBack}>Review assets</button>
          <button className="primary" disabled={busy} onClick={onLaunch}><Rocket /> Launch campaigns</button>
        </>}
      </div>
    </section>
  );
}
