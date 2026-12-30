import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  email: { type: String, required: true },
  token: { type: String, required: true, unique: true },
  browserKey: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }
});

export default mongoose.model("Session", sessionSchema);
