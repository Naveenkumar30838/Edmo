import serverless from "serverless-http";
import app from "../app.js";
import { connectDB } from "../config/db.js";

const handleRequest = serverless(app);

export async function handler(event, context) {
  context.callbackWaitsForEmptyEventLoop = false;
  try {
    if (!process.env.MONGODB_URI) throw new Error("Missing database configuration");
    await connectDB();
  } catch {
    return {
      statusCode: 503,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Cannot connect to the planner database. Check MONGODB_URI." })
    };
  }

  return handleRequest(event, context);
}
