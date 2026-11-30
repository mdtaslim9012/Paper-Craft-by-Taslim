import { Bold, Italic, List, ListOrdered, Heading2, Table2, ImagePlus, Minus, Sigma, Undo2, Redo2 } from "lucide-react";

export default function EditorToolbar({ editor, onImage }) {
  if (!editor) return null;
  const actions = [
    { label: "Bold", icon: Bold, run: () => editor.chain().focus().toggleBold().run(), active: editor.isActive("bold") },
    { label: "Italic", icon: Italic, run: () => editor.chain().focus().toggleItalic().run(), active: editor.isActive("italic") },
    { label: "Heading", icon: Heading2, run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(), active: editor.isActive("heading", { level: 3 }) },
    { label: "Bulleted list", icon: List, run: () => editor.chain().focus().toggleBulletList().run(), active: editor.isActive("bulletList") },
    { label: "Numbered list", icon: ListOrdered, run: () => editor.chain().focus().toggleOrderedList().run(), active: editor.isActive("orderedList") },
    { label: "Insert table", icon: Table2, run: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    { label: "Insert image", icon: ImagePlus, run: onImage },
    { label: "Horizontal line", icon: Minus, run: () => editor.chain().focus().setHorizontalRule().run() },
    { label: "Undo", icon: Undo2, run: () => editor.chain().focus().undo().run() },
    { label: "Redo", icon: Redo2, run: () => editor.chain().focus().redo().run() }
  ];
  return (
    <div className="editor-toolbar" role="toolbar" aria-label="Question formatting">
      {actions.map(({ label, icon: Icon, run, active }) => (
        <button key={label} type="button" title={label} aria-label={label} className={`tool-button ${active ? "active" : ""}`} onClick={run} disabled={(label === "Undo" && !editor.can().undo()) || (label === "Redo" && !editor.can().redo())}>
          <Icon size={17}/>
        </button>
      ))}
      <span className="toolbar-divider"/>
      <label className="symbol-select-label" htmlFor="math-symbols"><Sigma size={16}/><span>Symbols</span></label>
      <select id="math-symbols" className="symbol-select" defaultValue="" onChange={e => { if (e.target.value) editor.chain().focus().insertContent(e.target.value).run(); e.target.value = ""; }}>
        <option value="" disabled>Insert symbol</option>
        {["±","×","÷","√","∑","∏","π","∞","≠","≤","≥","≈","°","α","β","θ","Δ","∠","∴","∵","→","⇌","H₂O","CO₂"].map(s => <option key={s} value={s}>{s}</option>)}
      </select>
    </div>
  );
}