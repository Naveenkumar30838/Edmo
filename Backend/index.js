import dotenv from "dotenv";
import app from "./app.js";
import { connectDB } from "./config/db.js";

dotenv.config();

const port = Number(process.env.PORT || 5000);
const host = process.env.HOST || "127.0.0.1";

try {
  await connectDB();
  console.log("MongoDB connected");
  app.listen(port, host, err => {
    if (err) {
      console.error("Could not start the API. Check the port.", err.code);
      process.exit(1);
    }
    console.log(`EDMO API running at http://${host}:${port}`);
  });
} catch (err) {
  console.error("MongoDB connection failed. Check the MongoDB service and MONGODB_URI.", err.name);
  process.exitCode = 1;
}
