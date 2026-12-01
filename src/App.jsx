
import { useCallback, useEffect, useRef, useState } from "react";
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

const defaultContent =
  "<h3>General Instructions</h3>" +
  "<p>1. All questions are compulsory.</p>" +
  "<p>2. Write your answers neatly.</p>" +
  "<h3>Questions</h3>" +
  "<p>Q.1. Write your first question here.</p>";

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

  doc.body.querySelectorAll("p").forEach((paragraph) => {
    const hasContent =
      paragraph.textContent.trim() ||
      paragraph.querySelector("img, table, math");

    if (!hasContent) {
      paragraph.remove();
    }
  });

  const walker = doc.createTreeWalker(
    doc.body,
    NodeFilter.SHOW_TEXT
  );

  let node;

  while ((node = walker.nextNode())) {
    node.textContent = node.textContent.replace(/[ \t]{2,}/g, " ");
  }

  return doc.body.innerHTML || "<p></p>";
}

export default function App() {
  const [institution, setInstitution] = useState(initialInstitution);
  const [exam, setExam] = useState(initialExam);
  const [editor, setEditor] = useState(null);
  const [editorHTML, setEditorHTML] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const paperRef = useRef(null);

  useEffect(() => {
    function applyPastedMetadata(event) {
      const metadata = event.detail || {};
      setExam((current) => ({
        ...current,
        ...(metadata.examName ? { name: metadata.examName } : {}),
        ...(metadata.className ? { className: metadata.className } : {}),
        ...(metadata.subject ? { subject: metadata.subject } : {}),
        ...(metadata.marks ? { marks: metadata.marks } : {}),
        ...(metadata.duration ? { duration: metadata.duration } : {})
      }));
    }
    window.addEventListener("papercraft:smart-paste-metadata", applyPastedMetadata);
    return () => window.removeEventListener("papercraft:smart-paste-metadata", applyPastedMetadata);
  }, []);

  const onEditorReady = useCallback((instance) => {
    setEditor(instance);
    setEditorHTML(normalizeEditorHTML(instance.getHTML()));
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
      console.error("PDF export error:", error);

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
      console.error("DOCX export error:", error);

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

    editor?.commands.setContent(defaultContent);
    setEditorHTML(normalizeEditorHTML(defaultContent));

    setNotice("New blank paper started. Previous content was not saved.");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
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
              <p>
                One flexible editor for every subject and question format.
              </p>
            </div>

            <div className="preview-label">
              <Eye size={16} />
              A4 live preview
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
                  <FileText size={18} />
                  Print preview
                </h2>
                <p>Review the document layout before downloading.</p>
              </div>

              <span>A4 · Portrait</span>
            </div>

            <div className="preview-scroll">
              <article className="paper-page" ref={paperRef}>
                <header className="paper-institution">
                  <div className="paper-logo-slot">
                    {institution.logo ? (
                      <img
                        className="paper-logo"
                        src={institution.logo}
                        alt="Institution logo"
                      />
                    ) : (
                      <span className="paper-logo-empty" aria-hidden="true" />
                    )}
                  </div>

                  <div className="paper-institution-text">
                    <h1>
                      {institution.name || "INSTITUTION NAME"}
                    </h1>

                    {institution.address && (
                      <p className="paper-address">
                        {institution.address}
                      </p>
                    )}

                    {institution.session && (
                      <p className="paper-session">
                        Academic Session: {institution.session}
                      </p>
                    )}
                  </div>

                  <div className="paper-header-spacer" aria-hidden="true" />
                </header>

                <section className="paper-exam-summary">
                  <div className="paper-exam-title">
                    <h2>{exam.name || "Examination"}</h2>
                  </div>

                  <p className="paper-exam-detail">
                    Subject – {exam.subject || "________"}
                  </p>

                  <p className="paper-exam-detail paper-class-detail">
                    Class – {exam.className || "________"}
                  </p>
                </section>

                <div className="paper-meta paper-meta-exam">
                  <span>
                    <b>Time :</b> {exam.duration || "________"}
                  </span>

                  <span className="paper-marks">
                    <b>MM :</b> {exam.marks || "________"}
                  </span>
                </div>

                <div className="paper-rule" />

                <div
                  className="paper-content-preview"
                  dangerouslySetInnerHTML={{
                    __html: editorHTML || "<p>Loading editor...</p>"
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

      <footer className="footer">
        PaperCraft <span>·</span> Create locally. Download instantly. No account
        required.
      </footer>
    </div>
  );
}
