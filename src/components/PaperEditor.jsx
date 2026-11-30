
import { useEditor, EditorContent } from "@tiptap/react";
import { useEffect, useRef } from "react";
import { editorExtensions } from "../editor/editorExtensions.js";
import EditorToolbar from "./EditorToolbar.jsx";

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

  return (
    <section className="editor-card">
      <div className="editor-card-heading">
        <div>
          <h2>Question content</h2>
          <p>
            Type or paste your paper. Add tables, images and symbols wherever
            needed.
          </p>
        </div>

        <span className="local-badge">Local editing</span>
      </div>

      <EditorToolbar
        editor={editor}
        onImage={() => imageInput.current?.click()}
      />

      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/bmp"
        hidden
        onChange={addImage}
      />

      <EditorContent editor={editor} />

      <div className="editor-hint">
        Tip: Paste text from Word, Notes or WhatsApp. Extra blank paragraphs
        and repeated spaces in pasted content are cleaned automatically.
      </div>
    </section>
  );
}
