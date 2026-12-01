const labels = {
  subject: /^(?:subject|विषय|مضمون)\s*[:：-]\s*(.+)$/iu,
  className: /^(?:class|grade|कक्षा|درجہ)\s*[:：-]\s*(.+)$/iu,
  duration: /^(?:time|duration|समयः?|अवधि|وقت)\s*[:：-]\s*(.+)$/iu,
  marks: /^(?:maximum\s+marks|total\s+marks|marks|पूर्णाङ्कः?|पूर्णांक|कुल\s+अङ्क|कुल\s+अंक|अङ्क|अंक|کل\s+نمبر)\s*[:：-]\s*(.+)$/iu,
  examName: /^(?:(?:exam(?:ination)?|परीक्षा|امتحان)(?:\s+name)?)\s*[:：-]\s*(.+)$/iu
};

const digitMap = Object.fromEntries(
  [..."०१२३४५६७८९٠١٢٣٤٥٦٧٨٩"].map((digit, index) => [digit,
    index < 10 ? String(index) : String(index - 10)])
);

function asciiDigits(value) {
  return [...value].map((char) => digitMap[char] ?? char).join("");
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

const sectionPattern = /^(?:(?:section|भाग|खंडः?|खण्डः?|حصہ)\s*[A-Zअ-हا-ی0-9०-९٠-٩]+(?:\s*[:：-].*)?|(?:विभागः?|شعبہ)\s*[अ-हا-یA-Z0-9०-९٠-٩]+(?:\s*[:：-].*)?)$/iu;
const questionPattern = /^(?:(?:Q(?:uestion)?\s*\.?\s*|प्रश्नः?\s*|سوال\s*)([0-9०-९٠-٩]+)(?:\s*[.)।:-])?\s*|([0-9०-९٠-٩]+)\s*[.)।:-]\s*)(.*)$/iu;
const subquestionPattern = /^\s*(?:\(([a-zक-ह])\)|([a-zक-ह])\)|\(([ivx]+)\)|([ivx]+)[.)])\s*(.*)$/iu;
const marksPattern = /(?:\(([^\s)]+)\s*(?:marks?|अंक|نمبر)?\)|\[([^\s\]]+)\s*(?:marks?|अंक|نمبر)?\]|(?:\bmarks?\b|अंक|نمبر)\s*[:=-]?\s*([^\s]+))\s*$/iu;

export function parsePaperText(input) {
  const lines = input.replace(/\r/g, "").split("\n").map((line) => line.trim()).filter(Boolean);
  const metadata = {};
  const body = [];
  const warnings = [];
  const questionMarks = [];
  const subquestionMarks = [];
  let recognized = 0;

  for (const line of lines) {
    let foundMetadata = false;
    for (const [key, pattern] of Object.entries(labels)) {
      const match = line.match(pattern);
      if (match) {
        if (metadata[key]) warnings.push(`More than one ${key} line was found; only the first was used.`);
        else metadata[key] = match[1].trim();
        recognized++;
        foundMetadata = true;
        break;
      }
    }
    if (!foundMetadata) body.push(line);
  }

  const blocks = [];
  let questionCount = 0;
  let subquestionCount = 0;
  let orphanSubquestions = 0;
  let currentQuestion = false;
  for (const line of body) {
    const question = line.match(questionPattern);
    if (sectionPattern.test(line)) {
      blocks.push({ tag: "h3", text: line });
      currentQuestion = false;
      recognized++;
    } else if (question) {
      const text = `${question[1] || question[2]}. ${question[3] || ""}`.trim();
      blocks.push({ tag: "p", text: line });
      const mark = line.match(marksPattern);
      if (mark) questionMarks.push(Number(asciiDigits(mark[1] || mark[2] || mark[3])));
      questionCount++;
      currentQuestion = true;
      recognized++;
    } else if (subquestionPattern.test(line)) {
      if (!currentQuestion) orphanSubquestions++;
      blocks.push({ tag: "p", text: line, subquestion: true });
      const mark = line.match(marksPattern);
      if (mark) subquestionMarks.push(Number(asciiDigits(mark[1] || mark[2] || mark[3])));
      subquestionCount++;
      recognized++;
    } else {
      blocks.push({ tag: "p", text: line, continuation: currentQuestion });
    }
  }

  if (!questionCount) warnings.push("No question numbers were recognized. Unmatched lines will be kept as ordinary paragraphs.");
  if (orphanSubquestions) warnings.push(`${orphanSubquestions} subquestion line(s) appeared before a question number. Review their placement.`);
  const hasQuestionMarks = questionMarks.length > 0;
  const hasSubquestionMarks = subquestionMarks.length > 0;
  const marksAreAmbiguous = hasQuestionMarks && hasSubquestionMarks;
  const parsedMarks = (marksAreAmbiguous ? [] : hasSubquestionMarks ? subquestionMarks : questionMarks)
    .reduce((sum, value) => sum + value, 0);
  const statedMarks = Number(asciiDigits((metadata.marks || "").match(/[0-9०-९٠-٩]+/)?.[0] || "0"));
  if (marksAreAmbiguous) warnings.push("Marks appear on both questions and subquestions. The total may double-count; check it manually.");
  if (!marksAreAmbiguous && (hasQuestionMarks || hasSubquestionMarks) && statedMarks && parsedMarks !== statedMarks) {
    warnings.push(`Recognized question marks total ${parsedMarks}, while maximum marks says ${statedMarks}. Check the paper totals.`);
  }
  if (/[؀-ۿ]/u.test(input)) warnings.push("Urdu lines are preserved; question numbering is recognized where it matches the supported patterns. Review right-to-left layout in the editor.");
  if (!recognized) warnings.push("This text does not match known paper labels or question patterns. It will be inserted as plain paragraphs for manual editing.");

  const html = blocks.map(({ tag, text }) => `<${tag}>${escapeHTML(text)}</${tag}>`).join("") || `<p>${escapeHTML(input.trim())}</p>`;
  return { metadata, html, warnings, questionCount, subquestionCount, lineCount: lines.length, recognizedMarks: hasQuestionMarks || hasSubquestionMarks ? (marksAreAmbiguous ? null : parsedMarks) : null };
}
