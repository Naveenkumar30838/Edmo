import { useEffect, useState } from "react";
import axios from "axios";
import {
  Check, ChevronDown, ChevronRight, CircleAlert, FlaskConical,
  LayoutTemplate, Menu, Plus, Sparkles, X
} from "lucide-react";
import Sidebar from "./Sidebar.jsx";
import Brief, { EMPTY_BRIEF, EXAMPLES } from "./Brief.jsx";
import ChannelPlan from "./ChannelPlan.jsx";
import Assets from "./Assets.jsx";
import Launch from "./Launch.jsx";
import Library from "./Library.jsx";
import Assistant from "./Assistant.jsx";
import PlannerDialogs from "./PlannerDialogs.jsx";
import { eventDate, eventTime, getTotals, money, planIssue } from "../../../shared/plan.js";
import { checkAsset, checkBrief } from "../../../shared/checks.js";
import "./CampaignPlanner.css";

const BASE_URL = (import.meta.env.VITE_BASE_URL || "").trim().replace(/\/+$/, "");
const STEPS = ["Event brief", "Channel plan", "Review assets", "Launch"];
const TITLES = {
  brief: "New campaign",
  plan: "Channel plan",
  review: "Review assets",
  launch: "Review launch",
  live: "Campaign launched",
  library: "All campaigns",
  activity: "Activity log"
};

export default function CampaignPlanner({ user, onSwitch }) {
  const [campaigns, setCampaigns] = useState([]);
  const [campaign, setCampaign] = useState(null);
  const [page, setPage] = useState("brief");
  const [brief, setBrief] = useState(EXAMPLES[0]);
  const [channels, setChannels] = useState([]);
  const [asset, setAsset] = useState(null);
  const [copy, setCopy] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showChat, setShowChat] = useState(false);

  const step = ["brief", "plan", "review", "launch", "live"].indexOf(page);
  const title = page === "brief" && campaign ? "Edit event brief" : TITLES[page];
  const planChanged = page === "plan" && JSON.stringify(channels) !== JSON.stringify(campaign?.channels);
  const copyChanged = page === "review" && JSON.stringify(copy) !== JSON.stringify(asset?.copy);
  const briefChanged = campaign && JSON.stringify(brief) !== JSON.stringify(campaign.brief);
  const ready = campaign?.assets.length > 0 && campaign.assets.every(item => item.approved) && !copyChanged;

  useEffect(() => {
    async function loadCampaigns() {
      try {
        const res = await axios.get(BASE_URL + "/api/campaigns", { withCredentials: true });
        const campaignList = res.data.campaigns;
        setCampaigns(campaignList);

        const activeId = localStorage.getItem("activeCampaign");
        const active = campaignList.find(item => item.id === activeId);
        if (active) {
          openCampaign(active);
          return;
        }

        const savedBrief = sessionStorage.getItem("eventBrief");
        if (savedBrief) setBrief(JSON.parse(savedBrief));
      } catch (err) {
        setError(err.response?.data?.error || "Could not load campaigns. Please reload the page.");
      } finally {
        setLoading(false);
      }
    }

    loadCampaigns();
  }, []);

  useEffect(() => {
    if (loading || campaign || page !== "brief") return;
    sessionStorage.setItem("eventBrief", JSON.stringify(brief));
  }, [brief, page, campaign, loading]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(timeout);
  }, [toast]);

  function showPage(nextPage) {
    setPage(nextPage);
    setError("");
    setModal(null);
    setShowMenu(false);
    if (["library", "activity", "live"].includes(nextPage)) setShowChat(false);
    window.scrollTo(0, 0);
  }

  function startCampaign(example = EMPTY_BRIEF) {
    localStorage.removeItem("activeCampaign");
    setCampaign(null);
    setBrief(example);
    setChannels([]);
    setAsset(null);
    setCopy(null);
    showPage("brief");
  }

  function selectAsset(item) {
    setAsset(item);
    setCopy(item.copy);
    setError("");
  }

  function openCampaign(item) {
    localStorage.setItem("activeCampaign", item.id);
    setCampaign(item);
    setBrief(item.brief);
    setChannels(item.channels);
    setAsset(null);
    setCopy(null);
    if (item.assets.length) {
      const pending = item.assets.find(draft => !draft.approved);
      selectAsset(pending || item.assets[0]);
    }
    const allApproved = item.stage === "review" && item.assets.every(draft => draft.approved);
    showPage(allApproved ? "launch" : item.stage);
  }

  function updateCampaign(saved) {
    setCampaign(saved);
    setCampaigns(prev => [saved, ...prev.filter(item => item.id !== saved.id)]);
  }

  function confirmAction(title, description, label, action) {
    setModal({ title, description, label, action });
  }

  function leaveEditor(action) {
    if (busy) return;
    if (!briefChanged && !planChanged && !copyChanged) return action();

    confirmAction("Discard unsaved changes?", "The last saved version will remain available.", "Discard changes", () => {
      setBrief(campaign.brief);
      setChannels(campaign.channels);
      if (asset) setCopy(asset.copy);
      action();
    });
  }

  function handleNavigation(nextPage) {
    if (nextPage === "planner") {
      showPage(step >= 0 ? page : campaign?.stage || "brief");
      return;
    }
    leaveEditor(() => showPage(nextPage));
  }

  // EVENT BRIEF
  function handleGenerate(e) {
    e?.preventDefault();
    if (busy) return;
    const issue = checkBrief(brief);
    if (issue) return setError(issue);
    if (campaign && !briefChanged) return showPage("plan");

    if (campaign) {
      confirmAction("Replace this plan?", "Updating the brief clears existing budgets, approvals and drafts.", "Update plan", saveBrief);
      return;
    }
    saveBrief();
  }

  async function saveBrief() {
    try {
      setBusy(true);
      setError("");
      let res;
      if (campaign) {
        res = await axios.put(
          `${BASE_URL}/api/campaigns/${campaign.id}/brief`,
          { brief, revision: campaign.revision },
          { withCredentials: true }
        );
      } else {
        res = await axios.post(BASE_URL + "/api/campaigns", { brief }, { withCredentials: true });
      }

      sessionStorage.removeItem("eventBrief");
      updateCampaign(res.data.campaign);
      openCampaign(res.data.campaign);
    } catch (err) {
      setError(err.response?.data?.error || "Could not save your brief.");
    } finally {
      setBusy(false);
    }
  }

  // CHANNEL PLAN
  function handlePlan(approve, fromChat = false) {
    if (busy) return;
    if (approve && campaign.stage === "review" && !planChanged) return showPage("review");
    const issue = planIssue(channels, brief.budget);
    if (approve && issue) return setError(issue);

    if (campaign.stage === "review" || fromChat) {
      const { selected, spend } = getTotals(channels);
      const warning = campaign.stage === "review" ? "This replaces existing drafts and approvals. " : "";
      confirmAction(
        approve ? "Approve this plan?" : "Replace the current plan?",
        warning + `${selected.length} channels selected for ${money(spend)}.`,
        approve ? "Confirm approval" : "Save plan",
        () => savePlan(approve)
      );
      return;
    }
    savePlan(approve);
  }

  async function savePlan(approve) {
    try {
      setBusy(true);
      setError("");
      const url = `${BASE_URL}/api/campaigns/${campaign.id}`;
      let saved = campaign;
      if (planChanged) {
        const choices = channels.map(({ id, budget, selected }) => ({ id, budget, selected }));
        const res = await axios.put(
          url + "/plan",
          { channels: choices, revision: campaign.revision },
          { withCredentials: true }
        );
        saved = res.data.campaign;
        updateCampaign(saved);
        setChannels(saved.channels);
      }

      // A saved edit has a new revision. Approve that exact version.
      if (approve) {
        const res = await axios.post(
          url + "/approve",
          { revision: saved.revision },
          { withCredentials: true }
        );
        saved = res.data.campaign;
        updateCampaign(saved);
      }
      openCampaign(saved);
      setToast(approve ? "Plan approved. Drafts are ready." : "Changes saved");
    } catch (err) {
      setError(err.response?.data?.error || "Could not save the plan.");
    } finally {
      setBusy(false);
    }
  }

  // ASSET REVIEW
  function handleChatEdit(action, text) {
    if (action === "approve" || action === "regenerate") {
      handleAsset(action, true);
      return;
    }

    setCopy(prev => ({ ...prev, [action]: text }));
    setError("");
  }

  function handleAsset(action, fromChat = false) {
    if (busy) return;
    if (action === "approve") {
      const issue = Object.values(checkAsset(asset.id, copy))[0];
      if (issue) return setError(issue);
      if (asset.approved && !copyChanged) return setError("This asset is already approved.");
      if (fromChat) {
        confirmAction("Approve " + asset.name + "?", copy.headline, "Confirm approval", () => saveAsset(action));
        return;
      }
    }

    if (action === "regenerate" && (copyChanged || asset.approved || asset.source === "Edited")) {
      confirmAction("Replace this draft?", "Regenerating replaces your copy and clears its approval.", "Regenerate", () => saveAsset(action));
      return;
    }
    saveAsset(action);
  }

  async function saveAsset(action) {
    try {
      setBusy(true);
      setError("");
      const url = `${BASE_URL}/api/campaigns/${campaign.id}/assets/${asset.id}`;
      let saved = campaign;

      if (action === "edit" || (copyChanged && action === "approve")) {
        const res = await axios.post(
          url + "/edit",
          { copy, revision: saved.revision },
          { withCredentials: true }
        );
        saved = res.data.campaign;
        updateCampaign(saved);
        selectAsset(saved.assets.find(item => item.id === asset.id));
      }

      if (action !== "edit") {
        const res = await axios.post(
          url + "/" + action,
          { revision: saved.revision },
          { withCredentials: true }
        );
        saved = res.data.campaign;
        updateCampaign(saved);
      }

      const updated = saved.assets.find(item => item.id === asset.id);
      const next = saved.assets.find(item => !item.approved);
      selectAsset(action === "approve" && next ? next : updated);
      if (action === "approve" && !next) showPage("launch");

      const messages = { approve: asset.name + " approved", edit: "Edit saved", regenerate: "New draft generated" };
      setToast(messages[action]);
    } catch (err) {
      setError(err.response?.data?.error || "Could not update this asset.");
    } finally {
      setBusy(false);
    }
  }

  // LAUNCH
  function handleLaunch() {
    if (!ready || busy) return;
    const { spend, selected } = getTotals(campaign.channels);
    confirmAction(
      "Launch these campaigns?",
      `Simulate ${selected.length} paid channels for ${money(spend)}. The plan becomes read-only. No money will be spent.`,
      "Confirm launch",
      launchCampaign
    );
  }

  async function launchCampaign() {
    try {
      setBusy(true);
      setError("");
      const res = await axios.post(`${BASE_URL}/api/campaigns/${campaign.id}/launch`, {
        revision: campaign.revision,
        confirm: true
      }, { withCredentials: true });
      updateCampaign(res.data.campaign);
      openCampaign(res.data.campaign);
    } catch (err) {
      setError(err.response?.data?.error || "Could not launch this campaign.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="loading">Loading campaigns…</main>;

  const canChat = step >= 0 && step < 4;

  return (
    <div className="workspace">
      <Sidebar
        user={user}
        page={page}
        total={campaigns.length}
        showMenu={showMenu}
        onClose={() => setShowMenu(false)}
        onPage={handleNavigation}
        onNew={() => leaveEditor(() => startCampaign())}
        onModal={setModal}
        busy={busy}
      />

      <div className="content">
        <header className="topbar">
          <button className="menu icon-button" aria-label="Open menu" onClick={() => setShowMenu(true)}><Menu /></button>
          <span className="crumb">Workspace <ChevronRight /></span>
          <b>{step >= 0 ? "Campaign planner" : title}</b>
          <span className="simulation"><FlaskConical /> Simulation mode</span>
          {canChat && (
            <button className="assistant-button" onClick={() => setShowChat(prev => !prev)}>
              <Sparkles /> Ask planner
            </button>
          )}
        </header>

        {error && (
          <div className="error-bar" role="alert">
            <CircleAlert /> {error}
            <button onClick={() => setError("")} aria-label="Dismiss"><X /></button>
          </div>
        )}
        {toast && <div className="toast" role="status"><Check /> {toast}</div>}

        <main className="main">
          <div className="page-heading">
            <div>
              <h1>{title}</h1>
              {page === "brief" && <p>Tell us about your event to get a tailored campaign plan.</p>}
              {step > 0 && step < 4 && <p>{campaign.brief.title} · {eventDate(campaign.brief.date)} · {eventTime(campaign.brief.time)}</p>}
            </div>
            {page === "brief" && !campaign && (
              <button className="secondary" onClick={() => setModal("examples")}>
                <LayoutTemplate /> Load example <ChevronDown />
              </button>
            )}
            {step < 0 && <button className="primary" onClick={() => startCampaign()}><Plus /> New campaign</button>}
          </div>

          {step >= 0 && (
            <ol className="steps">
              {STEPS.map((name, i) => (
                <li key={name} aria-current={i === step ? "step" : undefined} className={i < step ? "complete" : i === step ? "active" : ""}>
                  <span>{i < step ? <Check /> : i + 1}</span> {name}
                </li>
              ))}
            </ol>
          )}

          {page === "brief" && (
            <Brief brief={brief} setBrief={setBrief} existing={!!campaign} busy={busy} onSubmit={handleGenerate} />
          )}
          {page === "plan" && (
            <ChannelPlan
              campaign={campaign}
              channels={channels}
              setChannels={setChannels}
              dirty={planChanged}
              busy={busy}
              onSave={handlePlan}
              onBack={() => leaveEditor(() => showPage("brief"))}
            />
          )}
          {page === "review" && (
            <Assets
              campaign={campaign}
              asset={asset}
              copy={copy}
              setCopy={setCopy}
              onSelect={item => leaveEditor(() => selectAsset(item))}
              dirty={copyChanged}
              busy={busy}
              onAction={handleAsset}
              onBack={() => leaveEditor(() => showPage("plan"))}
              onNext={() => showPage("launch")}
            />
          )}
          {(page === "launch" || page === "live") && (
            <Launch
              campaign={campaign}
              busy={busy}
              onLaunch={handleLaunch}
              onBack={() => showPage("review")}
              onNew={() => startCampaign()}
            />
          )}
          {step < 0 && (
            <Library campaigns={campaigns} onNew={() => startCampaign()} activity={page === "activity"} onOpen={openCampaign} />
          )}
        </main>
      </div>

      {canChat && showChat && (
        <Assistant
          page={page}
          busy={busy}
          onClose={() => setShowChat(false)}
          setBrief={setBrief}
          channels={channels}
          setChannels={setChannels}
          onGenerate={() => handleGenerate()}
          onApprove={() => handlePlan(true, true)}
          asset={asset}
          ready={ready}
          onEdit={handleChatEdit}
          onReview={() => showPage("launch")}
          onLaunch={handleLaunch}
        />
      )}

      <PlannerDialogs
        modal={modal}
        user={user}
        busy={busy}
        onClose={() => setModal(null)}
        onSwitch={email => leaveEditor(() => onSwitch(email))}
        onExample={startCampaign}
      />
    </div>
  );
}
