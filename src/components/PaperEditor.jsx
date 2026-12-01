
import { useEditor, EditorContent } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import { editorExtensions } from "../editor/editorExtensions.js";
import EditorToolbar from "./EditorToolbar.jsx";
import { parsePaperText } from "../editor/smartPaste.js";

// Clean pasted HTML while preserving meaningful document structure.
function cleanPastedHTML(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  doc.body.querySelectorAll("script, style, iframe, object, embed").forEach(
    (element) => element.remove()
  );

  doc.body.querySelectorAll("p, div").forEach((element) => {
    const hasContent =
      element.textContent.trim() ||
      element.querySelector("img, table, math");

    if (!hasContent) element.remove();
  });

  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  let node;

  while ((node = walker.nextNode())) {
    node.textContent = node.textContent
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\u00a0/g, " ");
  }

  return doc.body.innerHTML;
}

const INITIAL_CONTENT =
  "<h3>General Instructions</h3>" +
  "<p>1. All questions are compulsory.</p>" +
  "<p>2. Write your answers neatly.</p>" +
  "<h3>Questions</h3>" +
  "<p>Q.1. Write your first question here.</p>";

export default function PaperEditor({
  onEditorReady,
  onContentChange
}) {
  const imageInput = useRef(null);
  const pasteInput = useRef(null);

  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [parseResult, setParseResult] = useState(null);
  const [parseError, setParseError] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);

  const editor = useEditor({
    extensions: editorExtensions,
    content: INITIAL_CONTENT,

    onUpdate: ({ editor: currentEditor }) => {
      onContentChange?.(currentEditor.getHTML());
    },

    editorProps: {
      attributes: {
        class: "paper-editor-content",
        spellcheck: "true",
        "aria-label": "Question paper content editor"
      },

      transformPastedHTML(html) {
        return cleanPastedHTML(html);
      }
    }
  });

  useEffect(() => {
    if (editor) {
      onEditorReady?.(editor);
    }
  }, [editor, onEditorReady]);

  // Close the Smart Paste dialog using Escape.
  useEffect(() => {
    if (!smartPasteOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        closeSmartPaste();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [smartPasteOpen]);

  function closeSmartPaste() {
    setSmartPasteOpen(false);
    setParseResult(null);
    setParseError("");
    setIsReviewing(false);
  }

  function openSmartPaste() {
    setPasteText("");
    setParseResult(null);
    setParseError("");
    setSmartPasteOpen(true);

    setTimeout(() => {
      pasteInput.current?.focus();
    }, 50);
  }

  // Image upload.
  function addImage(event) {
    const file = event.target.files?.[0];

    if (!file || !editor) return;

    if (!file.type.startsWith("image/")) {
      window.alert("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      window.alert("Image size must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const imageSource = String(reader.result);

      editor
        .chain()
        .focus()
        .setImage({
          src: imageSource,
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

  // Parse raw teacher-provided text.
  function reviewPaste() {
    if (!pasteText.trim()) {
      setParseError("Please paste your question paper first.");
      return;
    }

    setIsReviewing(true);
    setParseError("");
    setParseResult(null);

    try {
      const result = parsePaperText(pasteText);

      if (!result || typeof result.html !== "string" || !result.html.trim()) {
        throw new Error(
          "The formatting engine could not generate a valid document. Please check your input."
        );
      }

      setParseResult({
        ...result,
        warnings: Array.isArray(result.warnings)
          ? result.warnings
          : []
      });
    } catch (error) {
      console.error("Smart Paste error:", error);

      setParseError(
        error instanceof Error
          ? error.message
          : "Something went wrong while formatting your paper."
      );
    } finally {
      setIsReviewing(false);
    }
  }

  // Insert only the formatted question content.
  // Institution and examination details remain untouched.
  function insertParsedPaper() {
    if (!editor || !parseResult?.html) return;

    try {
      editor.commands.setContent(parseResult.html);
      closeSmartPaste();
      setPasteText("");
    } catch (error) {
      console.error("Document insertion error:", error);
      setParseError(
        "Could not insert the formatted questions. Please try again."
      );
    }
  }

  const warnings = parseResult?.warnings || [];

  return (
    <section className="editor-card">
      <div className="editor-card-heading">
        <div>
          <h2>Question Paper Editor</h2>
          <p>
            Write, paste, format and organize your examination questions.
          </p>
        </div>

        <span className="local-badge">Local editing</span>
      </div>

      <EditorToolbar
        editor={editor}
        onImage={() => imageInput.current?.click()}
      />

      {/* Smart Paste entry point */}
      <div className="smart-paste-bar">
        <div>
          <strong>Automatically format your question paper</strong>
          <span>
            Paste your teacher's raw questions and let PaperCraft organize
            the structure and formatting.
          </span>
        </div>

        <button
          className="button button-primary"
          type="button"
          onClick={openSmartPaste}
          disabled={!editor}
        >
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

      {/* Main rich-text editor */}
      <EditorContent editor={editor} />

      <div className="editor-hint">
        Tip: Use Smart Paste for raw question-paper drafts. Your existing
        institution header and examination details will remain separate.
      </div>

      {/* Smart Paste dialog */}
      {smartPasteOpen && (
        <div
          className="smart-paste-backdrop"
          role="presentation"
        >
          <section
            className="smart-paste-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="smart-paste-title"
            aria-describedby="smart-paste-description"
          >
            <div className="smart-paste-dialog-heading">
              <div>
                <span className="eyebrow">
                  PAPercraft · LOCAL FORMATTING
                </span>

                <h2 id="smart-paste-title">
                  Smart Paste &amp; Format
                </h2>

                <p id="smart-paste-description">
                  Convert an unformatted question draft into an organized
                  examination document.
                </p>
              </div>

              <button
                className="icon-button"
                type="button"
                aria-label="Close Smart Paste"
                onClick={closeSmartPaste}
              >
                ×
              </button>
            </div>

            {!parseResult ? (
              <>
                <div className="smart-paste-guidance">
                  <strong>Paste questions only</strong>
                  <p>
                    You do not need to paste the institution name, logo,
                    class, subject or examination details again. These are
                    already managed separately in PaperCraft.
                  </p>
                </div>

                <label
                  className="field-label"
                  htmlFor="smart-paste-input"
                >
                  Question paper content
                </label>

                <textarea
                  ref={pasteInput}
                  id="smart-paste-input"
                  className="field smart-paste-input"
                  value={pasteText}
                  onChange={(event) => {
                    setPasteText(event.target.value);
                    setParseResult(null);
                    setParseError("");
                  }}
                  onKeyDown={(event) => {
                    if (
                      (event.ctrlKey || event.metaKey) &&
                      event.key === "Enter"
                    ) {
                      reviewPaste();
                    }
                  }}
                  placeholder={`SECTION A

MULTIPLE CHOICE QUESTIONS 0.5 X 8 = 4

1. The Hindu College was founded by

a. Lord Cornwallis.
b. Raja Ram Mohan Roy.
c. Annie Besant.

SECTION B

VERY SHORT ANSWER TYPE QUESTIONS

1. Who established the first cotton spinning mill in Bombay?`}
                  rows={14}
                  spellCheck="true"
                />

                <div className="smart-paste-footer">
                  <span>
                    {pasteText.trim()
                      ? `${pasteText.trim().split(/\s+/).length} words · ${pasteText.split(/\n/).length} lines`
                      : "Paste your complete question paper here"}
                  </span>

                  <span>Ctrl + Enter to format</span>
                </div>

                {parseError && (
                  <p className="smart-paste-warning" role="alert">
                    {parseError}
                  </p>
                )}

                <div className="smart-paste-actions">
                  <button
                    className="button button-outline"
                    type="button"
                    onClick={closeSmartPaste}
                  >
                    Cancel
                  </button>

                  <button
                    className="button button-primary"
                    type="button"
                    disabled={!pasteText.trim() || isReviewing}
                    onClick={reviewPaste}
                  >
                    {isReviewing
                      ? "Formatting..."
                      : "Review Formatting"}
                  </button>
                </div>
              </>
            ) : (
              <div className="smart-paste-review">
                <div className="smart-paste-review-heading">
                  <div>
                    <span className="eyebrow">FORMATTING PREVIEW</span>
                    <h3>Review your questions</h3>
                    <p>
                      Check the detected structure before inserting it
                      into your editor.
                    </p>
                  </div>
                </div>

                <div className="smart-paste-stats">
                  <div>
                    <strong>{parseResult.questionCount ?? 0}</strong>
                    <span>Questions</span>
                  </div>

                  <div>
                    <strong>{parseResult.subquestionCount ?? 0}</strong>
                    <span>Subquestions</span>
                  </div>

                  <div>
                    <strong>{parseResult.lineCount ?? 0}</strong>
                    <span>Input lines</span>
                  </div>

                  <div>
                    <strong>
                      {parseResult.recognizedMarks ?? "—"}
                    </strong>
                    <span>Recognized marks</span>
                  </div>
                </div>

                {warnings.length > 0 && (
                  <div className="smart-paste-warning-box">
                    <strong>Review these items</strong>

                    {warnings.map((warning, index) => (
                      <p key={`${index}-${warning}`}>
                        {warning}
                      </p>
                    ))}
                  </div>
                )}

                <div className="smart-paste-preview-heading">
                  <strong>Formatted question content</strong>
                  <span>Preview</span>
                </div>

                <div
                  className="smart-paste-preview"
                  dangerouslySetInnerHTML={{
                    __html: parseResult.html
                  }}
                />

                {parseError && (
                  <p className="smart-paste-warning" role="alert">
                    {parseError}
                  </p>
                )}

                <div className="smart-paste-actions">
                  <button
                    className="button button-outline"
                    type="button"
                    onClick={() => {
                      setParseResult(null);
                      setParseError("");
                      pasteInput.current?.focus();
                    }}
                  >
                    Edit pasted text
                  </button>

                  <button
                    className="button button-primary"
                    type="button"
                    onClick={insertParsedPaper}
                    disabled={!editor}
                  >
                    Insert formatted questions
                  </button>
                </div>

                <small>
                  Inserting replaces the existing question content in the
                  editor. Your separately configured institution header
                  and examination details are not changed.
                </small>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
