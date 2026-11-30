import { FileText, Download, RotateCcw } from "lucide-react";

export default function Header({ onPDF, onDOCX, onReset, busy }) {
  return (
    <header className="topbar">
      <div className="brand">
        <img src="/logo.svg" alt="" className="brand-logo" />
        <div>
          <h1>PaperCraft</h1>
          <p>Question Paper Creator</p>
        </div>
      </div>
      <div className="top-actions">
        <span className="privacy-pill">● No login · No cloud saving</span>
        <button className="button button-light" onClick={onReset} type="button">
          <RotateCcw size={16} /> New paper
        </button>
        <button className="button button-outline" onClick={onDOCX} disabled={busy} type="button">
          <FileText size={16} /> Word
        </button>
        <button className="button button-primary" onClick={onPDF} disabled={busy} type="button">
          <Download size={16} /> {busy ? "Preparing…" : "Download PDF"}
        </button>
      </div>
    </header>
  );
}