import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import sessionRoutes from "./Routes/sessionRoutes.js";
import campaignRoutes from "./Routes/campaignRoutes.js";
import { loadSession, requireMarketing } from "./Middleware/requireMarketing.js";

const app = express();
const allowFrontend = cors({ origin: true, credentials: true, methods: ["GET", "POST", "PUT"] });

app.disable("x-powered-by");

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const origin = req.get("Origin");
  const frontendUrl = process.env.FRONTEND_URL;

  if (origin && origin === frontendUrl) return allowFrontend(req, res, next);
  if ((frontendUrl && origin) || req.get("Sec-Fetch-Site") === "cross-site") {
    return res.status(403).json({ error: "Use the planner website." });
  }
  next();
});

app.use(cookieParser());
app.use(express.json({ limit: "32kb" }));

app.use("/api", (req, res, next) => {
  if (req.method === "GET") return next();
  if (!req.is("application/json")) {
    return res.status(415).json({ error: "Send JSON." });
  }
  if (!req.body || Array.isArray(req.body) || typeof req.body !== "object") {
    return res.status(400).json({ error: "Invalid request body." });
  }
  next();
});

app.use("/api/session", sessionRoutes);
app.use("/api/campaigns", loadSession, requireMarketing, campaignRoutes);
app.use("/api", (req, res) => res.status(404).json({ error: "Route not found." }));

// Express 5 forwards errors from async handlers here.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.name === "VersionError") {
    return res.status(409).json({ error: "This campaign changed in another tab. Reload it." });
  }
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request too large." });

  console.error("Planner request failed", err.name);
  return res.status(500).json({ error: "Could not complete the request. Please try again." });
});

export default app;
