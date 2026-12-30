import express from "express";
import { randomUUID } from "node:crypto";
import Session from "../Model/Session.js";
import { DEMO_USERS } from "../config/demoUsers.js";
import { loadSession } from "../Middleware/requireMarketing.js";

const router = express.Router();
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

router.get("/", loadSession, (req, res) => {
  return res.json({ user: req.user });
});

// The two accounts are fictional. A new browser gets its own workspace.
router.post("/", async (req, res) => {
  const user = DEMO_USERS.find(account => account.email === req.body.email);
  if (!user) return res.status(401).json({ error: "Unknown demo account." });

  const oldToken = req.cookies.session;
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + WEEK_MS);
  let session;

  if (oldToken) {
    session = await Session.findOne({ token: oldToken, expiresAt: { $gt: new Date() } });
  }

  if (session) {
    if (session.browserKey !== req.cookies.demo) {
      return res.status(403).json({ error: "Use the original browser to switch accounts." });
    }

    // Rotate the token so the old account cannot keep using this session.
    session = await Session.findOneAndUpdate(
      { _id: session._id, token: oldToken },
      { $set: { email: user.email, token, expiresAt } },
      { returnDocument: "after" }
    );
    if (!session) return res.status(409).json({ error: "Account changed. Refresh the page." });
  } else {
    session = await Session.create({ email: user.email, token, browserKey: randomUUID(), expiresAt });
  }

  // The hosted frontend and API can be on different sites.
  const separateSite = Boolean(process.env.FRONTEND_URL);
  const options = {
    httpOnly: true,
    secure: separateSite || req.secure,
    sameSite: separateSite ? "none" : "lax",
    partitioned: separateSite,
    maxAge: WEEK_MS
  };
  res.cookie("session", token, { ...options, path: "/api" });
  res.cookie("demo", session.browserKey, { ...options, path: "/api/session" });
  return res.json({ user });
});

export default router;
