(function () {
  const C = window.TC204Convenors;
  if (!C) return;

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function safeName(meta) {
    const g = (meta.group || "group").replace(/\s+/g, "");
    const d = (meta.plenaryDate || meta.reportDate || "draft").replace(/[^\d-]/g, "");
    return `${g}_Convenor_Report_${d}`;
  }

  function formatDisplayDate(iso) {
    if (!iso) return "";
    const monthOnly = String(iso).match(/^(\d{4})-(\d{2})$/);
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m && monthOnly) {
      const months = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      return `${months[parseInt(monthOnly[2], 10) - 1]} ${monthOnly[1]}`;
    }
    if (!m) return iso;
    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    return `${parseInt(m[3], 10)} ${months[parseInt(m[2], 10) - 1]} ${m[1]}`;
  }

  function parsePipeRows(text) {
    return String(text || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => l.split("|").map((c) => c.trim()));
  }

  function itemsByCategory(state, category) {
    return state.items.filter((i) => {
      const t = C.getTemplate(i.type);
      return t && t.category === category;
    });
  }

  function buildDocxTable(rows, docx) {
    const { Table, TableRow, TableCell, Paragraph, TextRun, WidthType, BorderStyle } =
      docx;
    const border = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
    const borders = { top: border, bottom: border, left: border, right: border };
    const colCount = Math.max(...rows.map((r) => r.length), 1);
    const width = Math.floor(9000 / colCount);

    return new Table({
      width: { size: 9000, type: WidthType.DXA },
      rows: rows.map(
        (row, rowIndex) =>
          new TableRow({
            children: Array.from({ length: colCount }, (_, i) => {
              const text = row[i] || "";
              return new TableCell({
                borders,
                width: { size: width, type: WidthType.DXA },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text,
                        bold: rowIndex === 0,
                        size: 20,
                      }),
                    ],
                  }),
                ],
              });
            }),
          })
      ),
    });
  }

  function appendResolutionBody(children, text, docx) {
    const { Paragraph, TextRun } = docx;
    const lines = String(text || "").split("\n");
    let tableRows = [];

    function flushTable() {
      if (!tableRows.length) return;
      const parsed = tableRows.map((line) =>
        line
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim())
      );
      // drop markdown separator rows
      const filtered = parsed.filter((r) => !r.every((c) => /^[-: ]+$/.test(c)));
      if (filtered.length) children.push(buildDocxTable(filtered, docx));
      tableRows = [];
    }

    lines.forEach((line) => {
      if (line.startsWith("|")) {
        tableRows.push(line);
        return;
      }
      flushTable();
      if (line.startsWith("- ")) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line.slice(2), size: 22 })],
            bullet: { level: 0 },
            spacing: { after: 60 },
          })
        );
      } else {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line || " ", size: 22 })],
            spacing: { after: 80 },
          })
        );
      }
    });
    flushTable();
  }

  function appendDetailFields(children, fields, docx) {
    const { Paragraph, TextRun } = docx;
    (fields || []).forEach(([label, body]) => {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 60 },
          children: [
            new TextRun({ text: `${label}: `, bold: true, size: 22 }),
            new TextRun({ text: String(body || "").split("\n")[0] || "", size: 22 }),
          ],
        })
      );
      const rest = String(body || "").split("\n").slice(1);
      rest.forEach((line) => {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line || " ", size: 22 })],
            spacing: { after: 40 },
          })
        );
      });
    });
  }

  const HEADING_NUMBERING = "convenor-headings";

  function headingNumbering() {
    return {
      config: [
        {
          reference: HEADING_NUMBERING,
          levels: [
            {
              level: 0,
              format: window.docx.LevelFormat.DECIMAL,
              text: "%1.",
              alignment: window.docx.AlignmentType.START,
              style: {
                paragraph: {
                  indent: { left: 432, hanging: 432 },
                },
              },
            },
            {
              level: 1,
              format: window.docx.LevelFormat.DECIMAL,
              text: "%1.%2",
              alignment: window.docx.AlignmentType.START,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 432 },
                },
              },
            },
          ],
        },
      ],
    };
  }

  function sectionHeading(text, level) {
    const { Paragraph, HeadingLevel } = window.docx;
    return new Paragraph({
      text,
      heading: level === 1 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_1,
      numbering: {
        reference: HEADING_NUMBERING,
        level,
      },
    });
  }

  C.exportDocx = async function exportDocx(state) {
    if (!window.docx) {
      alert("DOCX library failed to load. Check your network connection and reload.");
      return;
    }
    const docx = window.docx;
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = docx;
    const meta = state.meta;
    const children = [];

    const groupLabel = meta.group || "";

    children.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        children: [
          new TextRun({
            text: `Convenor Report: ISO/TC 204/${groupLabel}`,
            bold: true,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { after: 300 },
        children: [
          new TextRun({
            text: [meta.groupTitle, formatDisplayDate(meta.plenaryDate || meta.reportDate)]
              .filter(Boolean)
              .join(", "),
            italics: true,
            size: 24,
          }),
        ],
      })
    );

    // Proposed resolutions
    children.push(sectionHeading("Proposed resolutions", 0));
    const resolutions = itemsByCategory(state, "resolution");
    if (!resolutions.length) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: "None", italics: true, size: 22 })],
        })
      );
    } else {
      resolutions.forEach((item) => {
        const template = C.getTemplate(item.type);
        children.push(sectionHeading(C.resolveHeading(item), 1));
        appendResolutionBody(children, template.resolutionText(item, meta), docx);
        appendDetailFields(children, template.detailFields(item), docx);
      });
    }

    // Other major items
    children.push(
      sectionHeading("Other major items of interest to the TC", 0),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: "Any non-resolution item that deserves an opportunity for discussion or requires awareness across the entire TC.",
            italics: true,
            size: 20,
            color: "666666",
          }),
        ],
      })
    );
    const major = itemsByCategory(state, "major");
    if (!major.length) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: "None", italics: true, size: 22 })],
        })
      );
    } else {
      major.forEach((item) => {
        children.push(sectionHeading(C.resolveHeading(item), 1));
        String(item.detail || "")
          .split("\n")
          .forEach((line) => {
            const bullet = line.trim().match(/^[-*•]\s*(.*)$/);
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: bullet ? bullet[1] : line || " ",
                    size: 22,
                  }),
                ],
                bullet: bullet ? { level: 0 } : undefined,
                spacing: { after: 60 },
              })
            );
          });
      });
    }

    // Other items
    children.push(
      sectionHeading("Other items of interest", 0),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: "Any other item that should be highlighted but does not need discussion at the plenary.",
            italics: true,
            size: 20,
            color: "666666",
          }),
        ],
      })
    );
    const other = itemsByCategory(state, "other");
    if (!other.length) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: "None", italics: true, size: 22 })],
        })
      );
    } else {
      other.forEach((item) => {
        children.push(sectionHeading(C.resolveHeading(item), 1));
        String(item.detail || "")
          .split("\n")
          .forEach((line) => {
            const bullet = line.trim().match(/^[-*•]\s*(.*)$/);
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: bullet ? bullet[1] : line || " ",
                    size: 22,
                  }),
                ],
                bullet: bullet ? { level: 0 } : undefined,
                spacing: { after: 60 },
              })
            );
          });
      });
    }

    // Meetings since last report
    const meetingCount = Number(meta.meetingsSince);
    const meetingsText = Number.isFinite(meetingCount)
      ? `${meta.group || "The group"} held ${meetingCount} meeting${
          meetingCount === 1 ? "" : "s"
        } since the last report.`
      : meta.meetingsSince || "None recorded.";
    children.push(
      sectionHeading("Meetings since last report", 0),
      new Paragraph({
        children: [
          new TextRun({
            text: meetingsText,
            size: 22,
          }),
        ],
        spacing: { after: 200 },
      })
    );

    // Upcoming meetings
    children.push(sectionHeading("Upcoming meetings", 0));
    const upcoming = Array.isArray(meta.upcomingMeetings)
      ? meta.upcomingMeetings
      : parsePipeRows(meta.upcomingMeetings).map((r) => ({
          topic: r[0] || "",
          date: r[1] || "",
        }));
    if (!upcoming.length) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: "None recorded.", italics: true, size: 22 })],
        })
      );
    } else {
      children.push(
        buildDocxTable(
          [
            ["Topic", "Date"],
            ...upcoming.map((r) => [
              r.topic || "",
              formatDisplayDate(r.date) || r.date || "",
            ]),
          ],
          docx
        )
      );
    }

    // Current projects
    children.push(
      sectionHeading("Current projects", 0),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: "The following lists the projects and activities of the working group since the last report along with an indication of their development stage and the number of meetings where it was discussed since the last report.",
            size: 22,
          }),
        ],
      })
    );
    const projects = Array.isArray(meta.currentProjects)
      ? meta.currentProjects
      : parsePipeRows(meta.currentProjects).map((r) => ({
          project: r[0] || "",
          title: r.length >= 6 ? r[1] || "" : "",
          target: r.length >= 6 ? r[2] || "" : r[1] || "",
          stage: r.length >= 6 ? r[3] || "" : r[2] || "",
          limitDate: r.length >= 7 ? r[4] || "" : "",
          mtgs: r.length >= 7 ? r[5] || "" : r.length >= 6 ? r[4] || "" : r[3] || "",
          notes: r.length >= 7 ? r[6] || "" : r.length >= 6 ? r[5] || "" : r[4] || "",
        }));
    if (!projects.length) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: "None recorded.", italics: true, size: 22 })],
        })
      );
    } else {
      children.push(
        buildDocxTable(
          [
            ["Project", "Title", "Target", "Stage", "Limit date", "Mtgs", "Notes"],
            ...projects.map((r) => [
              r.project || "",
              r.title || "",
              r.target || "",
              r.stage || "",
              formatDisplayDate(r.limitDate) || r.limitDate || "",
              r.mtgs || "",
              r.notes || "",
            ]),
          ],
          docx
        )
      );
    }

    const doc = new Document({
      numbering: headingNumbering(),
      sections: [{ properties: {}, children }],
    });
    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, `${safeName(meta)}.docx`);
  };

  /**
   * Visual style matched to the TC 204 convenor report PPTX template:
   * gold header bar, white header text, Arial, ISO logo bottom-right, 4:3.
   */
  const PPTX_STYLE = {
    gold: "F3CC5F",
    text: "4E3B30",
    muted: "666666",
    white: "FFFFFF",
    font: "Arial",
    logoUrl: "/assets/convenors/pptx/image2.jpeg",
  };

  async function loadImageDataUrl(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const blob = await res.blob();
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (_) {
      return null;
    }
  }

  function applyChrome(pres, slide, meta, slideNo, logoData) {
    // Gold header bar (template master rectangle)
    slide.addShape(pres.shapes.RECTANGLE, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.52,
      fill: { color: PPTX_STYLE.gold },
      line: { color: PPTX_STYLE.gold },
    });

    const dateLabel =
      formatDisplayDate(meta.plenaryDate || meta.reportDate) ||
      meta.plenaryDate ||
      meta.reportDate ||
      "";
    slide.addText(dateLabel, {
      x: 0.5,
      y: 0.05,
      w: 2.2,
      h: 0.4,
      fontSize: 12,
      fontFace: PPTX_STYLE.font,
      color: PPTX_STYLE.white,
      valign: "middle",
    });
    slide.addText("ISO/TC 204", {
      x: 2.32,
      y: 0.05,
      w: 5.2,
      h: 0.4,
      fontSize: 12,
      fontFace: PPTX_STYLE.font,
      bold: true,
      color: PPTX_STYLE.white,
      align: "center",
      valign: "middle",
    });
    slide.addText(`Slide ${slideNo}`, {
      x: 7.68,
      y: 0.05,
      w: 1.8,
      h: 0.4,
      fontSize: 12,
      fontFace: PPTX_STYLE.font,
      color: PPTX_STYLE.white,
      align: "right",
      valign: "middle",
    });

    if (logoData) {
      slide.addImage({
        data: logoData,
        x: 9.02,
        y: 6.59,
        w: 0.83,
        h: 0.77,
      });
    }
  }

  function parseMarkdownTables(text) {
    const lines = String(text || "").split("\n");
    const blocks = [];
    let buf = [];
    let prose = [];

    function flushProse() {
      if (prose.length) {
        blocks.push({ type: "text", text: prose.join("\n") });
        prose = [];
      }
    }
    function flushTable() {
      if (!buf.length) return;
      const rows = buf
        .map((l) =>
          l
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => c.trim())
        )
        .filter((r) => !r.every((c) => /^[-: ]+$/.test(c)));
      if (rows.length) blocks.push({ type: "table", rows });
      buf = [];
    }

    lines.forEach((line) => {
      if (line.startsWith("|")) {
        flushProse();
        buf.push(line);
      } else {
        flushTable();
        prose.push(line);
      }
    });
    flushTable();
    flushProse();
    return blocks;
  }

  function addBodyBlocks(slide, text, startY, opts) {
    opts = opts || {};
    let y = startY;
    const maxY = opts.maxY || 6.4;
    const blocks = parseMarkdownTables(text);
    blocks.forEach((block) => {
      if (y >= maxY) return;
      if (block.type === "table") {
        const rows = block.rows.map((r, i) =>
          r.map((c) => ({
            text: c,
            options: {
              bold: i === 0,
              color: PPTX_STYLE.text,
              fontFace: PPTX_STYLE.font,
              fontSize: 12,
              align: "left",
              valign: "middle",
            },
          }))
        );
        const h = Math.min(0.35 * rows.length, maxY - y);
        slide.addTable(rows, {
          x: 0.5,
          y,
          w: 8.4,
          h,
          border: [
            { pt: 0.5, color: "999999" },
            { pt: 0.5, color: "999999" },
            { pt: 0.5, color: "999999" },
            { pt: 0.5, color: "999999" },
          ],
          colW: rows[0] ? rows[0].map(() => 8.4 / rows[0].length) : [8.4],
        });
        y += h + 0.15;
      } else {
        const t = block.text.trim();
        if (!t) {
          y += 0.1;
          return;
        }
        const lines = t.split("\n").length;
        const h = Math.min(0.28 * Math.max(lines, 1) + 0.1, maxY - y);
        slide.addText(t, {
          x: 0.5,
          y,
          w: 8.5,
          h,
          fontSize: opts.fontSize || 14,
          fontFace: PPTX_STYLE.font,
          color: PPTX_STYLE.text,
          valign: "top",
        });
        y += h + 0.08;
      }
    });
    return y;
  }

  C.exportPptx = async function exportPptx(state) {
    const PptxGenJS = window.PptxGenJS;
    if (!PptxGenJS) {
      alert("PPTX library failed to load. Check your network connection and reload.");
      return;
    }

    const meta = state.meta;
    const logoData = await loadImageDataUrl(PPTX_STYLE.logoUrl);
    const pres = new PptxGenJS();
    pres.defineLayout({ name: "SCREEN_4x3", width: 10, height: 7.5 });
    pres.layout = "SCREEN_4x3";
    pres.author = "ISO/TC 204 Convenor Report Builder";
    pres.title = `${meta.group} Convenor Report ${meta.plenaryDate || meta.reportDate}`;

    const resolutions = itemsByCategory(state, "resolution");
    const major = itemsByCategory(state, "major");
    let slideNo = 0;

    function newSlide() {
      slideNo += 1;
      const slide = pres.addSlide();
      applyChrome(pres, slide, meta, slideNo, logoData);
      return slide;
    }

    // Title slide — matches template layout1 pattern
    {
      const slide = newSlide();
      const leftLines = [
        meta.preparedBy || "",
        meta.group || "",
        meta.groupTitle || "",
        meta.plenaryLocation || "",
        formatDisplayDate(meta.plenaryDate) || meta.plenaryDate || formatDisplayDate(meta.reportDate) || "",
      ].filter(Boolean);
      slide.addText(leftLines.join("\n"), {
        x: 0.5,
        y: 3.6,
        w: 4.5,
        h: 2.2,
        fontSize: 16,
        fontFace: PPTX_STYLE.font,
        bold: true,
        color: PPTX_STYLE.text,
        valign: "top",
      });
      slide.addText(
        [meta.plenaryLabel || "ISO/TC 204 Plenary", `${meta.group} Convenor Report`]
          .filter(Boolean)
          .join("\n"),
        {
          x: 0.5,
          y: 0.75,
          w: 9.0,
          h: 2.6,
          fontSize: 32,
          fontFace: PPTX_STYLE.font,
          color: PPTX_STYLE.text,
          valign: "middle",
        }
      );
    }

    // Major issues overview
    const overviewItems = [...resolutions, ...major];
    if (overviewItems.length) {
      const slide = newSlide();
      slide.addText("Major Issues of Interest to the TC", {
        x: 0.5,
        y: 0.7,
        w: 9.0,
        h: 0.55,
        fontSize: 24,
        fontFace: PPTX_STYLE.font,
        color: PPTX_STYLE.text,
      });
      slide.addText(
        overviewItems.map((item) => {
          const t = C.getTemplate(item.type);
          const prefix =
            t.category === "resolution"
              ? item.ref || item.oldRef || item.newRef || ""
              : "";
          const label = [prefix, C.resolveHeading(item)].filter(Boolean).join("  ");
          return { text: label, options: { bullet: false, breakLine: true, bold: true } };
        }),
        {
          x: 0.5,
          y: 1.4,
          w: 8.5,
          h: 4.8,
          fontSize: 16,
          fontFace: PPTX_STYLE.font,
          color: PPTX_STYLE.text,
          valign: "top",
          paraSpacingAfter: 10,
        }
      );
    }

    // Resolution request slides
    resolutions.forEach((item) => {
      const template = C.getTemplate(item.type);
      const slide = newSlide();
      slide.addText("Resolution Request", {
        x: 0.5,
        y: 0.7,
        w: 9.0,
        h: 0.5,
        fontSize: 24,
        fontFace: PPTX_STYLE.font,
        color: PPTX_STYLE.text,
      });

      let y = addBodyBlocks(
        slide,
        template.resolutionText(item, meta),
        1.3,
        { fontSize: 14, maxY: 5.5 }
      );

      // Compact supporting labels on-slide (template style), full text remains in DOCX
      const details = (template.detailFields && template.detailFields(item)) || [];
      const compact = details
        .filter(([label]) =>
          /^(Project Leader|Target|Justification|Scope|Assigned subgroup)$/i.test(label)
        )
        .slice(0, 3);
      if (compact.length && y < 6.2) {
        const lines = compact.map(([label, body]) => {
          const oneLine = String(body || "").replace(/\s+/g, " ").trim();
          const clipped =
            oneLine.length > 180 ? oneLine.slice(0, 177) + "…" : oneLine;
          return {
            text: [
              { text: `${label}: `, options: { bold: true } },
              { text: clipped },
            ],
            options: { breakLine: true },
          };
        });
        slide.addText(lines, {
          x: 0.5,
          y: Math.max(y, 5.2),
          w: 8.5,
          h: 1.0,
          fontSize: 12,
          fontFace: PPTX_STYLE.font,
          color: PPTX_STYLE.text,
          valign: "top",
        });
      }
    });

    // Major item slides
    major.forEach((item) => {
      const slide = newSlide();
      slide.addText("Major Issues of Interest to the TC", {
        x: 0.5,
        y: 0.7,
        w: 9.0,
        h: 0.5,
        fontSize: 24,
        fontFace: PPTX_STYLE.font,
        color: PPTX_STYLE.text,
      });
      slide.addText(C.resolveHeading(item) || "", {
        x: 0.5,
        y: 1.35,
        w: 8.5,
        h: 0.45,
        fontSize: 18,
        fontFace: PPTX_STYLE.font,
        bold: true,
        color: PPTX_STYLE.text,
      });
      const bullets = (item.slideBullets || item.detail || "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => l.replace(/^[-*•]\s*/, ""));
      slide.addText(
        bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })),
        {
          x: 0.5,
          y: 1.9,
          w: 8.5,
          h: 4.2,
          fontSize: 16,
          fontFace: PPTX_STYLE.font,
          color: PPTX_STYLE.text,
          valign: "top",
        }
      );
    });

    await pres.writeFile({ fileName: `${safeName(meta)}_Plenary.pptx` });
  };
})();

