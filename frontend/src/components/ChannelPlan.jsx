import { Check, CircleAlert, DollarSign, Pencil, Save, SlidersHorizontal } from "lucide-react";
import { estimate, getTotals, money, planIssue, suggestIncrease } from "../../../shared/plan.js";
import "./ChannelPlan.css";

export function ChannelMark({ id }) {
  if (id === "google") return <span className="mark google" aria-hidden="true">G</span>;
  if (id === "linkedin") return <span className="mark linkedin" aria-hidden="true">in</span>;
  if (id === "meta") return <span className="mark meta" aria-hidden="true">∞</span>;
  if (id === "youtube") return <span className="mark youtube" aria-hidden="true">▶</span>;
  return <span className="mark retarget" aria-hidden="true">◎</span>;
}

export default function ChannelPlan({ campaign, channels, setChannels, dirty, onSave, onBack, busy }) {
  const { goal, budget } = campaign.brief;
  const { spend, registrations, selected } = getTotals(channels);
  const issue = planIssue(channels, budget);
  const gap = goal - registrations;
  const suggestion = suggestIncrease(channels, goal, budget);
  const percent = Math.round(registrations / goal * 100);
  let goalMessage = "On target";
  if (gap > 0) goalMessage = gap + " short";
  if (gap < 0) goalMessage = Math.abs(gap) + " above target";

  let planLabel = "Approve plan";
  if (campaign.stage === "review" && !dirty) planLabel = "Review assets";
  if (busy) planLabel = "Saving…";

  function handleChange(id, field, value) {
    setChannels(prev => prev.map(channel => channel.id === id ? { ...channel, [field]: value } : channel));
  }

  return (
    <div className="plan-layout">
      <section className="options">
        {channels.map(channel => (
          <article key={channel.id} className={"card option" + (channel.selected ? " selected" : "")}>
            <label className="option-heading">
              <input type="checkbox" disabled={busy} checked={channel.selected} onChange={e => handleChange(channel.id, "selected", e.target.checked)} />
              <ChannelMark id={channel.id} />
              <strong>{channel.name}</strong>
              <span>{money(channel.cpr)} / registration</span>
            </label>
            <div className="option-grid">
              <div>
                <p><b>Audience</b> {channel.audience}</p>
                <p><b>Why here?</b> {channel.reason}</p>
              </div>
              <div>
                <label>Budget
                  <span className="field">
                    <DollarSign />
                    <input type="number" disabled={busy} min="0" max="10000000" aria-label={channel.name + " budget"}
                      value={channel.budget} onChange={e => handleChange(channel.id, "budget", e.target.value === "" ? "" : Number(e.target.value))} />
                  </span>
                </label>
                <p className="estimate">≈ {Math.max(0, estimate(channel))} registrations</p>
              </div>
            </div>
          </article>
        ))}
      </section>

      <aside className="card summary">
        <div className="section-title"><SlidersHorizontal /><h2>Plan forecast</h2></div>
        <span>Estimated registrations</span>
        <div className="score">{registrations} <span>/ {goal} goal</span></div>
        <progress value={Math.max(0, registrations)} max={goal} />
        <p className={gap > 0 ? "amber" : "green"}>{percent}% of goal · {goalMessage}</p>
        {suggestion && <button className="secondary" disabled={busy}
          onClick={() => handleChange(suggestion.id, "budget", suggestion.budget)}>
          Add {money(suggestion.increase)} to {suggestion.name} to meet goal
        </button>}
        {gap > 0 && !suggestion && !issue && <p className="muted">Try shifting spend to a lower-cost channel to close the gap.</p>}
        <dl className="stats">
          <div><dt>Channels</dt><dd>{selected.length} of {channels.length}</dd></div>
          <div><dt>Selected spend</dt><dd>{money(spend)}</dd></div>
          <div><dt>Budget cap</dt><dd>{money(budget)}</dd></div>
          <div><dt>Remaining</dt><dd>{money(budget - spend)}</dd></div>
        </dl>
        <p className="muted">Each estimate divides spend by a fictional cost per registration and rounds down. Audiences may overlap.</p>
        {issue && <p role="alert" className="notice"><CircleAlert /> {issue}</p>}
        {onSave && <button className="primary" disabled={busy || !!issue} onClick={() => onSave(true)}>
          <Check /> {planLabel}
        </button>}
        {dirty && <button className="secondary" disabled={busy} onClick={() => onSave(false)}><Save /> Save changes</button>}
        <button className="plain" onClick={onBack} disabled={busy}><Pencil /> Edit brief</button>
      </aside>
    </div>
  );
}
