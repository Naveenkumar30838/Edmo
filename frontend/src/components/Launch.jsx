import { Check, CheckCircle2, ChevronRight, Rocket } from "lucide-react";
import { estimate, eventDate, eventTime, getTotals, money } from "../../../shared/plan.js";
import { AssetMark, CopyPreview } from "./Assets.jsx";
import "./Launch.css";

export default function Launch({ campaign, onLaunch, onBack, onNew, busy }) {
  const { brief, stage, assets, launch } = campaign;
  const { selected, spend, registrations } = getTotals(campaign.channels);
  const live = stage === "live";
  const shortfall = brief.goal - registrations;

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
      {shortfall > 0 && (
        <p className="notice">The forecast falls short of the goal by {shortfall}. {live ? "" : "You can still revise the channel plan before launch."}</p>
      )}
      <h3>{live ? "What went live" : "Included in this launch"}</h3>
      {assets.map(asset => {
        const channel = selected.find(item => item.id === asset.id);
        const approval = campaign.history.find(entry => entry.action === "Approved asset" && entry.detail === asset.name);
        return (
          <details key={asset.id}>
            <summary>
              <AssetMark id={asset.id} /> {asset.name}
              <span>{channel ? money(channel.budget) : "Shared"}</span>
              <Check size={17} className="green" /><ChevronRight />
            </summary>
            {channel && (
              <div className="channel-details">
                <p>{channel.audience}</p>
                <p>{estimate(channel)} estimated registrations at {money(channel.cpr)} each</p>
              </div>
            )}
            <CopyPreview asset={asset} copy={asset.copy} />
            {asset.source === "OpenRouter" && <p className="approval-note">AI generated</p>}
            {(asset.source === "Template" || asset.source === "Template fallback") && (
              <p className="approval-note">Template based</p>
            )}
            {approval && <p className="approval-note">Approved by {approval.user} on {new Date(approval.time).toLocaleString()}</p>}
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
