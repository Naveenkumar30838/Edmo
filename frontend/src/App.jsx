import { useEffect, useState } from "react";
import axios from "axios";
import { LockKeyhole } from "lucide-react";
import CampaignPlanner from "./components/CampaignPlanner.jsx";
import PlannerDialogs from "./components/PlannerDialogs.jsx";

const BASE_URL = (import.meta.env.VITE_BASE_URL || "").trim().replace(/\/+$/, "");

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAccounts, setShowAccounts] = useState(false);

  useEffect(() => {
    async function loadSession() {
      try {
        const res = await axios.get(BASE_URL + "/api/session", { withCredentials: true });
        setUser(res.data.user);
      } catch (err) {
        if (err.response?.status === 401) {
          await handleSignIn("maya@example.edu");
          return;
        }
        setError("Could not load the workspace. Check that the API is running.");
      } finally {
        setLoading(false);
      }
    }

    // An account change in one tab also changes the cookies in other tabs.
    function handleAccountChange(e) {
      if (e.key === "demoAccount") window.location.reload();
    }

    loadSession();
    window.addEventListener("storage", handleAccountChange);
    return () => window.removeEventListener("storage", handleAccountChange);
  }, []);

  async function handleSignIn(email) {
    try {
      setLoading(true);
      setError("");
      const res = await axios.post(BASE_URL + "/api/session", { email }, { withCredentials: true });
      setUser(res.data.user);
      setShowAccounts(false);
      if (res.data.user.role !== "Marketing") sessionStorage.removeItem("eventBrief");
      localStorage.setItem("demoAccount", email);
    } catch (err) {
      setError(err.response?.data?.error || "Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <main className="loading"><img src="/mark.svg" alt="" />Opening your workspace…</main>;
  }

  if (!user || error) {
    return (
      <main className="loading">
        <p role="alert">{error}</p>
        <button className="secondary" onClick={() => window.location.reload()}>Retry</button>
      </main>
    );
  }

  if (user.role !== "Marketing") {
    return (
      <main className="card empty restricted">
        <LockKeyhole />
        <h1>Marketing access required</h1>
        <p>{user.name} · {user.role}</p>
        <p>Admissions advisors can’t view campaigns, approve content or launch ads.</p>
        <button className="secondary" onClick={() => setShowAccounts(true)}>Switch demo account</button>
        {showAccounts && (
          <PlannerDialogs
            modal="account"
            user={user}
            onClose={() => setShowAccounts(false)}
            onSwitch={handleSignIn}
          />
        )}
      </main>
    );
  }

  return <CampaignPlanner user={user} onSwitch={handleSignIn} />;
}
