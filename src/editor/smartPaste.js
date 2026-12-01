
const sectionPattern =
  /^(?:(?:section|भाग|खंड|حصہ)\s+[A-Zअ-हا-ی0-9०-९٠-٩]+|(?:विभाग|شعبہ)\s+[अ-हا-یA-Z0-9०-९٠-٩]+)\s*[:：-]?\s*$/iu;

const questionPattern =
  /^(?:(?:Q(?:uestion)?\.?\s*)([0-9०-९٠-٩]+)\s*[.)।:-]?\s*|([0-9०-९٠-٩]+)\s*[.)।:-]\s*)(.*)$/iu;

const optionPattern =
  /^\s*(?:\(([a-d])\)|([a-d])[.)])\s*(.+)$/iu;

const subquestionPattern =
  /^\s*(?:\(([a-zक-ह])\)|([a-zक-ह])[.)]| \(([ivx]+)\))\s*(.+)$/iu;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function isSubsectionHeading(line) {
  const text = line.trim();

  return (
    /^(?:MULTIPLE CHOICE|VERY SHORT|SHORT ANSWER|LONG ANSWER|MATCH THE FOLLOWING|FILL IN THE BLANKS|TRUE OR FALSE)/i.test(text) ||
    /^(?:लघु उत्तरीय|दीर्घ उत्तरीय|बहुविकल्पीय|रिक्त स्थान)/u.test(text)
  );
}

function createQuestionBlock(question) {
  if (!question) return "";

  const questionText = escapeHTML(question.text);
  const number = escapeHTML(question.number);

  const questionClass = question.options.length >= 2
    ? "paper-question paper-question-mcq"
    : "paper-question";

  let html = `
    <div class="${questionClass}">
      <p class="paper-question-text">
        <strong>${number}. ${questionText}</strong>
      </p>
  `;

  if (question.options.length >= 2) {
    html += `<div class="mcq-options mcq-options-auto">`;

    question.options.forEach((option) => {
      html += `
        <div class="mcq-option">
          <span class="mcq-option-label">${escapeHTML(option.label)}.</span>
          <span class="mcq-option-text">${escapeHTML(option.text)}</span>
        </div>
      `;
    });

    html += `</div>`;
  } else {
    question.options.forEach((option) => {
      question.subquestions.push({
        label: option.label,
        text: option.text
      });
    });
  }

  if (question.subquestions.length) {
    html += `<div class="paper-subquestions">`;

    question.subquestions.forEach((item) => {
      html += `
        <p class="paper-subquestion">
          <span class="subquestion-label">${escapeHTML(item.label)}.</span>
          ${escapeHTML(item.text)}
        </p>
      `;
    });

    html += `</div>`;
  }

  question.continuation.forEach((text) => {
    html += `<p class="paper-question-continuation">${escapeHTML(text)}</p>`;
  });

  html += `</div>`;

  return html;
}

export function parsePaperText(input) {
  const lines = input
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const metadata = {};
  const warnings = [];
  const output = [];

  let currentQuestion = null;
  let questionCount = 0;
  let subquestionCount = 0;
  let recognized = 0;
  let sectionCount = 0;

  function flushQuestion() {
    if (!currentQuestion) return;

    if (currentQuestion.options.length >= 2) {
      subquestionCount += 0;
    } else {
      subquestionCount += currentQuestion.subquestions.length + currentQuestion.options.length;
    }

    output.push(createQuestionBlock(currentQuestion));
    currentQuestion = null;
  }

  for (const line of lines) {
    if (sectionPattern.test(line)) {
      flushQuestion();

      output.push(
        `<h3 class="paper-section-heading">${escapeHTML(line)}</h3>`
      );

      sectionCount++;
      recognized++;
      continue;
    }

    if (isSubsectionHeading(line)) {
      flushQuestion();

      output.push(
        `<h4 class="paper-subsection-heading">${escapeHTML(line)}</h4>`
      );

      recognized++;
      continue;
    }

    const questionMatch = line.match(questionPattern);

    if (questionMatch) {
      flushQuestion();

      const number = questionMatch[1] || questionMatch[2];
      const text = questionMatch[3] || "";

      currentQuestion = {
        number,
        text,
        options: [],
        subquestions: [],
        continuation: []
      };

      questionCount++;
      recognized++;
      continue;
    }

    const optionMatch = line.match(optionPattern);

    if (optionMatch && currentQuestion) {
      const label = optionMatch[1] || optionMatch[2];

      currentQuestion.options.push({
        label,
        text: optionMatch[3]
      });

      recognized++;
      continue;
    }

    const subquestionMatch = line.match(subquestionPattern);

    if (subquestionMatch && currentQuestion) {
      const label =
        subquestionMatch[1] ||
        subquestionMatch[2] ||
        subquestionMatch[3];

      const text =
        subquestionMatch[4] ||
        subquestionMatch[3];

      currentQuestion.subquestions.push({
        label,
        text
      });

      recognized++;
      continue;
    }

    if (currentQuestion) {
      currentQuestion.continuation.push(line);
    } else {
      output.push(
        `<p class="paper-paragraph">${escapeHTML(line)}</p>`
      );
    }
  }

  flushQuestion();

  if (!questionCount) {
    warnings.push(
      "No numbered questions were recognized. Check the question numbering."
    );
  }

  if (/[؀-ۿ]/u.test(input)) {
    warnings.push(
      "Urdu text has been preserved. Review right-to-left alignment in the editor."
    );
  }

  if (!recognized) {
    warnings.push(
      "The text could not be structurally recognized. It has been preserved as paragraphs."
    );
  }

  if (!sectionCount) {
    warnings.push(
      "No section headings were recognized. You can add section headings manually."
    );
  }

  const html = output.join("") ||
    `<p>${escapeHTML(input.trim())}</p>`;

  return {
    metadata,
    html,
    warnings,
    questionCount,
    subquestionCount,
    lineCount: lines.length,
    recognizedMarks: null
  };
}
