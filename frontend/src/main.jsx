import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./App.css";

const root = createRoot(document.getElementById("root"));

if (import.meta.env.MODE === "preview") {
  const { default: PlanPreview } = await import("./components/PlanPreview.jsx");
  root.render(<PlanPreview />);
} else {
  root.render(<App />);
}
