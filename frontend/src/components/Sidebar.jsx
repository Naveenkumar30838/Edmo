import { BookOpen, Building2, ChevronsUpDown, FolderOpen, History, Megaphone, Plus } from "lucide-react";
import "./Sidebar.css";

export default function Sidebar({ user, page, total, showMenu, onClose, onPage, onNew, onModal, busy }) {
  const inPlanner = page !== "library" && page !== "activity";

  return (
    <>
      {showMenu && <button className="scrim" aria-label="Close menu" onClick={onClose} />}
      <aside className={"sidebar" + (showMenu ? " visible" : "")}>
        <div className="brand"><img src="/mark.svg" alt="" />EDMO <span>360</span></div>
        <div className="school"><Building2 /><strong>Connected University</strong></div>
        <div className="nav-caption">Workspace</div>

        <nav>
          <button className={inPlanner ? "active" : ""} onClick={() => onPage("planner")}>
            <Megaphone /> Campaign planner
          </button>
          <button className={page === "library" ? "active" : ""} onClick={() => onPage("library")}>
            <FolderOpen /> All campaigns <span>{total}</span>
          </button>
          <button className={page === "activity" ? "active" : ""} onClick={() => onPage("activity")}>
            <History /> Activity log
          </button>
        </nav>

        <button className="new-button" disabled={busy} onClick={onNew}><Plus /> New campaign</button>
        <button className="guide" onClick={() => onModal("guide")}><BookOpen /> Planner guide</button>
        <button className="profile" aria-label="Switch demo account" onClick={() => onModal("account")}>
          <span className="avatar">MC</span>
          <span><strong>{user.name}</strong><small>{user.role}</small></span>
          <ChevronsUpDown />
        </button>
      </aside>
    </>
  );
}
