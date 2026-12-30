import mongoose from "mongoose";

const channelSchema = new mongoose.Schema({
  id: String,
  name: String,
  audience: String,
  reason: String,
  cpr: Number,
  budget: Number,
  selected: Boolean
}, { _id: false });

const assetSchema = new mongoose.Schema({
  id: String,
  name: String,
  copy: {
    headline: String,
    description: String,
    button: String,
    consentLabel: String,
    emailConsent: Boolean
  },
  source: String,
  model: String,
  version: Number,
  approved: Boolean
}, { _id: false });

const activitySchema = new mongoose.Schema({
  user: String,
  action: String,
  detail: String,
  time: { type: Date, default: Date.now }
}, { _id: false });

const campaignSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  brief: {
    type: { type: String, required: true },
    program: String,
    title: String,
    audience: String,
    date: String,
    time: String,
    goal: Number,
    budget: Number
  },
  stage: { type: String, enum: ["plan", "review", "live"], default: "plan" },
  channels: [channelSchema],
  assets: [assetSchema],
  history: [activitySchema],
  launch: {
    time: Date,
    spend: Number,
    registrations: Number,
    assets: { type: [String], default: undefined }
  }
}, {
  timestamps: true,
  versionKey: "revision",
  optimisticConcurrency: true,
  toJSON: {
    transform(doc, campaign) {
      campaign.id = campaign._id.toString();
      delete campaign._id;
      delete campaign.workspaceId;
    }
  }
});

export default mongoose.model("Campaign", campaignSchema);
