import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, X } from "lucide-react";
import { channelChange, readEvent } from "../utils/chat.js";
import { EXAMPLES } from "./Brief.jsx";
import "./Assistant.css";

export default function Assistant({ page, onClose, busy, setBrief, channels, setChannels, onGenerate, onApprove, asset, onEdit, onLaunch, onReview, ready }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const chatLog = useRef(null);

  useEffect(() => {
    chatLog.current.scrollTop = chatLog.current.scrollHeight;
  }, [messages, asset]);

  const suggestions = {
    brief: ["Plan a webinar for the Online MBA on Jan 14 with $4,000", "Generate channel plan"],
    plan: ["Set LinkedIn to $800", "Remove Meta", "Approve plan"],
    review: ready ? ["Review launch"] : ["Regenerate this asset", "Approve this asset"],
    launch: ["Launch campaigns"]
  };

  function handleMessage(message) {
    if (!message.trim() || busy) return;
    const input = message.toLowerCase().trim();
    let reply = "Use one of the suggestions below, or edit the fields in the planner.";

    if (page === "brief") {
      const event = readEvent(message);
      if (event) {
        setBrief({ ...EXAMPLES[0], audience: "Prospective " + event.program + " students", ...event });
        reply = "I filled in the brief. Check the suggested audience, date, Eastern time, goal and budget before generating a plan.";
      } else if (/generate|recommend|build|continue/.test(input)) {
        onGenerate();
        reply = "Checking the brief before generating options.";
      }
    } else if (page === "plan") {
      const update = channelChange(message, channels);
      if (update) {
        setChannels(prev => prev.map(channel => channel.id === update.id ? update : channel));
        reply = "Updated " + update.name + ". Check the new forecast before approval.";
      } else if (/^(approve|confirm)/.test(input)) {
        onApprove();
        reply = "Review the selected channels and confirm in the planner.";
      }
    } else if (page === "review") {
      const edit = message.trim().match(/^(?:set|change) (?:the )?(headline|description|button text|consent label) to (.+)$/i);
      if (edit) {
        const label = edit[1].toLowerCase();
        const fields = { headline: "headline", description: "description", "button text": "button", "consent label": "consentLabel" };
        const field = fields[label];
        if (typeof asset.copy[field] === "string") {
          onEdit(field, edit[2]);
          reply = "I updated the " + label + ". Review the preview before saving.";
        } else {
          reply = asset.name + " has no " + label + ". Choose a field shown in the editor.";
        }
      } else if (input.startsWith("regenerate")) {
        onEdit("regenerate");
        reply = "Requested a new draft for " + asset.name + ".";
      } else if (input.startsWith("approve") && !ready) {
        onEdit("approve");
        reply = "Check the copy and confirm approval for " + asset.name + ".";
      } else if (ready && /review|launch/.test(input)) {
        onReview();
        reply = "Review the launch summary first.";
      }
    } else if (page === "launch" && /^(launch|confirm)/.test(input)) {
      onLaunch();
      reply = "Confirm the simulated launch in the planner.";
    }

    setMessages(prev => [...prev, { message, reply }]);
    setText("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    handleMessage(text);
  }

  return (
    <aside className="assistant card" aria-label="Planner assistant">
      <div className="section-title"><Sparkles /><h2>Planner assistant</h2><button className="icon-button" onClick={onClose} aria-label="Close assistant"><X /></button></div>
      <div className="chat-log" aria-live="polite" ref={chatLog}>
        <p>Use quick commands to plan an event, change budgets or review copy. I’ll ask before approving or launching.</p>
        {messages.map((entry, i) => <div key={i}><p className="question">{entry.message}</p><p>{entry.reply}</p></div>)}
        {asset && page === "review" && <p>Editing <b>{asset.name}</b>. Try “Set headline to Explore our program”.</p>}
      </div>
      <div className="suggestions">
        {suggestions[page]?.map(item => <button key={item} disabled={busy} onClick={() => handleMessage(item)}>{item}</button>)}
      </div>
      <form onSubmit={handleSubmit}>
        <input placeholder="Type a command…" aria-label="Message" value={text} onChange={e => setText(e.target.value)} maxLength={400} />
        <button className="primary" disabled={busy || !text.trim()} aria-label="Send"><Send /></button>
      </form>
    </aside>
  );
}
