import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import "./Modal.css";

export default function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-inner">
        <div className="section-title"><h2>{title}</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></div>
        {children}
      </div>
    </dialog>
  );
}
