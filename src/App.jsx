
import { useCallback, useRef, useState } from "react";
import { Eye, FileText, ShieldCheck } from "lucide-react";
import Header from "./components/Header.jsx";
import InstitutionForm from "./components/InstitutionForm.jsx";
import ExamDetails from "./components/ExamDetails.jsx";
import PaperEditor from "./components/PaperEditor.jsx";
import { exportPDF } from "./export/exportPDF.js";
import { exportDOCX } from "./export/exportDOCX.js";

const initialInstitution = {
  name: "",
  address: "",
  session: "",
  logo: ""
};

const initialExam = {
  name: "Annual Examination",
  className: "",
  subject: "",
  marks: "",
  duration: ""
};

function safeFilename(value) {
  const cleaned = (value || "Question-Paper")
    .trim()
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/^-+|-+$/g, "");

  return cleaned || "Question-Paper";
}

function normalizeEditorHTML(html) {
  if (!html) return "<p></p>";

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  doc.body.querySelectorAll("p, h1, h2, h3, h4, li").forEach((element) => {
    if (
      element.tagName === "P" &&
      !element.textContent.trim() &&
      !element.querySelector("img, table, math")
    ) {
      element.remove();
      return;
    }

    const walker = doc.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT
    );

    let node;

    while ((node = walker.nextNode())) {
      node.textContent = node.textContent.replace(/[ \t]{2,}/g, " ").trim();
    }
  });

  return doc.body.innerHTML || "<p></p>";
}

export default function App() {
  const [institution, setInstitution] = useState(initialInstitution);
  const [exam, setExam] = useState(initialExam);
  const [editor, setEditor] = useState(null);
  const [editorHTML, setEditorHTML] = useState("<p></p>");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const paperRef = useRef(null);

  const onEditorReady = useCallback((instance) => {
    setEditor(instance);
  }, []);

  const onContentChange = useCallback((html) => {
    setEditorHTML(normalizeEditorHTML(html));
  }, []);

  async function handlePDF() {
    if (!paperRef.current) return;

    setBusy(true);
    setNotice("");

    try {
      await exportPDF(
        paperRef.current,
        `${safeFilename(exam.subject)}-Question-Paper.pdf`
      );

      setNotice("PDF downloaded successfully.");
    } catch (error) {
      console.error(error);
      setNotice(
        "PDF export failed. Please try again or use your browser's Print option."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDOCX() {
    if (!editor) return;

    setBusy(true);
    setNotice("");

    try {
      await exportDOCX({
        institution,
        exam,
        editorHTML: normalizeEditorHTML(editor.getHTML()),
        filename: `${safeFilename(exam.subject)}-Question-Paper.docx`
      });

      setNotice("Word document downloaded successfully.");
    } catch (error) {
      console.error(error);
      setNotice(
        "Word export failed. Please check the inserted images and try again."
      );
    } finally {
      setBusy(false);
    }
  }

  function resetPaper() {
    const confirmed = window.confirm(
      "Start a new paper? Your current unsaved work will be cleared."
    );

    if (!confirmed) return;

    setInstitution(initialInstitution);
    setExam(initialExam);

    const defaultContent =
      "<h3>General Instructions</h3>" +
      "<p>1. All questions are compulsory.</p>" +
      "<h3>Questions</h3>" +
      "<p>Q.1. Write your first question here.</p>";

    editor?.commands.setContent(defaultContent);
    setEditorHTML(normalizeEditorHTML(defaultContent));

    setNotice("New blank paper started. Previous content was not saved.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="app-shell">
      <Header
        onPDF={handlePDF}
        onDOCX={handleDOCX}
        onReset={resetPaper}
        busy={busy}
      />

      <main className="main-layout">
        <aside className="settings-column">
          <div className="panel-intro">
            <span className="eyebrow">WORKSPACE</span>
            <h2>Set up your paper</h2>
            <p>Fill in the details, then write your questions.</p>
          </div>

          <InstitutionForm
            value={institution}
            onChange={setInstitution}
          />

          <ExamDetails
            value={exam}
            onChange={setExam}
          />

          <div className="privacy-card">
            <ShieldCheck size={19} />
            <div>
              <strong>Your content stays on this device</strong>
              <p>
                PaperCraft does not upload or store your question paper on a
                server. Download your file before closing or refreshing the tab.
              </p>
            </div>
          </div>
        </aside>

        <section className="work-column">
          <div className="workspace-heading">
            <div>
              <span className="eyebrow">DOCUMENT WORKSPACE</span>
              <h2>Create your question paper</h2>
              <p>One flexible editor for every subject and question format.</p>
            </div>

            <div className="preview-label">
              <Eye size={16} /> A4 live preview
            </div>
          </div>

          <PaperEditor
            onEditorReady={onEditorReady}
            onContentChange={onContentChange}
          />

          <section className="preview-section">
            <div className="preview-title">
              <div>
                <h2>
                  <FileText size={18} /> Print preview
                </h2>
                <p>Review the document layout before downloading.</p>
              </div>
              <span>A4 · Portrait</span>
            </div>

            <div className="preview-scroll">
              <article className="paper-page" ref={paperRef}>
                <header className="paper-institution">
                  {institution.logo && (
                    <img
                      className="paper-logo"
                      src={institution.logo}
                      alt="Institution logo"
                    />
                  )}

                  <div className="paper-institution-text">
                    <h1>{institution.name || "INSTITUTION NAME"}</h1>

                    {institution.address && (
                      <p>{institution.address}</p>
                    )}

                    {institution.session && (
                      <p>Academic Session: {institution.session}</p>
                    )}
                  </div>
                </header>

                <div className="paper-exam-title">
                  <h2>{exam.name || "Examination"}</h2>
                </div>

                <div className="paper-meta">
                  <span>
                    <b>Class:</b> {exam.className || "________"}
                  </span>
                  <span>
                    <b>Subject:</b> {exam.subject || "________"}
                  </span>
                </div>

                <div className="paper-meta">
                  <span>
                    <b>Maximum Marks:</b> {exam.marks || "________"}
                  </span>
                  <span>
                    <b>Duration:</b> {exam.duration || "________"}
                  </span>
                </div>

                <div className="paper-rule" />

                <div
                  className="paper-content-preview"
                  dangerouslySetInnerHTML={{
                    __html: editorHTML || "<p>Loading editor…</p>"
                  }}
                />
              </article>
            </div>
          </section>

          {notice && (
            <div
              className={`notice ${
                notice.includes("failed")
                  ? "notice-error"
                  : "notice-success"
              }`}
              role="status"
            >
              {notice}
            </div>
          )}
        </section>
      </main>

      <footer className="footer brand-footer">
        <strong>PaperCraft</strong>
        <span>
          An EdTech Product by <b>MD Taslim</b>
        </span>
        <small>Digital Creator | SaaS Builder</small>
      </footer>
    </div>
  );
}
