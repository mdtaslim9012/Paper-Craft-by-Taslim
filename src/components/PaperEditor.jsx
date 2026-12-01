
import { useEditor, EditorContent } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import { editorExtensions } from "../editor/editorExtensions.js";
import EditorToolbar from "./EditorToolbar.jsx";
import { parsePaperText } from "../editor/smartPaste.js";

// Clean pasted HTML without changing meaningful question content.
function cleanPastedHTML(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  // Remove empty paragraphs and unnecessary blank lines.
  doc.body.querySelectorAll("p").forEach((paragraph) => {
    const hasContent =
      paragraph.textContent.trim() ||
      paragraph.querySelector("img, table, math");

    if (!hasContent) {
      paragraph.remove();
    }
  });

  // Normalize repeated spaces while preserving paragraph structure.
  const walker = doc.createTreeWalker(
    doc.body,
    NodeFilter.SHOW_TEXT
  );

  let node;

  while ((node = walker.nextNode())) {
    node.textContent = node.textContent
      .replace(/[ \t]{2,}/g, " ");
  }

  return doc.body.innerHTML;
}

export default function PaperEditor({
  onEditorReady,
  onContentChange
}) {
  const imageInput = useRef(null);
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [parseResult, setParseResult] = useState(null);

  const editor = useEditor({
    extensions: editorExtensions,

    content:
      "<h3>General Instructions</h3>" +
      "<p>1. All questions are compulsory.</p>" +
      "<p>2. Write your answers neatly.</p>" +
      "<h3>Questions</h3>" +
      "<p>Q.1. Write your first question here.</p>",

    onUpdate: ({ editor: currentEditor }) => {
      onContentChange(currentEditor.getHTML());
    },

    editorProps: {
      attributes: {
        class: "paper-editor-content",
        spellcheck: "true",
        "aria-label": "Write your question paper here"
      },

      transformPastedHTML(html) {
        return cleanPastedHTML(html);
      }
    }
  });

  useEffect(() => {
    if (editor) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  function addImage(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      window.alert("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      window.alert(
        "Each image must be 5 MB or smaller. Compress large images before adding them."
      );
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      editor
        ?.chain()
        .focus()
        .setImage({
          src: String(reader.result),
          alt: file.name
        })
        .run();
    };

    reader.onerror = () => {
      window.alert("Could not read this image.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function reviewPaste() {
    setParseResult(parsePaperText(pasteText));
  }

  function insertParsedPaper() {
    if (!parseResult || !editor) return;
    const { metadata, html } = parseResult;
    editor.commands.setContent(html);
    window.dispatchEvent(new CustomEvent("papercraft:smart-paste-metadata", { detail: metadata }));
    setSmartPasteOpen(false);
    setPasteText("");
    setParseResult(null);
  }

  return (
    <section className="editor-card">
      <div className="editor-card-heading">
        <div>
          <h2>Question content</h2>
          <p>
            Type, paste a WhatsApp draft, or add tables, images and symbols.
          </p>
        </div>

        <span className="local-badge">Local editing</span>
      </div>

      <EditorToolbar
        editor={editor}
        onImage={() => imageInput.current?.click()}
      />

      <div className="smart-paste-bar">
        <div>
          <strong>Have a paper draft?</strong>
          <span>Paste plain text and review its structure before inserting.</span>
        </div>
        <button className="button button-primary" type="button" onClick={() => { setSmartPasteOpen(true); setParseResult(null); }}>
          Smart Paste &amp; Format
        </button>
      </div>

      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/bmp"
        hidden
        onChange={addImage}
      />

      <EditorContent editor={editor} />

      <div className="editor-hint">
        Tip: Smart Paste recognizes common English, Hindi and Urdu labels and question numbers. Review the preview before replacing the editor content.
      </div>

      {smartPasteOpen && (
        <div className="smart-paste-backdrop" role="presentation">
          <section className="smart-paste-dialog" role="dialog" aria-modal="true" aria-labelledby="smart-paste-title">
            <div className="smart-paste-dialog-heading">
              <div>
                <span className="eyebrow">LOCAL TEXT FORMATTING</span>
                <h2 id="smart-paste-title">Smart Paste &amp; Format</h2>
                <p>Your text stays in this browser. Original wording is kept.</p>
              </div>
              <button className="icon-button" type="button" aria-label="Close" onClick={() => setSmartPasteOpen(false)}>×</button>
            </div>
            <label className="field-label" htmlFor="smart-paste-input">Paste the paper text</label>
            <textarea id="smart-paste-input" className="field smart-paste-input" value={pasteText} onChange={(event) => { setPasteText(event.target.value); setParseResult(null); }} placeholder={'Annual Examination\nClass: 10\nSubject: Science\nTime: 3 Hours\nMaximum Marks: 80\n\nSection A\nQ.1. Answer the following (2 marks)\n(a) First part'} />
            {!parseResult ? (
              <div className="smart-paste-actions">
                <button className="button button-outline" type="button" onClick={() => setSmartPasteOpen(false)}>Cancel</button>
                <button className="button button-primary" type="button" disabled={!pasteText.trim()} onClick={reviewPaste}>Review formatting</button>
              </div>
            ) : (
              <div className="smart-paste-review">
                <h3>Review before inserting</h3>
                <p>{parseResult.lineCount} lines · {parseResult.questionCount} questions · {parseResult.subquestionCount} subquestions{parseResult.recognizedMarks !== null ? ` · ${parseResult.recognizedMarks} recognized marks` : ""}</p>
                {Object.keys(parseResult.metadata).length > 0 && <div className="smart-paste-meta"><strong>Details found</strong>{Object.entries(parseResult.metadata).map(([key, value]) => <span key={key}>{key === "className" ? "Class" : key === "examName" ? "Exam" : key === "duration" ? "Time" : key === "marks" ? "Maximum marks" : "Subject"}: {value}</span>)}</div>}
                {parseResult.warnings.map((warning) => <p className="smart-paste-warning" key={warning}>{warning}</p>)}
                <div className="smart-paste-preview" dangerouslySetInnerHTML={{ __html: parseResult.html }} />
                <div className="smart-paste-actions">
                  <button className="button button-outline" type="button" onClick={() => setParseResult(null)}>Back to text</button>
                  <button className="button button-primary" type="button" onClick={insertParsedPaper}>Insert into editor</button>
                </div>
                <small>Inserting replaces the current question content. Exam fields are filled with the details shown above.</small>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
