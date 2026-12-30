import Session from "../Model/Session.js";
import { DEMO_USERS } from "../config/demoUsers.js";

export async function loadSession(req, res, next) {
  const token = req.cookies.session;
  if (!token) return res.status(401).json({ error: "Sign in to access your workspace." });

  const session = await Session.findOne({ token, expiresAt: { $gt: new Date() } });
  if (!session) return res.status(401).json({ error: "Session expired. Refresh the page." });

  const user = DEMO_USERS.find(account => account.email === session.email);
  if (!user) return res.status(401).json({ error: "Unknown account." });

  req.user = user;
  req.workspaceId = session._id;
  next();
}

export function requireMarketing(req, res, next) {
  if (req.user.role !== "Marketing") {
    return res.status(403).json({ error: "Only Marketing can use the campaign planner." });
  }
  next();
}
