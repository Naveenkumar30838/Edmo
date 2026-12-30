import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import { connectDB } from "./config/db.js";
import sessionRoutes from "./Routes/sessionRoutes.js";
import campaignRoutes from "./Routes/campaignRoutes.js";
import { loadSession, requireMarketing } from "./Middleware/requireMarketing.js";

const app = express();
app.disable("x-powered-by");

const allowFrontend = cors({
  origin: true,
  credentials: true,
  methods: ["GET", "POST", "PUT"]
});

// Middleware
app.use("/api", checkOrigin);
app.use(cookieParser());
app.use(express.json({ limit: "32kb" }));
app.use("/api", checkBody);

// Routes
app.get("/", (req, res) => {
  res.json({ message: "EDMO API is running" });
});

app.use("/api/session", sessionRoutes);
app.use("/api/campaigns", loadSession, requireMarketing, campaignRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Route not found." });
});

app.use(handleError);

function checkOrigin(req, res, next) {
  res.set("Cache-Control", "private, no-store");

  const origin = req.get("Origin");
  const frontendUrl = process.env.FRONTEND_URL;

  if (origin && origin === frontendUrl) {
    return allowFrontend(req, res, next);
  }

  const wrongOrigin = frontendUrl && origin && origin !== frontendUrl;
  const crossSite = req.get("Sec-Fetch-Site") === "cross-site";

  if (wrongOrigin || crossSite) {
    return res.status(403).json({ error: "Use the planner website." });
  }

  next();
}

function checkBody(req, res, next) {
  if (req.method === "GET") return next();

  if (!req.is("application/json")) {
    return res.status(415).json({ error: "Send JSON." });
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Invalid request body." });
  }

  next();
}

function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON." });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request too large." });
  }

  if (err.name === "VersionError") {
    return res.status(409).json({ error: "This campaign changed in another tab. Reload it." });
  }

  console.error("Planner request failed", err.name);
  res.status(500).json({ error: "Could not complete the request. Please try again." });
}

// Tests import the app and start their own server.
if (import.meta.filename === process.argv[1]) {
  dotenv.config();

  const port = Number(process.env.PORT || 5000);
  const host = process.env.HOST || "127.0.0.1";

  await connectDB();

  app.listen(port, host, (error) => {
    if (error) {
      console.error("Could not start the API. Check the port.", error.code);
      process.exit(1);
    }

    console.log(`EDMO API running at http://${host}:${port}`);
  });
}

export default app;
