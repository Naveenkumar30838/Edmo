import express from "express";
import mongoose from "mongoose";
import Campaign from "../Model/Campaign.js";
import { recommendChannels } from "../services/recommendations.js";
import { generateDrafts } from "../services/generator.js";
import { checkBrief, checkAsset, FIELDS } from "../../shared/checks.js";
import { getTotals, planIssue } from "../../shared/plan.js";

const router = express.Router();

function readBrief(brief) {
  const { type, program, title, audience, date, time, goal, budget } = brief;
  return {
    type,
    program: program.trim(),
    title: title.trim(),
    audience: audience.trim(),
    date,
    time,
    goal,
    budget
  };
}

// Store the change and its activity entry in the same write.
async function saveCampaign(req, res, action, detail) {
  const campaign = req.campaign;
  campaign.history.unshift({ user: req.user.email, action, detail });
  await campaign.save();
  return res.json({ campaign });
}

// CAMPAIGNS
router.get("/", async (req, res) => {
  const campaigns = await Campaign.find({ workspaceId: req.workspaceId }).sort({ updatedAt: -1 });
  return res.json({ campaigns });
});

router.post("/", async (req, res) => {
  const error = checkBrief(req.body.brief);
  if (error) return res.status(422).json({ error });

  const brief = readBrief(req.body.brief);
  req.campaign = new Campaign({
    workspaceId: req.workspaceId,
    brief,
    channels: recommendChannels(brief)
  });
  return saveCampaign(req, res, "Generated channel plan", brief.title);
});

// Every action below edits an existing campaign.
router.use("/:id", async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(404).json({ error: "Campaign not found." });
  }

  const campaign = await Campaign.findOne({ _id: id, workspaceId: req.workspaceId });
  if (!campaign) return res.status(404).json({ error: "Campaign not found." });
  if (campaign.stage === "live") {
    return res.status(409).json({ error: "Launched campaigns are read-only." });
  }
  if (req.body?.revision !== campaign.revision) {
    return res.status(409).json({ error: "This version is outdated. Reload the campaign." });
  }

  req.campaign = campaign;
  next();
});

// BRIEF AND CHANNEL PLAN
router.put("/:id/brief", async (req, res) => {
  const error = checkBrief(req.body.brief);
  if (error) return res.status(422).json({ error });

  const campaign = req.campaign;
  const brief = readBrief(req.body.brief);
  campaign.brief = brief;
  campaign.channels = recommendChannels(brief);
  campaign.assets = [];
  campaign.stage = "plan";
  return saveCampaign(req, res, "Edited brief and reset plan", brief.title);
});

router.put("/:id/plan", async (req, res) => {
  const campaign = req.campaign;
  const choices = req.body.channels;
  if (!Array.isArray(choices) || choices.length !== campaign.channels.length) {
    return res.status(422).json({ error: "Include every channel once." });
  }

  // Only selections and budgets can be changed by the user.
  for (const channel of campaign.channels) {
    const choice = choices.find(item => item?.id === channel.id);
    if (!choice || typeof choice.selected !== "boolean") {
      return res.status(422).json({ error: "Check the channel selection." });
    }
    if (!Number.isSafeInteger(choice.budget) || choice.budget < 0 || choice.budget > 10000000) {
      return res.status(422).json({ error: "Use a whole dollar budget between $0 and $10,000,000." });
    }
    channel.selected = choice.selected;
    channel.budget = choice.budget;
  }

  campaign.assets = [];
  campaign.stage = "plan";
  const { selected } = getTotals(campaign.channels);
  const summary = selected.map(channel => channel.name + " $" + channel.budget);
  return saveCampaign(req, res, "Edited channel plan", summary.join(", ") || "No channels selected");
});

router.post("/:id/approve", async (req, res) => {
  const campaign = req.campaign;
  if (campaign.stage !== "plan") {
    return res.status(409).json({ error: "The plan is already approved." });
  }

  const error = checkBrief(campaign.brief) || planIssue(campaign.channels, campaign.brief.budget);
  if (error) return res.status(422).json({ error });

  const { selected, spend } = getTotals(campaign.channels);
  const assets = [
    ...selected,
    { id: "landing", name: "Landing page" },
    { id: "form", name: "Registration form" }
  ];

  const ids = assets.map(asset => asset.id);
  const drafts = await generateDrafts(campaign.brief, ids);
  campaign.assets = assets.map(asset => ({
    id: asset.id,
    name: asset.name,
    ...drafts[asset.id],
    version: 0,
    approved: false
  }));
  campaign.stage = "review";
  return saveCampaign(req, res, "Approved channel plan", `${selected.length} channels · $${spend}`);
});

// ASSETS
router.use("/:id/assets/:assetId", (req, res, next) => {
  const campaign = req.campaign;
  if (campaign.stage !== "review") {
    return res.status(409).json({ error: "Approve the plan first." });
  }

  const asset = campaign.assets.find(item => item.id === req.params.assetId);
  if (!asset) return res.status(404).json({ error: "Asset not found." });
  req.asset = asset;
  next();
});

router.post("/:id/assets/:assetId/edit", async (req, res) => {
  const asset = req.asset;
  const copy = req.body.copy;
  if (!copy || typeof copy !== "object" || Array.isArray(copy)) {
    return res.status(422).json({ error: "Provide the copy to edit." });
  }

  // Allow imperfect drafts to be saved. Run the full checks before approval.
  for (const field of Object.keys(FIELDS[asset.id])) {
    if (typeof copy[field] !== "string" || copy[field].length > 2000) {
      return res.status(422).json({ error: "Check the " + field + " field." });
    }
    asset.copy[field] = copy[field];
  }
  if (asset.id === "form") asset.copy.emailConsent = copy.emailConsent === true;

  asset.source = "Edited";
  asset.model = undefined;
  asset.approved = false;
  return saveCampaign(req, res, "Edited asset", asset.name);
});

router.post("/:id/assets/:assetId/regenerate", async (req, res) => {
  const asset = req.asset;
  const nextVersion = asset.version + 1;
  const drafts = await generateDrafts(req.campaign.brief, [asset.id], nextVersion);
  const draft = drafts[asset.id];

  asset.copy = draft.copy;
  asset.version = nextVersion;
  asset.source = draft.source;
  asset.model = draft.model;
  asset.approved = false;
  return saveCampaign(req, res, "Regenerated asset", asset.name);
});

router.post("/:id/assets/:assetId/approve", async (req, res) => {
  const asset = req.asset;
  if (asset.approved) return res.status(409).json({ error: "Already approved." });

  const errors = Object.values(checkAsset(asset.id, asset.copy));
  if (errors.length) return res.status(422).json({ error: errors.join(" ") });

  asset.approved = true;
  return saveCampaign(req, res, "Approved asset", asset.name);
});

// SIMULATED LAUNCH
router.post("/:id/launch", async (req, res) => {
  const campaign = req.campaign;
  if (req.body.confirm !== true) {
    return res.status(422).json({ error: "Confirm the simulated launch." });
  }
  if (campaign.stage !== "review") {
    return res.status(409).json({ error: "Approve the plan first." });
  }

  const error = checkBrief(campaign.brief) || planIssue(campaign.channels, campaign.brief.budget);
  if (error) return res.status(422).json({ error });

  const { selected, spend, registrations } = getTotals(campaign.channels);
  const required = [...selected.map(channel => channel.id), "landing", "form"];
  for (const id of required) {
    const asset = campaign.assets.find(item => item.id === id);
    if (!asset?.approved || Object.keys(checkAsset(id, asset.copy)).length) {
      return res.status(409).json({ error: "Every asset must pass checks and be approved." });
    }
  }

  campaign.stage = "live";
  campaign.launch = { time: new Date(), spend, registrations, assets: required };
  const summary = selected.map(channel => channel.name).join(", ");
  return saveCampaign(req, res, "Launched simulation", summary);
});

export default router;
