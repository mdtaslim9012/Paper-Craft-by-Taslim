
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
  VerticalAlign
} from "docx";

// ------------------------------------------
// DOCUMENT SETTINGS
// ------------------------------------------

const FONT_NAME = "Arial";
const PAGE_WIDTH = 11906;
const PAGE_HEIGHT = 16838;

const BORDER_COLOR = "333333";

const thinBorder = {
  style: BorderStyle.SINGLE,
  size: 1,
  color: "D0D0D0"
};

const noBorder = {
  style: BorderStyle.NONE,
  size: 0,
  color: "FFFFFF"
};

// Detect Urdu / Arabic text
function containsRTL(text = "") {
  return /[\u0590-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

// ------------------------------------------
// IMAGE HANDLING
// ------------------------------------------

function decodeDataUrl(dataUrl) {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/i.exec(dataUrl || "");

  if (!match) return null;

  const mime = match[1] || "image/png";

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
  if (mime.includes("png")) return "png";
  if (mime.includes("gif")) return "gif";
  if (mime.includes("bmp")) return "bmp";

  return "png";
}

// ------------------------------------------
// TEXT FORMATTING
// ------------------------------------------

function textRuns(node, inheritedMarks = {}) {
  const runs = [];

  function walk(n, marks = {}) {
    if (n.nodeType === Node.TEXT_NODE) {
      if (!n.nodeValue) return;

      const rtl = containsRTL(n.nodeValue) || marks.rtl;

      runs.push(
        new TextRun({
          text: n.nodeValue,
          font: FONT_NAME,
          size: 22,
          bold: !!marks.bold,
          italics: !!marks.italic,
          underline: marks.underline ? {} : undefined,
          rightToLeft: rtl
        })
      );

      return;
    }

    if (n.nodeType !== Node.ELEMENT_NODE) return;

    const next = { ...marks };

    if (n.tagName === "STRONG" || n.tagName === "B") {
      next.bold = true;
    }

    if (n.tagName === "EM" || n.tagName === "I") {
      next.italic = true;
    }

    if (n.tagName === "U") {
      next.underline = true;
    }

    if (
      n.getAttribute("dir") === "rtl" ||
      containsRTL(n.textContent)
    ) {
      next.rtl = true;
    }

    if (n.tagName === "BR") {
      runs.push(new TextRun({ break: 1 }));
      return;
    }

    for (const child of n.childNodes) {
      walk(child, next);
    }
  }

  for (const child of node.childNodes) {
    walk(child, inheritedMarks);
  }

  return runs.length ? runs : [new TextRun({ text: "", font: FONT_NAME })];
}

// ------------------------------------------
// PARAGRAPH ALIGNMENT
// ------------------------------------------

function getAlignment(element) {
  const align = element.style?.textAlign;

  if (align === "center") return AlignmentType.CENTER;
  if (align === "right" || align === "end") return AlignmentType.RIGHT;
  if (align === "justify") return AlignmentType.JUSTIFIED;

  if (containsRTL(element.textContent)) {
    return AlignmentType.RIGHT;
  }

  return AlignmentType.LEFT;
}

function createParagraph(element, options = {}) {
  const rtl = containsRTL(element.textContent) ||
    element.getAttribute?.("dir") === "rtl";

  return new Paragraph({
    children: textRuns(element),
    alignment: getAlignment(element),
    bidirectional: rtl,
    spacing: {
      before: options.before ?? 0,
      after: options.after ?? 120,
      line: 300
    },
    keepLines: true,
    ...options
  });
}

// ------------------------------------------
// TABLE FORMATTING
// ------------------------------------------

function createTableBorders() {
  return {
    top: thinBorder,
    bottom: thinBorder,
    left: thinBorder,
    right: thinBorder,
    insideHorizontal: thinBorder,
    insideVertical: thinBorder
  };
}

function createCell(element, width) {
  const rtl = containsRTL(element.textContent);

  return new TableCell({
    children: [
      new Paragraph({
        children: textRuns(element),
        alignment: rtl ? AlignmentType.RIGHT : getAlignment(element),
        bidirectional: rtl,
        spacing: {
          before: 60,
          after: 60,
          line: 280
        }
      })
    ],
    width: {
      size: width,
      type: WidthType.PERCENTAGE
    },
    verticalAlign: VerticalAlign.CENTER,
    margins: {
      top: 100,
      bottom: 100,
      left: 120,
      right: 120
    },
    borders: createTableBorders()
  });
}

function convertTable(element) {
  const rows = [
    ...element.querySelectorAll(
      ":scope > tbody > tr, :scope > thead > tr, :scope > tr"
    )
  ];

  const docRows = rows.map(row => {
    const cells = [...row.children];
    const cellWidth = 100 / Math.max(1, cells.length);

    return new TableRow({
      children: cells.map(cell => createCell(cell, cellWidth)),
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
    borders: createTableBorders()
  });
}

// ------------------------------------------
// EDITOR HTML TO WORD BLOCKS
// ------------------------------------------

async function nodeToBlocks(node) {
  const blocks = [];

  for (const child of node.children) {
    const tag = child.tagName.toLowerCase();

    // TABLE
    if (tag === "table") {
      const table = convertTable(child);

      if (table) {
        blocks.push(table);
        blocks.push(new Paragraph({ spacing: { after: 100 } }));
      }

      continue;
    }

    // IMAGE
    if (tag === "img") {
      const decoded = decodeDataUrl(child.getAttribute("src"));

      if (decoded) {
        const ext = imageExtension(decoded.mime);

        blocks.push(
          new Paragraph({
            children: [
              new ImageRun({
                data: decoded.bytes,
                type: ext,
                transformation: {
                  width: 420,
                  height: 260
                }
              })
            ],
            alignment: AlignmentType.CENTER,
            spacing: {
              before: 120,
              after: 160
            }
          })
        );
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
            alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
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
              after: 100,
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
            after: 180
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
            : undefined;

    const isHeading = !!heading;

    blocks.push(
      createParagraph(child, {
        heading,
        spacing: {
          before: isHeading ? 220 : 0,
          after: isHeading ? 120 : 120,
          line: 300
        },
        keepNext: isHeading
      })
    );
  }

  return blocks;
}

// ------------------------------------------
// INSTITUTION HEADER
// ------------------------------------------

function createHeaderBlocks(institution, exam) {
  const blocks = [];

  // INSTITUTION LOGO
  if (institution.logo) {
    const logo = decodeDataUrl(institution.logo);

    if (logo) {
      blocks.push(
        new Paragraph({
          children: [
            new ImageRun({
              data: logo.bytes,
              type: imageExtension(logo.mime),
              transformation: {
                width: 72,
                height: 72
              }
            })
          ],
          alignment: AlignmentType.CENTER,
          spacing: {
            after: 100
          }
        })
      );
    }
  }

  // INSTITUTION NAME
  if (institution.name) {
    blocks.push(
      new Paragraph({
        children: [
          new TextRun({
            text: institution.name,
            bold: true,
            font: FONT_NAME,
            size: 32
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: {
          before: 40,
          after: 80
        },
        keepNext: true
      })
    );
  }

  // ADDRESS
  if (institution.address) {
    blocks.push(
      new Paragraph({
        children: [
          new TextRun({
            text: institution.address,
            font: FONT_NAME,
            size: 20
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: {
          after: 50
        }
      })
    );
  }

  // ACADEMIC SESSION
  if (institution.session) {
    blocks.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Academic Session: ${institution.session}`,
            font: FONT_NAME,
            size: 20,
            bold: true
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: {
          after: 120
        }
      })
    );
  }

  // EXAMINATION TITLE
  blocks.push(
    new Paragraph({
      children: [
        new TextRun({
          text: exam.name || "Examination",
          font: FONT_NAME,
          size: 28,
          bold: true
        })
      ],
      alignment: AlignmentType.CENTER,
      border: {
        bottom: {
          style: BorderStyle.DOUBLE,
          size: 6,
          color: BORDER_COLOR
        }
      },
      spacing: {
        before: 120,
        after: 180
      },
      keepNext: true
    })
  );

  // EXAMINATION METADATA
  const metadataRows = [
    [
      ["Class", exam.className],
      ["Subject", exam.subject]
    ],
    [
      ["Maximum Marks", exam.marks],
      ["Duration", exam.duration]
    ]
  ];

  const metadataTable = new Table({
    rows: metadataRows.map(row =>
      new TableRow({
        children: row.map(([label, value]) =>
          new TableCell({
            children: [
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
                    size: 20
                  })
                ],
                alignment: AlignmentType.LEFT,
                spacing: {
                  before: 50,
                  after: 50
                }
              })
            ],
            width: {
              size: 50,
              type: WidthType.PERCENTAGE
            },
            verticalAlign: VerticalAlign.CENTER,
            margins: {
              top: 60,
              bottom: 60,
              left: 100,
              right: 100
            },
            borders: {
              top: noBorder,
              bottom: noBorder,
              left: noBorder,
              right: noBorder
            }
          })
        ),
        cantSplit: true
      })
    ),
    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },
    borders: {
      top: noBorder,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder
    }
  });

  blocks.push(metadataTable);

  // FINAL HEADER SEPARATOR
  blocks.push(
    new Paragraph({
      border: {
        bottom: {
          style: BorderStyle.DOUBLE,
          size: 6,
          color: BORDER_COLOR
        }
      },
      spacing: {
        before: 80,
        after: 180
      }
    })
  );

  return blocks;
}

// ------------------------------------------
// MAIN DOCX EXPORT
// ------------------------------------------

export async function exportDOCX({
  institution,
  exam,
  editorHTML,
  filename = "PaperCraft-Question-Paper.docx"
}) {
  const parser = new DOMParser();

  const body = parser.parseFromString(
    editorHTML || "<p></p>",
    "text/html"
  ).body;

  const contentBlocks = await nodeToBlocks(body);

  const headerBlocks = createHeaderBlocks(institution, exam);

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
            size: 22
          },
          paragraph: {
            spacing: {
              after: 120,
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
              top: 850,
              right: 850,
              bottom: 850,
              left: 850
            }
          }
        },

        children: [
          ...headerBlocks,
          ...contentBlocks
        ]
      }
    ]
  });

  // GENERATE WORD FILE
  const blob = await Packer.toBlob(doc);

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
