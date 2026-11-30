import html2pdf from "html2pdf.js";

export async function exportPDF(element, filename = "PaperCraft-Question-Paper.pdf") {
  if (!element) throw new Error("The paper preview is not ready.");
  const options = {
    margin: 0,
    filename,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      windowWidth: element.scrollWidth
    },
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait", compress: true },
    pagebreak: { mode: ["css", "legacy"], avoid: ["tr", "img", ".keep-together"] }
  };
  await html2pdf().set(options).from(element).save();
}