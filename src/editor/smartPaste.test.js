import test from "node:test";
import assert from "node:assert/strict";

import { parsePaperText } from "./smartPaste.js";

test("organizes sections, questions, and multiple choice options", () => {
  const result = parsePaperText([
    "SECTION A",
    "MULTIPLE CHOICE QUESTIONS",
    "1. Pick the correct answer",
    "a. First option",
    "b. Second option"
  ].join("\n"));

  assert.equal(result.questionCount, 1);
  assert.match(result.html, /paper-section-heading/);
  assert.match(result.html, /paper-question paper-question-mcq/);
  assert.match(result.html, /mcq-options/);
  assert.match(result.html, /First option/);
  assert.match(result.html, /Second option/);
});

test("preserves Hindi question numbers and subquestion labels", () => {
  const result = parsePaperText("१. प्रश्न\n(क) पहला भाग");

  assert.equal(result.questionCount, 1);
  assert.equal(result.subquestionCount, 1);
  assert.match(result.html, /१\. प्रश्न/);
  assert.match(result.html, /क\./);
  assert.match(result.html, /पहला भाग/);
});

test("escapes pasted markup instead of treating it as HTML", () => {
  const result = parsePaperText("1. <script>alert(1)</script>");

  assert.match(result.html, /&lt;script&gt;/);
  assert.doesNotMatch(result.html, /<script>/);
});

test("keeps unstructured lines as paragraphs and reports missing questions", () => {
  const result = parsePaperText("Opening note\nAnother note");

  assert.match(result.html, /<p class="paper-paragraph">Opening note<\/p>/);
  assert.equal(result.questionCount, 0);
  assert.ok(result.warnings.some((warning) => warning.includes("No numbered questions")));
});
