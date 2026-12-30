import { Check, ChevronRight } from "lucide-react";
import { money } from "../../../shared/plan.js";
import { EXAMPLES } from "./Brief.jsx";
import Modal from "./Modal.jsx";

const ACCOUNTS = [
  { name: "Maya Chen", email: "maya@example.edu", role: "Marketing" },
  { name: "Alex Reed", email: "alex@example.edu", role: "Admissions advisor" }
];

export default function PlannerDialogs({ modal, user, busy, onClose, onSwitch, onExample }) {
  if (!modal) return null;

  if (modal === "account") {
    return (
      <Modal title="Switch demo account" onClose={onClose}>
        <p>Sign in with a fictional account. Only Marketing can access this workspace.</p>
        {ACCOUNTS.map(account => (
          <button
            className="list-choice"
            key={account.email}
            disabled={busy || account.email === user.email}
            onClick={() => onSwitch(account.email)}
          >
            <span><strong>{account.name} · {account.role}</strong><small>{account.email}</small></span>
            {account.email === user.email ? <Check /> : <ChevronRight />}
          </button>
        ))}
      </Modal>
    );
  }

  if (modal === "examples") {
    return (
      <Modal title="Load an example" onClose={onClose}>
        <p>Choose a fictional brief to replace the current form.</p>
        {EXAMPLES.map(item => (
          <button className="list-choice" key={item.title} onClick={() => onExample(item)}>
            <span><strong>{item.title}</strong><small>{item.type} · {money(item.budget)}</small></span>
            <ChevronRight />
          </button>
        ))}
      </Modal>
    );
  }

  if (modal === "guide") {
    return (
      <Modal title="Planner guide" onClose={onClose}>
        <p><b>1. Start with an event.</b> Edit the example or enter a fictional event. Dates use US Eastern time.</p>
        <p><b>2. Choose your channels.</b> Adjust spend to reach your goal. Save changes to resume later. You can approve a shortfall, but never overspend.</p>
        <p><b>3. Review each asset.</b> Check copy and email consent. Editing or regenerating an approved draft resets its approval.</p>
        <p><b>4. Confirm launch.</b> This simulation locks the plan and lists the approved content. Find saved campaigns and the activity log in this browser for seven days.</p>
        <p>Use your profile to try the Admissions advisor account. Use fictional data only.</p>
      </Modal>
    );
  }

  return (
    <Modal title={modal.title} onClose={onClose}>
      <p>{modal.description}</p>
      <div className="actions">
        <button className="secondary" onClick={onClose}>Cancel</button>
        <button className="primary" disabled={busy} onClick={() => { onClose(); modal.action(); }}>
          {modal.label}
        </button>
      </div>
    </Modal>
  );
}
