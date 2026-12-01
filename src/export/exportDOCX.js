
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  VerticalAlign,
  PageBorderDisplay,
  PageBorderZOrder
} from "docx";

// ==========================================
// DOCUMENT SETTINGS
// ==========================================

const FONT_NAME = "Arial";

const PAGE_WIDTH = 11906;
const PAGE_HEIGHT = 16838;

const BORDER_COLOR = "111111";

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: "FFFFFF"
};

const CELL_BORDER = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER
};

const TABLE_BORDER = {
  top: {
    style: BorderStyle.SINGLE,
    size: 1,
    color: "333333"
  },
  bottom: {
    style: BorderStyle.SINGLE,
    size: 1,
    color: "333333"
  },
  left: {
    style: BorderStyle.SINGLE,
    size: 1,
    color: "333333"
  },
  right: {
    style: BorderStyle.SINGLE,
    size: 1,
    color: "333333"
  },
  insideHorizontal: {
    style: BorderStyle.SINGLE,
    size: 1,
    color: "333333"
  },
  insideVertical: {
    style: BorderStyle.SINGLE,
    size: 1,
    color: "333333"
  }
};

// ==========================================
// LANGUAGE DETECTION
// ==========================================

function containsRTL(text = "") {
  return /[\u0590-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

function getAlignment(element) {
  const align = element.style?.textAlign;

  if (align === "center") return AlignmentType.CENTER;
  if (align === "right" || align === "end") {
    return AlignmentType.RIGHT;
  }
  if (align === "justify") return AlignmentType.JUSTIFIED;

  if (
    containsRTL(element.textContent) ||
    element.getAttribute?.("dir") === "rtl"
  ) {
    return AlignmentType.RIGHT;
  }

  return AlignmentType.LEFT;
}

// ==========================================
// IMAGE HANDLING
// ==========================================

function decodeDataUrl(dataUrl) {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/i.exec(dataUrl || "");

  if (!match) return null;

  const mime = (match[1] || "image/png").toLowerCase();

  const supported = [
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/bmp"
  ];

  if (!supported.includes(mime)) return null;

  const binary = match[2]
    ? atob(match[3])
    : decodeURIComponent(match[3]);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return { bytes, mime };
}

function imageExtension(mime) {
  if (mime.includes("jpeg")) return "jpg";
  if (mime.includes("gif")) return "gif";
  if (mime.includes("bmp")) return "bmp";
  return "png";
}

async function getImageDimensions(bytes) {
  try {
    const blob = new Blob([bytes]);

    const bitmap = await createImageBitmap(blob);

    const dimensions = {
      width: bitmap.width,
      height: bitmap.height
    };

    bitmap.close();

    return dimensions;
  } catch {
    throw new Error("An inserted image could not be decoded for Word export.");
  }
}

async function createImageRun(dataUrl, maxWidth, maxHeight) {
  const decoded = decodeDataUrl(dataUrl);

  if (!decoded) return null;

  const dimensions = await getImageDimensions(decoded.bytes);

  const ratio = Math.min(
    maxWidth / dimensions.width,
    maxHeight / dimensions.height,
    1
  );

  return new ImageRun({
    data: decoded.bytes,
    type: imageExtension(decoded.mime),
    transformation: {
      width: Math.max(1, Math.round(dimensions.width * ratio)),
      height: Math.max(1, Math.round(dimensions.height * ratio))
    }
  });
}

// ==========================================
// TEXT FORMATTING
// ==========================================

function textRuns(node, inheritedMarks = {}) {
  const runs = [];

  function walk(current, marks = {}) {
    if (current.nodeType === Node.TEXT_NODE) {
      if (!current.nodeValue) return;

      const rtl = containsRTL(current.nodeValue) || marks.rtl;

      runs.push(
        new TextRun({
          text: current.nodeValue,
          font: FONT_NAME,
          size: 21,
          color: "111111",
          bold: !!marks.bold,
          italics: !!marks.italic,
          underline: marks.underline ? {} : undefined,
          rightToLeft: rtl
        })
      );

      return;
    }

    if (current.nodeType !== Node.ELEMENT_NODE) return;

    const next = { ...marks };

    if (["STRONG", "B"].includes(current.tagName)) {
      next.bold = true;
    }

    if (["EM", "I"].includes(current.tagName)) {
      next.italic = true;
    }

    if (current.tagName === "U") {
      next.underline = true;
    }

    if (
      current.getAttribute("dir") === "rtl" ||
      containsRTL(current.textContent)
    ) {
      next.rtl = true;
    }

    if (current.tagName === "BR") {
      runs.push(new TextRun({ break: 1 }));
      return;
    }

    for (const child of current.childNodes) {
      walk(child, next);
    }
  }

  for (const child of node.childNodes) {
    walk(child, inheritedMarks);
  }

  return runs.length
    ? runs
    : [new TextRun({ text: "", font: FONT_NAME })];
}

// ==========================================
// PARAGRAPH GENERATION
// ==========================================

function createParagraph(element, options = {}) {
  const rtl =
    containsRTL(element.textContent) ||
    element.getAttribute?.("dir") === "rtl";

  return new Paragraph({
    children: textRuns(element),
    alignment: getAlignment(element),
    bidirectional: rtl,

    spacing: {
      before: 0,
      after: 100,
      line: 300
    },

    keepLines: true,
    ...options
  });
}

// ==========================================
// TABLE GENERATION
// ==========================================

function createTableCell(
  children,
  width,
  options = {}
) {
  return new TableCell({
    children,
    width: {
      size: width,
      type: WidthType.PERCENTAGE
    },

    verticalAlign: VerticalAlign.CENTER,

    margins: {
      top: options.top ?? 60,
      bottom: options.bottom ?? 60,
      left: options.left ?? 100,
      right: options.right ?? 100
    },

    borders: options.borders || CELL_BORDER,
    columnSpan: options.columnSpan
  });
}

function createMetadataCell(label, value, alignment) {
  const rtl = containsRTL(value || "");

  return createTableCell(
    [
      new Paragraph({
        children: [
          new TextRun({
            text: `${label}: `,
            bold: true,
            font: FONT_NAME,
            size: 20
          }),
          new TextRun({
            text: value || "________",
            font: FONT_NAME,
            size: 20,
            rightToLeft: rtl
          })
        ],
        alignment: rtl ? AlignmentType.RIGHT : alignment,
        bidirectional: rtl,
        spacing: {
          before: 35,
          after: 35
        }
      })
    ],
    50
  );
}

function createMetadataTable(exam) {
  const rows = [
    [
      ["Time", exam.duration, AlignmentType.LEFT],
      ["MM", exam.marks, AlignmentType.RIGHT]
    ]
  ];

  return new Table({
    rows: rows.map((row) =>
      new TableRow({
        children: row.map(([label, value, alignment]) =>
          createMetadataCell(label, value, alignment)
        ),
        cantSplit: true
      })
    ),

    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },

    borders: CELL_BORDER
  });
}

// ==========================================
// INSTITUTION HEADER
// ==========================================

async function createInstitutionHeader(institution) {
  const logoRun = institution.logo
    ? await createImageRun(institution.logo, 68, 68)
    : null;

  const logoParagraph = new Paragraph({
    children: logoRun ? [logoRun] : [],
    alignment: AlignmentType.CENTER,
    spacing: {
      before: 0,
      after: 0
    }
  });

  const centerParagraphs = [
    new Paragraph({
      children: [
        new TextRun({
          text: institution.name || "INSTITUTION NAME",
          bold: true,
          font: FONT_NAME,
          size: 38
        })
      ],
      alignment: AlignmentType.CENTER,
      spacing: {
        before: 0,
          after: 25
      },
      keepNext: true
    })
  ];

  if (institution.address) {
    centerParagraphs.push(
      new Paragraph({
        children: [
          new TextRun({
            text: institution.address,
            font: FONT_NAME,
            size: 18
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: {
          after: 20
        },
        keepNext: true
      })
    );
  }

  if (institution.session) {
    centerParagraphs.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Academic Session: ${institution.session}`,
            font: FONT_NAME,
            size: 19,
            bold: true
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: {
          after: 30
        },
        keepNext: true
      })
    );
  }

  return new Table({
    rows: [
      new TableRow({
        children: [
          createTableCell([logoParagraph], 10, {
            top: 0,
            bottom: 0,
            left: 0,
            right: 0
          }),

          createTableCell(centerParagraphs, 80, {
            top: 0,
            bottom: 0,
            left: 50,
            right: 50
          }),

          createTableCell(
            [new Paragraph({ children: [] })],
            10,
            {
              top: 0,
              bottom: 0,
              left: 0,
              right: 0
            }
          )
        ],
        cantSplit: true
      })
    ],

    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },

    borders: CELL_BORDER
  });
}

// ==========================================
// EXAMINATION TITLE
// ==========================================

function createExamTitle(exam) {
  const title = new Paragraph({
    children: [
      new TextRun({
        text: exam.name || "Examination",
        bold: true,
        font: FONT_NAME,
        size: 28
      })
    ],

    alignment: AlignmentType.CENTER,

    spacing: {
      before: 0,
      after: 30
    },

    keepNext: true
  });

  const subject = new Paragraph({
    children: [
      new TextRun({
        text: `Subject – ${exam.subject || "________"}`,
        bold: true,
        font: FONT_NAME,
        size: 27
      })
    ],
    alignment: AlignmentType.CENTER,
    spacing: { after: 20 },
    keepNext: true
  });

  const className = new Paragraph({
    children: [
      new TextRun({
        text: `Class – ${exam.className || "________"}`,
        bold: true,
        font: FONT_NAME,
        size: 27
      })
    ],
    alignment: AlignmentType.CENTER,
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        size: 8,
        color: BORDER_COLOR
      }
    },
    spacing: { after: 80 },
    keepNext: true
  });

  return [title, subject, className];
}

// ==========================================
// EDITOR HTML TO WORD BLOCKS
// ==========================================

async function convertImage(element) {
  const image = await createImageRun(
    element.getAttribute("src"),
    700,
    380
  );

  if (!image) {
    throw new Error(
      "An inserted image could not be embedded in Word. Reinsert it as a PNG, JPEG, GIF, or BMP image."
    );
  }

  return new Paragraph({
    children: [image],
    alignment: AlignmentType.CENTER,
    spacing: {
      before: 120,
      after: 160
    },
    keepLines: true
  });
}

function createContentTable(element) {
  const rows = [
    ...element.querySelectorAll(
      ":scope > thead > tr, :scope > tbody > tr, :scope > tfoot > tr, :scope > tr"
    )
  ];

  const columnCount = Math.max(
    1,
    ...rows.map((row) =>
      [...row.children].reduce(
        (count, cell) => count + Math.max(1, Number(cell.colSpan) || 1),
        0
      )
    )
  );

  const columnWidth = 100 / columnCount;

  const docRows = rows.map((row) => {
    const cells = [...row.children];

    return new TableRow({
      children: cells.map((cell) => {
        const rtl = containsRTL(cell.textContent);
        const columnSpan = Math.max(1, Number(cell.colSpan) || 1);

        return createTableCell(
          [
            new Paragraph({
              children: textRuns(cell, { bold: cell.tagName === "TH" }),
              alignment: rtl
                ? AlignmentType.RIGHT
                : getAlignment(cell),
              bidirectional: rtl,
              spacing: {
                before: 50,
                after: 50,
                line: 280
              }
            })
          ],
          columnWidth * columnSpan,
          {
            borders: TABLE_BORDER,
            columnSpan: columnSpan > 1 ? columnSpan : undefined
          }
        );
      }),
      cantSplit: true
    });
  });

  if (!docRows.length) return null;

  return new Table({
    rows: docRows,
    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },
    borders: TABLE_BORDER
  });
}

async function nodeToBlocks(node) {
  const blocks = [];

  for (const child of node.children) {
    const tag = child.tagName.toLowerCase();

    // Keep each multiple-choice question and its options on one page.
    if (tag === "div" && child.classList.contains("mcq-options")) {
      const options = [...child.children].filter((option) =>
        option.classList.contains("mcq-option")
      );

      options.forEach((option, index) => {
        blocks.push(
          createParagraph(option, {
            keepLines: true,
            keepNext: index < options.length - 1
          })
        );
      });

      continue;
    }

    // Preserve Smart Paste blocks while keeping inline option labels together.
    if (tag === "div") {
      const hasBlockChildren = [...child.children].some((element) =>
        ["P", "DIV", "TABLE", "UL", "OL", "H1", "H2", "H3", "H4", "IMG", "HR"]
          .includes(element.tagName)
      );

      if (hasBlockChildren) {
        blocks.push(...await nodeToBlocks(child));
      } else {
        blocks.push(createParagraph(child, { keepLines: true }));
      }

      continue;
    }

    // TABLES
    if (tag === "table") {
      const table = createContentTable(child);

      if (table) {
        blocks.push(table);
        blocks.push(new Paragraph({ spacing: { after: 80 } }));
      }

      continue;
    }

    // IMAGES
    if (tag === "img") {
      const imageParagraph = await convertImage(child);

      if (imageParagraph) {
        blocks.push(imageParagraph);
      }

      continue;
    }

    // LISTS
    if (tag === "ul" || tag === "ol") {
      for (const li of child.children) {
        const rtl = containsRTL(li.textContent);

        blocks.push(
          new Paragraph({
            children: textRuns(li),
            alignment: rtl
              ? AlignmentType.RIGHT
              : AlignmentType.LEFT,
            bidirectional: rtl,

            bullet:
              tag === "ul"
                ? { indent: 360 }
                : undefined,

            numbering:
              tag === "ol"
                ? {
                    reference: "paper-numbering",
                    level: 0
                  }
                : undefined,

            spacing: {
              before: 0,
              after: 90,
              line: 300
            },

            keepLines: true
          })
        );
      }

      continue;
    }

    // HORIZONTAL RULE
    if (tag === "hr") {
      blocks.push(
        new Paragraph({
          border: {
            bottom: {
              color: BORDER_COLOR,
              style: BorderStyle.SINGLE,
              size: 4
            }
          },
          spacing: {
            before: 120,
            after: 160
          }
        })
      );

      continue;
    }

    // HEADINGS
    const heading =
      tag === "h1"
        ? HeadingLevel.HEADING_1
        : tag === "h2"
          ? HeadingLevel.HEADING_2
          : tag === "h3"
            ? HeadingLevel.HEADING_3
            : tag === "h4"
              ? HeadingLevel.HEADING_4
              : undefined;

    const isHeading = Boolean(heading);

    blocks.push(
      createParagraph(child, {
        heading,

        spacing: {
          before: isHeading ? 200 : 0,
          after: isHeading ? 100 : 100,
          line: 300
        },

        keepNext: isHeading || child.classList.contains("paper-question-text")
      })
    );
  }

  return blocks;
}

// ==========================================
// MAIN DOCX EXPORT
// ==========================================

export async function exportDOCX({
  institution = {},
  exam = {},
  editorHTML = "<p></p>",
  filename = "PaperCraft-Question-Paper.docx"
}) {
  const parser = new DOMParser();

  const body = parser.parseFromString(
    editorHTML || "<p></p>",
    "text/html"
  ).body;

  const headerTable = await createInstitutionHeader(institution);

  const contentBlocks = await nodeToBlocks(body);

  const doc = new Document({
    creator: "PaperCraft",
    title: `${exam.subject || "Question"} Paper`,
    description: "Question paper created using PaperCraft",

    numbering: {
      config: [
        {
          reference: "paper-numbering",
          levels: [
            {
              level: 0,
              format: "decimal",
              text: "%1.",
              alignment: AlignmentType.START,
              style: {
                paragraph: {
                  indent: {
                    left: 720,
                    hanging: 260
                  }
                }
              }
            }
          ]
        }
      ]
    },

    styles: {
      default: {
        document: {
          run: {
            font: FONT_NAME,
            size: 21
          },
          paragraph: {
            spacing: {
              after: 100,
              line: 300
            }
          }
        }
      }
    },

    sections: [
      {
        properties: {
          page: {
            size: {
              width: PAGE_WIDTH,
              height: PAGE_HEIGHT
            },

            margin: {
              top: 510,
              right: 567,
              bottom: 794,
              left: 567
            },

            borders: {
              pageBorders: {
                display: PageBorderDisplay.ALL_PAGES,
                offsetFrom: "page",
                zOrder: PageBorderZOrder.FRONT
              },

              pageBorderTop: {
                style: BorderStyle.DOUBLE,
                size: 12,
                color: BORDER_COLOR,
                space: 18
              },

              pageBorderBottom: {
                style: BorderStyle.DOUBLE,
                size: 12,
                color: BORDER_COLOR,
                space: 18
              },

              pageBorderLeft: {
                style: BorderStyle.DOUBLE,
                size: 12,
                color: BORDER_COLOR,
                space: 18
              },

              pageBorderRight: {
                style: BorderStyle.DOUBLE,
                size: 12,
                color: BORDER_COLOR,
                space: 18
              }
            }
          }
        },

        children: [
          headerTable,

          new Paragraph({
            children: [],
            spacing: {
              before: 50,
              after: 50
            }
          }),

          ...createExamTitle(exam),

          createMetadataTable(exam),

          new Paragraph({
            children: [],
            border: {
              bottom: {
                style: BorderStyle.DOUBLE,
                size: 16,
                color: BORDER_COLOR
              }
            },
            spacing: {
              before: 100,
              after: 160
            }
          }),

          ...contentBlocks
        ]
      }
    ]
  });

  // GENERATE WORD DOCUMENT

  const blob = await Packer.toBlob(doc);

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
