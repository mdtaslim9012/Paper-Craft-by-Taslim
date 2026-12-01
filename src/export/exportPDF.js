
import html2pdf from "html2pdf.js";

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const A4_CSS_WIDTH = 794;

function drawPageBorders(pdf) {
  const pageCount = pdf.internal.getNumberOfPages();

  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page);
    pdf.setDrawColor(17, 17, 17);

    // Double border to match the formal examination-paper layout.
    pdf.setLineWidth(0.45);
    pdf.rect(4, 4, PAGE_WIDTH - 8, PAGE_HEIGHT - 8);

    pdf.setLineWidth(0.25);
    pdf.rect(5.5, 5.5, PAGE_WIDTH - 11, PAGE_HEIGHT - 11);
  }
}

async function waitForImages(element) {
  const images = Array.from(element.querySelectorAll("img"));

  await Promise.all(
    images.map(async (img) => {
      if (img.complete) {
        if (img.naturalWidth > 0) return;
        throw new Error("An inserted image could not be loaded for PDF export.");
      }

      if (typeof img.decode === "function") {
        try {
          await img.decode();
          return;
        } catch {
          // Fall back to load events for browsers without a usable decode().
        }
      }

      await new Promise((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          cleanup();
          reject(new Error("An inserted image took too long to load for PDF export."));
        }, 15000);

        function cleanup() {
          window.clearTimeout(timeout);
          img.removeEventListener("load", onLoad);
          img.removeEventListener("error", onError);
        }

        function onLoad() {
          cleanup();
          resolve();
        }

        function onError() {
          cleanup();
          reject(new Error("An inserted image could not be loaded for PDF export."));
        }

        img.addEventListener("load", onLoad, { once: true });
        img.addEventListener("error", onError, { once: true });

        if (img.complete) {
          if (img.naturalWidth > 0) onLoad();
          else onError();
        }
      });
    })
  );
}

function createExportClone(element) {
  const clone = element.cloneNode(true);

  clone.removeAttribute("id");
  clone.style.width = "210mm";
  clone.style.minWidth = "210mm";
  clone.style.maxWidth = "210mm";
  clone.style.minHeight = "297mm";
  clone.style.height = "auto";
  clone.style.margin = "0";
  clone.style.boxSizing = "border-box";
  clone.style.position = "static";
  clone.style.transform = "none";
  clone.style.boxShadow = "none";
  clone.style.background = "#ffffff";

  // Keep the original border space, but let PDF draw
  // consistent borders on every generated page.
  clone.style.borderColor = "transparent";

  const content = clone.querySelector(".paper-content-preview");

  if (content) {
    content.style.minHeight = "0";
  }

  const wrapper = document.createElement("div");

  wrapper.setAttribute("data-papercraft-export", "true");

  Object.assign(wrapper.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: `${A4_CSS_WIDTH}px`,
    margin: "0",
    padding: "0",
    background: "#ffffff",
    zIndex: "-1",
    overflow: "visible"
  });

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  return { wrapper, clone };
}

export async function exportPDF(
  element,
  filename = "PaperCraft-Question-Paper.pdf"
) {
  if (!element) {
    throw new Error("The paper preview is not ready.");
  }

  await document.fonts.ready;

  const { wrapper, clone } = createExportClone(element);

  try {
    await waitForImages(clone);

    // Allow the browser to calculate the cloned layout.
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });

    const options = {
      margin: 0,
      filename,

      image: {
        type: "jpeg",
        quality: 0.98
      },

      html2canvas: {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        logging: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: A4_CSS_WIDTH,
        onclone: (clonedDocument) => {
          const clonedPaper =
            clonedDocument.querySelector(".paper-page");

          if (clonedPaper) {
            clonedPaper.style.width = "210mm";
            clonedPaper.style.minWidth = "210mm";
            clonedPaper.style.maxWidth = "210mm";
            clonedPaper.style.margin = "0";
            clonedPaper.style.boxShadow = "none";
            clonedPaper.style.borderColor = "transparent";
            clonedPaper.style.background = "#ffffff";
          }
        }
      },

      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait",
        compress: true
      },

      pagebreak: {
        mode: ["css", "legacy"],
        avoid: [
          "tr",
          "img",
          "h1",
          "h2",
          "h3",
          "h4",
          ".keep-together",
          ".mcq-option",
          ".paper-question-mcq"
        ]
      }
    };

    const worker = html2pdf()
      .set(options)
      .from(clone)
      .toPdf();

    const pdf = await worker.get("pdf");

    drawPageBorders(pdf);

    await worker.save();
  } finally {
    wrapper.remove();
  }
}
