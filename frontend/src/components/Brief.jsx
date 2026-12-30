import { CalendarDays, ChevronDown, Clock3, DollarSign, FileText, MapPin, Users, Video, Target, GraduationCap, WandSparkles } from "lucide-react";
import { eventDate, eventTime, EVENT_TYPES, money } from "../../../shared/plan.js";
import "./Brief.css";

function futureDate(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

export const EXAMPLES = [
  {
    type: "Webinar", program: "Online MBA", title: "Inside the Online MBA",
    date: futureDate(28), time: "18:00", audience: "Working professionals exploring a flexible MBA program",
    goal: 120, budget: 4000
  },
  {
    type: "Open house", program: "BS in Nursing", title: "Nursing Open House",
    date: futureDate(45), time: "10:00", audience: "High school seniors and their families near campus",
    goal: 180, budget: 5000
  },
  {
    type: "Info session", program: "MS in Data Science", title: "Discover Data Science",
    date: futureDate(32), time: "16:30", audience: "Recent STEM graduates comparing data science programs",
    goal: 80, budget: 3000
  }
];

export const EMPTY_BRIEF = { type: "Webinar", program: "", title: "", audience: "", time: "", date: "", goal: "", budget: "" };

export default function Brief({ brief, setBrief, onSubmit, busy, existing }) {
  function handleChange(e) {
    const { name, value, type } = e.target;
    setBrief(prev => ({ ...prev, [name]: type === "number" && value ? Number(value) : value }));
  }

  const online = ["Webinar", "Info session"].includes(brief.type);
  const Location = online ? Video : MapPin;

  return (
    <div className="brief-layout">
      <form className="card brief-form" onSubmit={onSubmit}>
        <div className="section-title">
          <FileText />
          <h2>Event details</h2>
        </div>
        <div className="form-grid">
          <label>Event type
            <span className="field select-field">
              <select name="type" value={brief.type} onChange={handleChange}>
                {EVENT_TYPES.map(type => <option key={type}>{type}</option>)}
              </select>
              <ChevronDown />
            </span>
          </label>
          <label>Program
            <input name="program" value={brief.program} maxLength="70" placeholder="Online MBA" required onChange={handleChange} />
          </label>
          <label className="wide">Event title
            <input name="title" value={brief.title} maxLength="100" required placeholder="Give your event a title" onChange={handleChange} />
          </label>
          <label>Date
            <input type="date" name="date" min={futureDate(-1)} max="9999-12-31" value={brief.date} required onChange={handleChange} />
          </label>
          <label>Start time (ET)
            <input type="time" name="time" value={brief.time} required onChange={handleChange} />
          </label>
          <label className="wide">Target audience
            <textarea name="audience" rows="2" maxLength="180" value={brief.audience} required placeholder="Who would benefit from attending?" onChange={handleChange} />
          </label>
          <label>Registration goal
            <span className="field">
              <Users />
              <input type="number" name="goal" min="1" max="1000000" value={brief.goal} required placeholder="120" onChange={handleChange} />
            </span>
          </label>
          <label>Paid budget (USD)
            <span className="field">
              <DollarSign />
              <input type="number" name="budget" min="1" max="10000000" value={brief.budget} required placeholder="4000" onChange={handleChange} />
            </span>
          </label>
        </div>
        <div className="form-footer">
          <button className="primary" disabled={busy}>
            <WandSparkles /> {busy ? "Building plan…" : existing ? "Update channel plan" : "Generate channel plan"}
          </button>
        </div>
      </form>

      <aside className="brief-side">
        <div className="card preview">
          <div className="preview-art">
            <span className="preview-tag"><Location /> {brief.type}</span>
          </div>
          <div className="preview-info">
            <div className="eyebrow">{brief.program.trim() || "Your program"}</div>
            <h2>{brief.title.trim() || "Your event title"}</h2>
            <p><CalendarDays /> {brief.date ? eventDate(brief.date) : "Set the date"}</p>
            <p><Clock3 /> {brief.time ? eventTime(brief.time) : "Set the time"}</p>
            <p><GraduationCap /> Connected University</p>
            <div className="metrics">
              <div><span>Registration goal</span><strong>{brief.goal ? Number(brief.goal).toLocaleString("en-US") : "—"}</strong></div>
              <div><span>Paid budget</span><strong>{brief.budget ? money(brief.budget) : "—"}</strong></div>
            </div>
          </div>
        </div>
        <div className="next-note">
          <Target />
          <div><strong>What happens next?</strong>
            <p>Compare five channels, adjust budgets and see how many registrations to expect.</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
