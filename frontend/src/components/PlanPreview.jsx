import { useState } from "react";
import Brief, { EXAMPLES } from "./Brief.jsx";
import ChannelPlan from "./ChannelPlan.jsx";
import { checkBrief } from "../../../shared/checks.js";
import { recommendChannels } from "../../../Backend/services/recommendations.js";
import "./CampaignPlanner.css";

export default function PlanPreview() {
  const [brief, setBrief] = useState(EXAMPLES[0]);
  const [channels, setChannels] = useState([]);
  const [error, setError] = useState("");

  function handleGenerate(e) {
    e.preventDefault();
    const issue = checkBrief(brief);
    if (issue) return setError(issue);

    setError("");
    setChannels(recommendChannels(brief));
    window.scrollTo(0, 0);
  }

  function handleEditBrief() {
    setChannels([]);
    window.scrollTo(0, 0);
  }

  return (
    <main className="main plan-preview">
      <div className="section-title">
        <img src="/mark.svg" alt="" width="32" height="32" />
        <strong>EDMO 360 · Connected University</strong>
        <span className="status">Preview</span>
      </div>
      <div className="page-heading">
        <div>
          <h1>{channels.length ? "Channel plan" : "Campaign planner"}</h1>
          <p>Explore budgets and registration estimates. Saving, approvals and launch require the API.</p>
        </div>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {channels.length ? (
        <ChannelPlan campaign={{ brief }} channels={channels} setChannels={setChannels} onBack={handleEditBrief} />
      ) : (
        <Brief brief={brief} setBrief={setBrief} onSubmit={handleGenerate} />
      )}
    </main>
  );
}
