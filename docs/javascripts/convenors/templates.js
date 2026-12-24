/**
 * Resolution and awareness-item templates for TC 204 convenor reports.
 *
 * Structure follows the TC 204 convenor report DOCX/PPTX pattern
 * (Proposed resolutions → major items → other items → meetings → projects).
 *
 * Formal resolution text stays short and references the dated convenor's report
 * for full scope, justification, and other supporting detail (ISO/IEC Directives
 * Part 1 clause 2.2.2 for PWIs, etc.).
 */
window.TC204Convenors = window.TC204Convenors || {};

const HEADING = {
  key: "heading",
  label: "Short heading (appears in report / slide title)",
  required: true,
};

/** Full heading should fit on one report/slide line. */
const HEADING_LINE_LIMIT = 80;

function shortDocumentTitle(title) {
  const text = String(title || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  const parts = text.split(/\s*[—–]\s*|\s+-\s+/);
  if (parts.length > 1) {
    return parts.slice(1).join(" — ").trim() || text;
  }
  return text;
}

function formulaicHeading(template, item) {
  const formula = template && template.headingFormula;
  if (!formula) return String((item && item.heading) || "").trim();
  const action = formula.action;
  const shortTitle = shortDocumentTitle(item && item[formula.titleKey || "title"]);
  const ref = String((item && item[formula.refKey || "ref"]) || "").trim();
  const titled = shortTitle ? `${action} for ${shortTitle}` : "";
  if (titled && titled.length <= HEADING_LINE_LIMIT) return titled;
  if (ref) return `${action} for ${ref}`;
  return titled || action;
}

window.TC204Convenors.shortDocumentTitle = shortDocumentTitle;
window.TC204Convenors.formulaicHeading = formulaicHeading;
window.TC204Convenors.resolveHeading = function (item) {
  const template = window.TC204Convenors.getTemplate(item && item.type);
  if (template && template.headingFormula) {
    return formulaicHeading(template, item);
  }
  return String((item && item.heading) || "").trim();
};

window.TC204Convenors.templates = [
  {
    id: "new_pwi",
    label: "New preliminary work item (PWI)",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "New PWI", titleKey: "title", refKey: "ref" },
    help:
      "Directives 2.2.2 require title, scope, justification, and subgroup assignment. Full text goes in the report; the resolution only references it. The report heading is generated from the title or reference.",
    fields: [
      { key: "ref", label: "Document reference (blank if unknown)", optional: true },
      { key: "title", label: "Title", required: true },
      { key: "scope", label: "Scope (full text for the report)", required: true, multiline: true },
      {
        key: "justification",
        label: "Justification (full text for the report)",
        required: true,
        multiline: true,
      },
      {
        key: "assignedTo",
        label: "Assigned subgroup (e.g. WG 19)",
        required: true,
      },
      { key: "other", label: "Other relevant information", optional: true, multiline: true },
    ],
    resolutionText(item, meta) {
      const ref = item.ref || "(number to be assigned)";
      return [
        `ISO/TC 204 resolves to create the following Preliminary Work Item, noting that the scope, justification, subgroup assignment, and any other supporting information are set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”):`,
        "",
        table([["Ref", "Title"], [ref, item.title]]),
      ].join("\n");
    },
    detailFields(item) {
      return [
        ["Scope", item.scope],
        ["Justification", item.justification],
        ["Assigned subgroup", item.assignedTo],
        item.other ? ["Other information", item.other] : null,
      ].filter(Boolean);
    },
  },
  {
    id: "new_np",
    label: "New work item and NP ballot",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "New NP", titleKey: "title", refKey: "ref" },
    help: "Project leader and related details belong on Form 4, not in the resolution. The report heading is generated from the title or reference.",
    fields: [
      { key: "ref", label: "Document reference (blank if unknown)", optional: true },
      { key: "title", label: "Title", required: true },
      {
        key: "scope",
        label: "Proposed scope (for the report; referenced by the resolution)",
        required: true,
        multiline: true,
      },
      { key: "target", label: "Target deliverable (e.g. IS, TS, TR)", optional: true },
      { key: "projectLeader", label: "Project leader (for the report)", optional: true },
      {
        key: "notes",
        label: "Notes for the report (optional)",
        optional: true,
        multiline: true,
      },
    ],
    resolutionText(item, meta) {
      const ref = item.ref || "(number to be assigned)";
      return [
        `ISO/TC 204 resolves to create the following Work Item and send it to NP ballot, noting that the proposed scope and any supporting information are set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”):`,
        "",
        table([["Ref", "Title"], [ref, item.title]]),
      ].join("\n");
    },
    detailFields(item) {
      return [
        item.projectLeader ? ["Project Leader", item.projectLeader] : null,
        item.target ? ["Target", item.target] : null,
        ["Scope", item.scope],
        item.notes ? ["Notes", item.notes] : null,
      ].filter(Boolean);
    },
  },
  {
    id: "pwi_to_np",
    label: "NP ballot for existing PWI",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "NP ballot", titleKey: "title", refKey: "ref" },
    help: "Project leader and related details belong on Form 4; record them in the report for awareness. The report heading is generated from the title or reference.",
    fields: [
      { key: "ref", label: "PWI / document reference", required: true },
      { key: "title", label: "Title", required: true },
      { key: "scope", label: "Scope (full text for the report)", required: true, multiline: true },
      {
        key: "justification",
        label: "Justification (full text for the report)",
        required: true,
        multiline: true,
      },
      { key: "target", label: "Target deliverable (e.g. TS)", optional: true },
      { key: "projectLeader", label: "Project leader (for the report)", optional: true },
      {
        key: "coordination",
        label: "Coordination points (optional)",
        optional: true,
      },
      { key: "notes", label: "Notes (optional)", optional: true, multiline: true },
    ],
    resolutionText(item, meta) {
      return [
        `ISO/TC 204 resolves to send the following Preliminary Work Item to NP ballot, noting that the scope, justification, and any supporting information are set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”):`,
        "",
        table([["Ref", "Title"], [item.ref, item.title]]),
      ].join("\n");
    },
    detailFields(item) {
      return [
        item.projectLeader ? ["Project Leader", item.projectLeader] : null,
        item.target ? ["Target", item.target] : null,
        ["Scope", item.scope],
        ["Justification", item.justification],
        item.coordination ? ["Coordination Points", item.coordination] : null,
        item.notes ? ["Notes", item.notes] : null,
      ].filter(Boolean);
    },
  },
  {
    id: "withdraw_pwi",
    label: "Withdraw an existing PWI",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "Withdraw PWI", titleKey: "title", refKey: "ref" },
    fields: [
      { key: "ref", label: "PWI / document reference", required: true },
      { key: "title", label: "Title", required: true },
      { key: "justification", label: "Justification / reason", required: true, multiline: true },
    ],
    resolutionText(item, meta) {
      return [
        `ISO/TC 204 resolves to delete the following Preliminary Work Item, noting the justification set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”):`,
        "",
        table([["Ref", "Title"], [item.ref, item.title]]),
      ].join("\n");
    },
    detailFields(item) {
      return [["Justification", item.justification]];
    },
  },
  {
    id: "renumber",
    label: "Renumber an existing work item",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "Renumber", titleKey: "oldTitle", refKey: "oldRef" },
    fields: [
      { key: "oldRef", label: "Current reference", required: true },
      { key: "oldTitle", label: "Current title", required: true },
      { key: "newRef", label: "New reference", required: true },
      { key: "newTitle", label: "New title", required: true },
      { key: "justification", label: "Justification", required: true, multiline: true },
    ],
    resolutionText(item, meta) {
      return [
        `ISO/TC 204 resolves to renumber the following Approved Work Item, noting the justification set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”):`,
        "",
        table([["Ref", "Title"], [item.oldRef, item.oldTitle]]),
        "",
        "New Number:",
        table([["Ref", "Title"], [item.newRef, item.newTitle]]),
      ].join("\n");
    },
    detailFields(item) {
      return [["Justification", item.justification]];
    },
  },
  {
    id: "amendment",
    label: "Start an amendment to a published document",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "Amendment", titleKey: "title", refKey: "ref" },
    fields: [
      { key: "ref", label: "Document reference", required: true },
      { key: "title", label: "Title", required: true },
      { key: "notesPreamble", label: "ISO/TC 204 notes (optional)", optional: true, multiline: true },
      {
        key: "elements",
        label: "Elements of the amendment (full text for the report)",
        required: true,
        multiline: true,
      },
      { key: "timeframe", label: "Timeframe", required: true },
      { key: "projectLeader", label: "Project leader name", required: true },
      { key: "projectLeaderCountry", label: "Project leader NSB / country", required: true },
    ],
    resolutionText(item, meta) {
      const lines = [];
      if (item.notesPreamble) {
        lines.push(`ISO/TC 204 notes: ${item.notesPreamble}`, "");
      }
      lines.push(
        `ISO/TC 204 resolves to create an amendment for the following document, noting that the elements of the amendment, timeframe, and project leader are set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”):`,
        "",
        table([["Ref", "Title"], [item.ref, item.title]])
      );
      return lines.join("\n");
    },
    detailFields(item) {
      return [
        ["Elements of the amendment", item.elements],
        ["Timeframe", item.timeframe],
        ["Project leader", `${item.projectLeader} (${item.projectLeaderCountry})`],
      ];
    },
  },
  {
    id: "revision",
    label: "Start a revision / update to a published document",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "Revision", titleKey: "title", refKey: "ref" },
    fields: [
      { key: "ref", label: "Document reference", required: true },
      { key: "title", label: "Title", required: true },
      {
        key: "notesPreamble",
        label: "ISO/TC 204 notes (e.g. systematic review result, WG recommendation)",
        required: true,
        multiline: true,
      },
      { key: "titleChange", label: "Change of title (or 'none')", required: true },
      {
        key: "scopeChange",
        label: "Change of scope (full text for the report, or 'none')",
        required: true,
        multiline: true,
      },
      { key: "otherElements", label: "Other elements (optional)", optional: true, multiline: true },
      { key: "timeframe", label: "Timeframe", required: true },
      { key: "projectLeader", label: "Project leader name", required: true },
      { key: "projectLeaderCountry", label: "Project leader NSB / country", required: true },
    ],
    resolutionText(item, meta) {
      return [
        `ISO/TC 204 notes:`,
        item.notesPreamble,
        "",
        `ISO/TC 204 resolves to revise the following document, noting that the changes to title and/or scope, other elements, timeframe, and project leader are set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”):`,
        "",
        table([["Ref", "Title"], [item.ref, item.title]]),
      ].join("\n");
    },
    detailFields(item) {
      return [
        ["Change of title", item.titleChange],
        ["Change of scope", item.scopeChange],
        item.otherElements ? ["Other elements", item.otherElements] : null,
        ["Timeframe", item.timeframe],
        ["Project leader", `${item.projectLeader} (${item.projectLeaderCountry})`],
      ].filter(Boolean);
    },
  },
  {
    id: "reaffirm",
    label: "Reaffirm / confirm a published document",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "Confirm", titleKey: "title", refKey: "ref" },
    fields: [
      { key: "ref", label: "Document reference", required: true },
      { key: "title", label: "Title", required: true },
      { key: "systematicReview", label: "Systematic review document (e.g. N 1234)", required: true },
    ],
    resolutionText(item) {
      return [
        `ISO/TC 204 notes:`,
        `- the result of the systematic review of ${item.ref} (cf. ${item.systematicReview})`,
        "",
        `ISO/TC 204 resolves to confirm the following document:`,
        "",
        table([["Ref", "Title"], [item.ref, item.title]]),
      ].join("\n");
    },
    detailFields() {
      return [];
    },
  },
  {
    id: "withdraw_doc",
    label: "Withdraw a published document",
    category: "resolution",
    plenary: true,
    headingFormula: { action: "Withdraw", titleKey: "title", refKey: "ref" },
    fields: [
      { key: "ref", label: "Document reference", required: true },
      { key: "title", label: "Title", required: true },
      {
        key: "justification",
        label: "ISO/TC 204 notes / justification (full text for the report)",
        required: true,
        multiline: true,
      },
    ],
    resolutionText(item, meta) {
      return [
        `ISO/TC 204 notes the justification set out in the Convenor's Report of ${meta.group} dated ${meta.plenaryDate || meta.reportDate} (under “${window.TC204Convenors.resolveHeading(item)}”).`,
        "",
        `ISO/TC 204 resolves to ask ISO/CS to launch a withdrawal ballot for the following document:`,
        "",
        table([["Ref", "Title"], [item.ref, item.title]]),
      ].join("\n");
    },
    detailFields(item) {
      return [["Justification", item.justification]];
    },
  },
  {
    id: "direct_body",
    label: "Direct a TC body (AG / WG / secretariat)",
    category: "resolution",
    plenary: true,
    help: "For resolutions that ask AG4, AG5, a WG, or the secretariat to take an action.",
    fields: [
      HEADING,
      {
        key: "resolutionBody",
        label: "Formal resolution text (ISO/TC 204 directs …)",
        required: true,
        multiline: true,
      },
      { key: "justification", label: "Justification", required: true, multiline: true },
    ],
    resolutionText(item) {
      return item.resolutionBody;
    },
    detailFields(item) {
      return [["Justification", item.justification]];
    },
  },
  {
    id: "liaison",
    label: "Establish / appoint a liaison officer",
    category: "resolution",
    plenary: true,
    fields: [
      HEADING,
      { key: "name", label: "Liaison officer name", required: true },
      { key: "nsb", label: "NSB / country", required: true },
      { key: "organization", label: "Liaison organization", required: true },
      { key: "role", label: "Role wording (e.g. 'Category A liaison')", optional: true },
    ],
    resolutionText(item) {
      const role = item.role ? ` ${item.role}` : "";
      return `ISO/TC 204 resolves to appoint ${item.name} (${item.nsb}) as its liaison officer to ${item.organization}${role}.`;
    },
    detailFields() {
      return [];
    },
  },
  {
    id: "rename_wg",
    label: "Change name of WG / group",
    category: "resolution",
    plenary: true,
    fields: [
      HEADING,
      { key: "groupNumber", label: "Group number (e.g. 19)", required: true },
      { key: "oldTitle", label: "Old title", required: true },
      { key: "newTitle", label: "New title", required: true },
    ],
    resolutionText(item) {
      return [
        `ISO/TC 204 resolves to change the title of its WG ${item.groupNumber} as follows:`,
        "",
        table([
          ["Old Title", item.oldTitle],
          ["New Title", item.newTitle],
        ]),
      ].join("\n");
    },
    detailFields() {
      return [];
    },
  },
  {
    id: "reappoint",
    label: "Re-appoint convenor(s)",
    category: "resolution",
    plenary: true,
    fields: [
      HEADING,
      { key: "termEnd", label: "Term running to (date)", required: true },
      {
        key: "appointments",
        label: "Appointments (one per line: Name | NSB | Group)",
        required: true,
        multiline: true,
      },
    ],
    resolutionText(item) {
      const rows = [["Individual", "NSB", "Group"]];
      item.appointments
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .forEach((l) => {
          const parts = l.split("|").map((p) => p.trim());
          rows.push([parts[0] || "", parts[1] || "", parts[2] || ""]);
        });
      return [
        `ISO/TC 204 notes:`,
        `- the requirements of the ISO/IEC Directives concerning the appointment of working group convenors;`,
        `- the endorsement and recommendation of each respective national standardisation body for the relevant convenors listed below;`,
        "",
        `ISO/TC 204 resolves to re-appoint the following convenors for terms running to ${item.termEnd}:`,
        "",
        table(rows),
      ].join("\n");
    },
    detailFields() {
      return [];
    },
  },
  {
    id: "custom_resolution",
    label: "Other / custom resolution",
    category: "resolution",
    plenary: true,
    help: "Use sparingly. Prefer a standard template when one fits.",
    fields: [
      HEADING,
      {
        key: "resolutionBody",
        label: "Formal resolution text",
        required: true,
        multiline: true,
      },
      {
        key: "justification",
        label: "Justification / supporting detail (optional)",
        optional: true,
        multiline: true,
      },
    ],
    resolutionText(item) {
      return item.resolutionBody;
    },
    detailFields(item) {
      return item.justification ? [["Justification", item.justification]] : [];
    },
  },
  {
    id: "major_item",
    label: "Other major item of interest to the TC",
    category: "major",
    plenary: true,
    help: "Needs TC awareness or discussion, but no formal resolution. Appears in DOCX § major items and in the PPTX.",
    fields: [
      HEADING,
      { key: "detail", label: "Detail for the report", required: true, multiline: true },
      {
        key: "slideBullets",
        label: "Slide bullets (one per line; optional)",
        optional: true,
        multiline: true,
      },
    ],
    resolutionText() {
      return "";
    },
    detailFields(item) {
      return [["Detail", item.detail]];
    },
  },
  {
    id: "other_item",
    label: "Other item of interest (report only)",
    category: "other",
    plenary: false,
    help: "Highlight in the DOCX only — not for plenary slides.",
    fields: [
      HEADING,
      { key: "detail", label: "Detail (bullets or paragraphs)", required: true, multiline: true },
    ],
    resolutionText() {
      return "";
    },
    detailFields(item) {
      return [["Detail", item.detail]];
    },
  },
];

function table(rows) {
  return rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
}

window.TC204Convenors.getTemplate = function (id) {
  return window.TC204Convenors.templates.find((t) => t.id === id);
};

/** Back-compat for older drafts that used detailSections */
window.TC204Convenors.templates.forEach((t) => {
  if (!t.detailSections) {
    t.detailSections = function (item) {
      return (t.detailFields(item) || []).map(([heading, body]) => ({ heading, body }));
    };
  }
});
