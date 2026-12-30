import { Check, CheckCircle2, Circle, CircleAlert, FileInput, Globe, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { checkAsset, FIELDS } from "../../../shared/checks.js";
import { ChannelMark } from "./ChannelPlan.jsx";
import "./Assets.css";

const LABELS = { headline: "Headline", description: "Description", button: "Button text", consentLabel: "Consent label" };

export function AssetMark({ id }) {
  if (id === "landing") return <Globe className="asset-icon" />;
  if (id === "form") return <FileInput className="asset-icon" />;
  return <ChannelMark id={id} />;
}

export function CopyPreview({ asset, copy }) {
  return (
    <div className={"copy-preview " + asset.id}>
      <small>{asset.id === "google" ? "Sponsored · " : ""}Connected University · example.edu</small>
      <h3>{copy.headline}</h3>
      {copy.description && <p>{copy.description}</p>}
      {asset.id === "form" && <>
        <input disabled placeholder="Full name" aria-label="Full name preview" />
        <input disabled placeholder="Email address" aria-label="Email address preview" />
        {copy.emailConsent && <label className="check-row"><input type="checkbox" disabled />{copy.consentLabel}</label>}
      </>}
      {copy.button && <span className="preview-button">{copy.button}</span>}
    </div>
  );
}

function AssetStatus({ item }) {
  if (item.approved) return <CheckCircle2 aria-label="Approved" className="green" />;

  const errors = checkAsset(item.id, item.copy);
  if (Object.keys(errors).length) return <CircleAlert aria-label="Needs changes" className="amber" />;
  return <Circle aria-label="Draft" />;
}

export default function Assets({ campaign, asset, onSelect, copy, setCopy, onAction, dirty, busy, onBack, onNext }) {
  const assets = campaign.assets.map(item => {
    if (item.id === asset.id && dirty) return { ...item, copy, approved: false };
    return item;
  });
  const approved = assets.filter(item => item.approved).length;
  const errors = checkAsset(asset.id, copy);
  const valid = !Object.keys(errors).length;
  const isApproved = asset.approved && !dirty;

  let status = "Draft";
  if (asset.source === "Edited") status = "Edited";
  if (isApproved) status = "Approved";
  if (dirty) status = "Unsaved";

  let approvalLabel = "Approve asset";
  if (dirty) approvalLabel = "Save & approve";
  if (isApproved) approvalLabel = "Approved";
  if (busy) approvalLabel = "Saving…";

  function handleChange(e) {
    const { name, value, checked, type } = e.target;
    setCopy(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  }

  return (
    <div className="review-layout">
      <aside className="card asset-list">
        <div className="asset-progress"><strong>Assets</strong><span>{approved} of {assets.length} approved</span></div>
        <progress value={approved} max={assets.length} />
        {assets.map(item => (
          <button key={item.id} className={asset.id === item.id ? "current" : ""} onClick={() => onSelect(item)} disabled={busy}>
            <AssetMark id={item.id} /> {item.name}
            <AssetStatus item={item} />
          </button>
        ))}
        <button className="secondary" disabled={busy || dirty || approved !== assets.length} onClick={onNext}>Review launch</button>
        <button className="plain" disabled={busy} onClick={onBack}>Back to channel plan</button>
      </aside>

      <section className="card editor">
        <div className="section-title">
          <AssetMark id={asset.id} /><h2>{asset.name}</h2>
          <span className={"status " + (isApproved ? "good" : "")}>{status}</span>
        </div>
        {asset.source === "OpenRouter" && <p className="draft-source">Generated with OpenRouter · {asset.model}</p>}
        {asset.source === "Template" && <p className="draft-source">Generated offline from your event brief</p>}
        {asset.source === "Template fallback" && (
          <p className="draft-source">OpenRouter returned no usable copy for this asset. You can review the offline draft or regenerate it.</p>
        )}
        {Object.entries(FIELDS[asset.id]).map(([name, limit]) => {
          const Field = name === "description" || name === "consentLabel" ? "textarea" : "input";
          return (
            <label key={name}>
              <span>{LABELS[name]} <small className={errors[name] ? "red" : ""}>{Array.from(copy[name]).length} / {limit}</small></span>
              <Field name={name} disabled={busy} rows={asset.id === "landing" ? 5 : 3} value={copy[name]} onChange={handleChange} aria-invalid={!!errors[name]} />
              {errors[name] && <span className="red">{errors[name]}</span>}
            </label>
          );
        })}
        {asset.id === "form" && <label className="check-row"><input type="checkbox" disabled={busy} name="emailConsent" checked={copy.emailConsent} onChange={handleChange} /> Include email consent checkbox</label>}
        {valid ? <p className="checks green"><ShieldCheck /> Copy checks passed</p>
          : <p className="notice" role="alert"><CircleAlert /> {errors.promise || errors.emailConsent || "Resolve the highlighted fields before approval."}</p>}
        {dirty && asset.approved && <p className="muted">Saving this edit will reset approval for this asset.</p>}
        <div className="actions">
          <button className="secondary" disabled={busy} onClick={() => onAction("regenerate")}><RefreshCw /> Regenerate</button>
          {dirty && <button className="secondary" disabled={busy} onClick={() => onAction("edit")}><Save /> Save edit</button>}
          <button className="primary" disabled={busy || isApproved || !valid} onClick={() => onAction("approve")}>
            <Check /> {approvalLabel}
          </button>
        </div>
        <h3 className="preview-heading">Preview</h3>
        <CopyPreview asset={asset} copy={copy} />
      </section>
    </div>
  );
}
