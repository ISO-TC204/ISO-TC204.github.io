(function () {
  const C = window.TC204Convenors;
  if (!C || !C.templates) return;

  const DATA = {
    groupsUrl: "/convenors/data/groups.json",
    plenariesUrl: "/convenors/data/plenaries.json",
    projectsUrl: "/convenors/data/project-status.json",
  };

  const REPORT_SCHEMA = "tc204-convenor-report";
  const REPORT_SCHEMA_VERSION = 1;

  const catalog = {
    groups: [],
    plenaries: {},
    projects: [],
    loaded: false,
    error: "",
  };

  let fileStatus = null;

  const state = {
    meta: defaultMeta(),
    items: [],
    editingId: null,
  };

  function defaultMeta() {
    return {
      groupId: "",
      group: "",
      groupTitle: "",
      reportDate: "",
      plenaryNumber: defaultPlenaryNumber(),
      plenaryLabel: "",
      plenaryLocation: "",
      plenaryDate: "",
      preparedBy: "",
      meetingsSince: 0,
      upcomingMeetings: [],
      currentProjects: [],
    };
  }

  /** (year - 1993) * 2 + 1 in H1; plus 1 more in H2. */
  function defaultPlenaryNumber(date) {
    const d = date || new Date();
    const base = (d.getFullYear() - 1993) * 2 + 1;
    return d.getMonth() < 6 ? base : base + 1;
  }

  function ordinal(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return String(n || "");
    const v = num % 100;
    if (v >= 11 && v <= 13) return `${num}th`;
    switch (num % 10) {
      case 1:
        return `${num}st`;
      case 2:
        return `${num}nd`;
      case 3:
        return `${num}rd`;
      default:
        return `${num}th`;
    }
  }

  function convenorLabel(group) {
    const names = (group && group.convenors) || [];
    return names.filter(Boolean).join(" / ");
  }

  function applyGroup(groupId) {
    const group = catalog.groups.find((g) => g.id === groupId);
    state.meta.groupId = groupId || "";
    if (!group) {
      state.meta.group = groupId || "";
      state.meta.groupTitle = "";
      state.meta.preparedBy = "";
      return;
    }
    state.meta.group = group.id;
    state.meta.groupTitle = group.title || "";
    state.meta.preparedBy = convenorLabel(group);
  }

  function applyPlenary(number) {
    const n = parseInt(number, 10);
    state.meta.plenaryNumber = Number.isFinite(n) ? n : defaultPlenaryNumber();
    const entry = catalog.plenaries[String(state.meta.plenaryNumber)] || {};
    state.meta.plenaryLabel = `The ${ordinal(state.meta.plenaryNumber)} ISO/TC 204 Plenary`;
    state.meta.plenaryLocation = entry.location || "";
    state.meta.plenaryDate = entry.date || "";
    state.meta.reportDate = state.meta.plenaryDate;
  }

  function emptyProject() {
    return {
      project: "",
      title: "",
      target: "",
      stage: "",
      limitDate: "",
      mtgs: "",
      notes: "",
    };
  }

  function catalogProjectsForGroup(groupId) {
    return (catalog.projects || []).filter((row) => row.wg === groupId);
  }

  function projectFromCatalog(row, previous) {
    const prior = previous || {};
    return {
      project: row.reference || row.project || "",
      title: row.title || "",
      target: row.target || "",
      stage: row.stage || "",
      limitDate: toDateInput(row.limitDate) || "",
      mtgs: prior.mtgs || "",
      notes: prior.notes || "",
    };
  }

  function applyGroupProjects(options) {
    const replace = Boolean(options && options.replace);
    const rows = catalogProjectsForGroup(state.meta.groupId || state.meta.group);
    if (!rows.length) {
      if (replace) state.meta.currentProjects = [];
      return;
    }
    const previousByKey = {};
    (state.meta.currentProjects || []).forEach((row) => {
      [row.project, row.catalogProject].filter(Boolean).forEach((key) => {
        previousByKey[key] = row;
      });
    });
    if (!replace && state.meta.currentProjects && state.meta.currentProjects.length) {
      return;
    }
    state.meta.currentProjects = rows.map((row) => {
      const previous =
        previousByKey[row.reference] ||
        previousByKey[row.project] ||
        {};
      return projectFromCatalog(row, previous);
    });
  }

  function emptyMeeting() {
    return { topic: "", date: "" };
  }

  function toDateInput(value) {
    const match = String(value || "").match(/(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : "";
  }

  function normalizeUpcoming(value) {
    if (Array.isArray(value)) {
      return value.map((row) => ({
        topic: (row && row.topic) || "",
        date: toDateInput(row && row.date),
      }));
    }
    return String(value || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split("|").map((c) => c.trim());
        return {
          topic: parts[0] || "",
          date: toDateInput(parts[1] || ""),
        };
      });
  }

  function normalizeProjects(value) {
    if (Array.isArray(value)) {
      return value.map((row) => ({
        ...emptyProject(),
        ...row,
        limitDate: toDateInput((row && row.limitDate) || ""),
      }));
    }
    return String(value || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split("|").map((c) => c.trim());
        if (parts.length >= 7) {
          return {
            project: parts[0] || "",
            title: parts[1] || "",
            target: parts[2] || "",
            stage: parts[3] || "",
            limitDate: toDateInput(parts[4] || ""),
            mtgs: parts[5] || "",
            notes: parts[6] || "",
          };
        }
        if (parts.length >= 6) {
          return {
            project: parts[0] || "",
            title: parts[1] || "",
            target: parts[2] || "",
            stage: parts[3] || "",
            limitDate: "",
            mtgs: parts[4] || "",
            notes: parts[5] || "",
          };
        }
        return {
          project: parts[0] || "",
          title: "",
          target: parts[1] || "",
          stage: parts[2] || "",
          limitDate: "",
          mtgs: parts[3] || "",
          notes: parts[4] || "",
        };
      });
  }

  function uid() {
    return `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function renumber() {
    state.items.forEach((item, i) => {
      item.itemNo = i + 1;
    });
  }

  function metaReady() {
    return Boolean(state.meta.group && state.meta.plenaryDate);
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => {
        if (k === "className") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "html") node.innerHTML = v;
        else if (k.startsWith("on") && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v !== undefined && v !== null) {
          node.setAttribute(k, v);
        }
      });
    }
    (children || []).forEach((c) => {
      if (c == null) return;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  function fieldControl(field, value) {
    const common = {
      id: `field_${field.key}`,
      name: field.key,
      className: "convenors-input",
      "aria-required": field.required ? "true" : "false",
    };
    if (field.multiline) {
      return el("textarea", { ...common, rows: "4", text: value || "" });
    }
    return el("input", { ...common, type: "text", value: value || "" });
  }

  function validate(template, data) {
    return template.fields
      .filter((f) => f.required && !data[f.key])
      .map((f) => f.label);
  }

  function labeledInput(label, id, value, opts) {
    opts = opts || {};
    const control = opts.multiline
      ? el("textarea", {
          id,
          className: "convenors-input",
          rows: String(opts.rows || 3),
          text: value || "",
        })
      : el("input", {
          id,
          className: "convenors-input",
          type: opts.type || "text",
          value: value || "",
          placeholder: opts.placeholder || "",
          readonly: opts.readonly ? "readonly" : null,
          min: opts.min,
        });
    return el("label", { className: "convenors-label" }, [
      el("span", { text: label + (opts.required ? " *" : "") }),
      control,
    ]);
  }

  function val(id) {
    const n = document.getElementById(id);
    return n ? String(n.value).trim() : "";
  }

  function collectTableRows(rowAttr, keys) {
    const rows = [];
    document.querySelectorAll(`[${rowAttr}]`).forEach((tr) => {
      const row = {};
      keys.forEach((key) => {
        const input = tr.querySelector(`[data-col="${key}"]`);
        row[key] = input ? input.value.trim() : "";
      });
      if (Object.values(row).some(Boolean)) rows.push(row);
    });
    return rows;
  }

  function collectProjectsFromForm() {
    return collectTableRows("data-project-row", [
      "project",
      "title",
      "target",
      "stage",
      "limitDate",
      "mtgs",
      "notes",
    ]);
  }

  function collectUpcomingFromForm() {
    return collectTableRows("data-meeting-row", ["topic", "date"]);
  }

  function saveMetaFromForm() {
    applyGroup(val("meta_group"));
    applyPlenary(val("meta_plenaryNumber"));
    const meetings = parseInt(val("meta_meetingsSince"), 10);
    state.meta.meetingsSince = Number.isFinite(meetings) && meetings >= 0 ? meetings : 0;
    state.meta.upcomingMeetings = collectUpcomingFromForm();
    state.meta.currentProjects = collectProjectsFromForm();
  }

  function renderProjectsTable() {
    const rows = state.meta.currentProjects.length
      ? state.meta.currentProjects
      : [emptyProject()];
    const table = el("table", { className: "convenors-edit-table" }, [
      el("thead", {}, [
        el("tr", {}, [
          el("th", { text: "Project" }),
          el("th", { text: "Title" }),
          el("th", { text: "Target" }),
          el("th", { text: "Stage" }),
          el("th", { text: "Limit date" }),
          el("th", { text: "Mtgs" }),
          el("th", { text: "Notes" }),
          el("th", { text: "" }),
        ]),
      ]),
      el(
        "tbody",
        {},
        rows.map((row, idx) =>
          el("tr", { "data-project-row": String(idx) }, [
            cellInput("project", row.project, "ISO/WD TS 14812"),
            cellInput("title", row.title, "Intelligent transport systems — Vocabulary"),
            cellInput("target", row.target, "TS ed3"),
            cellInput("stage", row.stage, "20.60"),
            cellInput("limitDate", row.limitDate, "", "date"),
            cellInput("mtgs", row.mtgs, "2"),
            cellInput("notes", row.notes, ""),
            el("td", {}, [
              el("button", {
                type: "button",
                className: "md-button",
                text: "Remove",
                onClick: () => {
                  saveMetaFromForm();
                  state.meta.currentProjects.splice(idx, 1);
                  persist();
                  renderMeta(document.getElementById("convenors-meta"));
                },
              }),
            ]),
          ])
        )
      ),
    ]);
    return table;

    function cellInput(col, value, placeholder, type) {
      return el("td", {}, [
        el("input", {
          className: "convenors-input",
          type: type || "text",
          "data-col": col,
          value: value || "",
          placeholder: placeholder || "",
        }),
      ]);
    }
  }

  function renderUpcomingTable() {
    if (!Array.isArray(state.meta.upcomingMeetings)) {
      state.meta.upcomingMeetings = normalizeUpcoming(state.meta.upcomingMeetings);
    }
    const rows = state.meta.upcomingMeetings.length
      ? state.meta.upcomingMeetings
      : [emptyMeeting()];
    return el("table", { className: "convenors-edit-table convenors-edit-table--meetings" }, [
      el("thead", {}, [
        el("tr", {}, [
          el("th", { text: "Topic" }),
          el("th", { text: "Date" }),
          el("th", { text: "" }),
        ]),
      ]),
      el(
        "tbody",
        {},
        rows.map((row, idx) =>
          el("tr", { "data-meeting-row": String(idx) }, [
            el("td", {}, [
              el("input", {
                className: "convenors-input",
                type: "text",
                "data-col": "topic",
                value: row.topic || "",
                placeholder: "ISO 14812 ed. 3",
              }),
            ]),
            el("td", {}, [
              el("input", {
                className: "convenors-input",
                type: "date",
                "data-col": "date",
                value: row.date || "",
              }),
            ]),
            el("td", {}, [
              el("button", {
                type: "button",
                className: "md-button",
                text: "Remove",
                onClick: () => {
                  saveMetaFromForm();
                  state.meta.upcomingMeetings.splice(idx, 1);
                  persist();
                  renderMeta(document.getElementById("convenors-meta"));
                },
              }),
            ]),
          ])
        )
      ),
    ]);
  }

  function renderMeta(root) {
    root.innerHTML = "";
    const groupSelect = el("select", {
      id: "meta_group",
      className: "convenors-input",
    });
    groupSelect.appendChild(el("option", { value: "", text: "Select a group…" }));
    catalog.groups.forEach((g) => {
      const convenor = convenorLabel(g);
      const opt = el("option", {
        value: g.id,
        text: convenor ? `${g.id} — ${g.title} — ${convenor}` : `${g.id} — ${g.title}`,
      });
      if (g.id === state.meta.groupId || g.id === state.meta.group) {
        opt.selected = true;
      }
      groupSelect.appendChild(opt);
    });
    groupSelect.addEventListener("change", () => {
      saveMetaFromForm();
      applyGroup(groupSelect.value);
      applyGroupProjects({ replace: true });
      persist();
      renderAll();
    });

    const plenaryInput = el("input", {
      id: "meta_plenaryNumber",
      className: "convenors-input convenors-input--narrow",
      type: "number",
      min: "1",
      step: "1",
      value: String(state.meta.plenaryNumber || defaultPlenaryNumber()),
    });
    plenaryInput.addEventListener("change", () => {
      saveMetaFromForm();
      applyPlenary(plenaryInput.value);
      persist();
      renderAll();
    });

    const meetingsInput = el("input", {
      id: "meta_meetingsSince",
      className: "convenors-input convenors-input--narrow",
      type: "number",
      min: "0",
      step: "1",
      value: String(
        Number.isFinite(Number(state.meta.meetingsSince))
          ? Number(state.meta.meetingsSince)
          : 0
      ),
    });

    const derivedNote = state.meta.plenaryLocation || state.meta.plenaryDate
      ? el("p", {
          className: "convenors-ok",
          text: `Plenary details loaded from the site plenary list.`,
        })
      : el("p", {
          className: "convenors-warn",
          text: "No date or location is recorded for this plenary number. Update docs/convenors/data/plenaries.json.",
        });

    root.appendChild(
      el("div", { className: "convenors-card" }, [
        el("h3", { text: "1. Report identity (matches convenor report template)" }),
        el("p", {
          className: "convenors-help",
          text: "Select the group from the TC 204 structure list. Plenary location and date come from the maintained plenary file. Resolutions cite the group and plenary date instead of repeating full scopes.",
        }),
        catalog.error
          ? el("p", { className: "convenors-warn", text: catalog.error })
          : null,
        el("div", { className: "convenors-grid" }, [
          el("label", { className: "convenors-label" }, [
            el("span", { text: "Group *" }),
            groupSelect,
          ]),
          el("label", { className: "convenors-label" }, [
            el("span", { text: "Plenary number" }),
            plenaryInput,
          ]),
          labeledInput("Plenary location", "meta_plenaryLocation", state.meta.plenaryLocation, {
            readonly: true,
          }),
          labeledInput("Plenary date", "meta_plenaryDate", state.meta.plenaryDate, {
            readonly: true,
          }),
        ]),
        derivedNote,
        el("h4", { text: "Standing report sections" }),
        el("label", { className: "convenors-label convenors-label--inline" }, [
          el("span", { text: "Meetings since last report" }),
          meetingsInput,
        ]),
        el("h4", { text: "Upcoming meetings" }),
        el("p", {
          className: "convenors-help",
          text: "List each upcoming meeting topic and date.",
        }),
        el("div", { className: "convenors-edit-table-wrap" }, [renderUpcomingTable()]),
        el("div", { className: "convenors-export-actions" }, [
          el("button", {
            type: "button",
            className: "md-button",
            text: "Add upcoming meeting",
            onClick: () => {
              saveMetaFromForm();
              state.meta.upcomingMeetings.push(emptyMeeting());
              persist();
              renderMeta(root);
            },
          }),
        ]),
        el("h4", { text: "Current projects" }),
        el("p", {
          className: "convenors-help",
          text: "Projects for the selected group are filled from the maintained project list. Title, target, and stage come from ISO. Limit dates come from the maintained file. Enter meetings since the last report and notes.",
        }),
        el("div", { className: "convenors-edit-table-wrap" }, [renderProjectsTable()]),
        el("div", { className: "convenors-export-actions" }, [
          el("button", {
            type: "button",
            className: "md-button",
            text: "Add project row",
            onClick: () => {
              saveMetaFromForm();
              state.meta.currentProjects.push(emptyProject());
              persist();
              renderMeta(root);
            },
          }),
          el("button", {
            type: "button",
            className: "md-button md-button--primary",
            text: "Save report identity",
            onClick: () => {
              saveMetaFromForm();
              persist();
              renderAll();
            },
          }),
          el("button", {
            type: "button",
            className: "md-button",
            text: "Save report file",
            onClick: saveReportFile,
          }),
          el("button", {
            type: "button",
            className: "md-button",
            text: "Load report file",
            onClick: pickReportFile,
          }),
        ]),
        el("p", {
          className: "convenors-help",
          text: "Save a JSON report file to continue editing later. The same file can be used by a site maintainer script.",
        }),
        fileStatus
          ? el("p", {
              className: fileStatus.kind === "warn" ? "convenors-warn" : "convenors-ok",
              text: fileStatus.text,
            })
          : null,
        metaReady()
          ? el("p", {
              className: "convenors-ok",
              text: `Report identity set: ${state.meta.group}, plenary date ${state.meta.plenaryDate}.`,
            })
          : el("p", {
              className: "convenors-warn",
              text: "Group and a recorded plenary date are required before adding items or exporting.",
            }),
      ])
    );
  }

  function renderAdd(root) {
    root.innerHTML = "";
    if (!metaReady()) {
      root.appendChild(
        el("div", { className: "convenors-card" }, [
          el("h3", { text: "2. Add content" }),
          el("p", {
            className: "convenors-warn",
            text: "Save the report identity first.",
          }),
        ])
      );
      return;
    }

    const select = el("select", { id: "item_type", className: "convenors-input" });
    const groups = [
      ["resolution", "Proposed resolutions"],
      ["major", "Other major items of interest to the TC"],
      ["other", "Other items of interest (report only)"],
    ];
    groups.forEach(([cat, label]) => {
      const og = el("optgroup", { label });
      C.templates
        .filter((t) => t.category === cat)
        .forEach((t) => og.appendChild(el("option", { value: t.id, text: t.label })));
      select.appendChild(og);
    });

    const fieldsHost = el("div", { id: "item_fields", className: "convenors-fields" });
    const preview = el("pre", { id: "item_preview", className: "convenors-preview" });
    const err = el("p", { id: "item_error", className: "convenors-error", hidden: "true" });

    function currentTemplate() {
      return C.getTemplate(select.value);
    }

    function paintFields() {
      const template = currentTemplate();
      fieldsHost.innerHTML = "";
      if (template.help) {
        fieldsHost.appendChild(el("p", { className: "convenors-help", text: template.help }));
      }
      template.fields.forEach((field) => {
        fieldsHost.appendChild(
          el("label", { className: "convenors-label" }, [
            el("span", {
              text:
                field.label +
                (field.required ? " *" : field.optional ? " (optional)" : ""),
            }),
            fieldControl(field, ""),
          ])
        );
      });
      if (template.headingFormula) {
        fieldsHost.appendChild(
          el("p", {
            id: "item_heading_preview",
            className: "convenors-help",
            text: `Report heading: ${template.headingFormula.action}`,
          })
        );
      }
      updatePreview();
    }

    function gatherDraft() {
      const template = currentTemplate();
      const data = { type: template.id };
      template.fields.forEach((f) => {
        const node = document.getElementById(`field_${f.key}`);
        data[f.key] = node ? node.value.trim() : "";
      });
      data.heading = C.resolveHeading(data);
      return data;
    }

    function updatePreview() {
      const template = currentTemplate();
      const draft = { ...gatherDraft(), itemNo: state.items.length + 1 };
      const headingNote = document.getElementById("item_heading_preview");
      if (headingNote) {
        headingNote.hidden = !template.headingFormula;
        headingNote.textContent = template.headingFormula
          ? `Report heading: ${draft.heading || template.headingFormula.action}`
          : "";
      }
      if (template.category === "resolution") {
        preview.textContent = template.resolutionText(draft, state.meta) || "(empty)";
      } else {
        preview.textContent = `${draft.heading || ""}\n${draft.detail || ""}`;
      }
    }

    fieldsHost.addEventListener("input", updatePreview);
    select.addEventListener("change", paintFields);

    root.appendChild(
      el("div", { className: "convenors-card" }, [
        el("h3", { text: "2. Add content (interview)" }),
        el("p", {
          className: "convenors-help",
          text: "Choose a template matching the convenor report sections. Resolution text stays short and points to this dated report for full detail.",
        }),
        el("label", { className: "convenors-label" }, [
          el("span", { text: "Item type" }),
          select,
        ]),
        fieldsHost,
        el("h4", { text: "Preview" }),
        preview,
        err,
        el("button", {
          type: "button",
          className: "md-button md-button--primary",
          text: state.editingId ? "Update item" : "Add item to report",
          onClick: () => {
            const template = currentTemplate();
            const data = gatherDraft();
            const missing = validate(template, data);
            if (missing.length) {
              err.hidden = false;
              err.textContent = `Please complete: ${missing.join(", ")}`;
              return;
            }
            err.hidden = true;
            if (state.editingId) {
              const idx = state.items.findIndex((i) => i.id === state.editingId);
              if (idx >= 0) {
                state.items[idx] = { ...state.items[idx], type: template.id, ...data };
              }
              state.editingId = null;
            } else {
              state.items.push({ id: uid(), type: template.id, ...data });
            }
            renumber();
            persist();
            paintFields();
            renderList(document.getElementById("convenors-list"));
            renderExport(document.getElementById("convenors-export"));
          },
        }),
      ])
    );

    paintFields();
  }

  function renderList(root) {
    if (!root) return;
    root.innerHTML = "";
    root.appendChild(
      el("div", { className: "convenors-card" }, [
        el("h3", { text: "3. Report items" }),
        state.items.length === 0
          ? el("p", { className: "convenors-help", text: "No items yet." })
          : el(
              "ol",
              { className: "convenors-item-list" },
              state.items.map((item) => {
                const template = C.getTemplate(item.type);
                return el("li", { className: "convenors-item" }, [
                  el("div", { className: "convenors-item-head" }, [
                    el("strong", {
                      text: `${C.resolveHeading(item) || "Untitled"} — ${template.label}`,
                    }),
                    el("span", {
                      text: `Section: ${
                        template.category === "resolution"
                          ? "Proposed resolutions"
                          : template.category === "major"
                            ? "Other major items"
                            : "Other items"
                      }${template.plenary ? " · PPTX" : ""}`,
                    }),
                  ]),
                  el("div", { className: "convenors-item-actions" }, [
                    el("button", {
                      type: "button",
                      className: "md-button",
                      text: "Edit",
                      onClick: () => startEdit(item),
                    }),
                    el("button", {
                      type: "button",
                      className: "md-button",
                      text: "Up",
                      onClick: () => move(item.id, -1),
                    }),
                    el("button", {
                      type: "button",
                      className: "md-button",
                      text: "Down",
                      onClick: () => move(item.id, 1),
                    }),
                    el("button", {
                      type: "button",
                      className: "md-button",
                      text: "Remove",
                      onClick: () => remove(item.id),
                    }),
                  ]),
                  template.category === "resolution"
                    ? el("pre", {
                        className: "convenors-preview convenors-preview--small",
                        text: template.resolutionText(item, state.meta),
                      })
                    : null,
                ]);
              })
            ),
      ])
    );
  }

  function startEdit(item) {
    state.editingId = item.id;
    renderAdd(document.getElementById("convenors-add"));
    const select = document.getElementById("item_type");
    if (select) {
      select.value = item.type;
      select.dispatchEvent(new Event("change"));
      const template = C.getTemplate(item.type);
      template.fields.forEach((f) => {
        const node = document.getElementById(`field_${f.key}`);
        if (node) node.value = item[f.key] || "";
      });
      document
        .getElementById("item_fields")
        ?.dispatchEvent(new Event("input", { bubbles: true }));
    }
    document.getElementById("convenors-add")?.scrollIntoView({ behavior: "smooth" });
  }

  function move(id, delta) {
    const idx = state.items.findIndex((i) => i.id === id);
    const next = idx + delta;
    if (idx < 0 || next < 0 || next >= state.items.length) return;
    const tmp = state.items[idx];
    state.items[idx] = state.items[next];
    state.items[next] = tmp;
    renumber();
    persist();
    renderList(document.getElementById("convenors-list"));
    renderExport(document.getElementById("convenors-export"));
  }

  function remove(id) {
    state.items = state.items.filter((i) => i.id !== id);
    if (state.editingId === id) state.editingId = null;
    renumber();
    persist();
    renderAll();
  }

  function renderExport(root) {
    if (!root) return;
    root.innerHTML = "";
    const canExport = metaReady();
    root.appendChild(
      el("div", { className: "convenors-card" }, [
        el("h3", { text: "4. Export" }),
        el("p", {
          className: "convenors-help",
          text: "Save a JSON report file to resume editing later. DOCX follows the convenor report template (resolutions → major items → other items → meetings → projects). PPTX follows the plenary pack pattern (title → major issues overview → resolution request slides → major-item slides).",
        }),
        el("div", { className: "convenors-export-actions" }, [
          el("button", {
            type: "button",
            className: "md-button md-button--primary",
            text: "Save report file",
            onClick: saveReportFile,
          }),
          el("button", {
            type: "button",
            className: "md-button",
            text: "Load report file",
            onClick: pickReportFile,
          }),
          (() => {
            const b = el("button", {
              type: "button",
              className: "md-button md-button--primary",
              text: "Download DOCX report",
              onClick: () => {
                saveMetaFromForm();
                persist();
                if (C.exportDocx) C.exportDocx(state);
              },
            });
            if (!canExport) b.disabled = true;
            return b;
          })(),
          (() => {
            const b = el("button", {
              type: "button",
              className: "md-button md-button--primary",
              text: "Download PPTX plenary pack",
              onClick: () => {
                saveMetaFromForm();
                persist();
                if (C.exportPptx) C.exportPptx(state);
              },
            });
            if (!canExport) b.disabled = true;
            return b;
          })(),
          el("button", {
            type: "button",
            className: "md-button",
            text: "Clear draft from this browser",
            onClick: () => {
              if (confirm("Clear the in-browser draft? This cannot be undone.")) {
                state.meta = defaultMeta();
                applyPlenary(state.meta.plenaryNumber);
                state.items = [];
                state.editingId = null;
                fileStatus = null;
                try {
                  sessionStorage.removeItem("tc204_convenors_draft");
                } catch (_) {}
                renderAll();
              }
            },
          }),
        ]),
        el("input", {
          id: "report_file_input",
          className: "convenors-file-input",
          type: "file",
          accept: ".json,application/json",
        }),
        fileStatus
          ? el("p", {
              className: fileStatus.kind === "warn" ? "convenors-warn" : "convenors-ok",
              text: fileStatus.text,
            })
          : null,
        el("p", {
          className: "convenors-help",
          text: "The JSON report file stores the interview answers so editing can resume later. Nothing is uploaded; keep the file locally. DOCX and PPTX remain the meeting documents.",
        }),
        el("p", {
          className: "convenors-ok",
          text: "Draft stays in this browser session unless you save a report file; nothing is uploaded.",
        }),
      ])
    );
    const input = document.getElementById("report_file_input");
    if (input) {
      input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        input.value = "";
        if (file) loadReportFile(file);
      });
    }
  }

  function reportFileName() {
    const g = String(state.meta.group || state.meta.groupId || "group").replace(/\s+/g, "");
    const d =
      String(state.meta.plenaryDate || state.meta.reportDate || "draft").replace(/[^\d-]/g, "") ||
      "draft";
    return `${g}_Convenor_Report_${d}.json`;
  }

  function draftHasContent() {
    const meetings = state.meta.upcomingMeetings || [];
    const projects = state.meta.currentProjects || [];
    return Boolean(
      state.meta.groupId ||
        state.meta.group ||
        state.items.length ||
        Number(state.meta.meetingsSince) > 0 ||
        meetings.some((row) => row && (row.topic || row.date)) ||
        projects.some((row) => row && (row.project || row.mtgs || row.notes))
    );
  }

  function snapshotReport() {
    if (document.getElementById("meta_group")) saveMetaFromForm();
    return {
      schema: REPORT_SCHEMA,
      schemaVersion: REPORT_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      meta: JSON.parse(JSON.stringify(state.meta)),
      items: JSON.parse(JSON.stringify(state.items)),
    };
  }

  function downloadText(text, filename, type) {
    const blob = new Blob([text], { type: type || "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function catalogRowForProject(projectKey) {
    const groupId = state.meta.groupId || state.meta.group;
    return (catalog.projects || []).find((row) => {
      if (groupId && row.wg !== groupId) return false;
      return row.reference === projectKey || row.project === projectKey;
    });
  }

  function refreshLoadedProjects() {
    const groupId = state.meta.groupId || state.meta.group;
    if (!groupId) return;
    if (!state.meta.currentProjects || !state.meta.currentProjects.length) {
      applyGroupProjects({ replace: true });
      return;
    }
    state.meta.currentProjects = state.meta.currentProjects.map((row) => {
      const cat = catalogRowForProject(row.project) || catalogRowForProject(row.catalogProject);
      if (!cat) return row;
      return {
        ...row,
        project: cat.reference || cat.project || row.project,
        title: cat.title || row.title,
        target: cat.target || row.target,
        stage: cat.stage || row.stage,
        limitDate: toDateInput(cat.limitDate) || row.limitDate || "",
      };
    });
  }

  function applyReportData(data, options) {
    const opts = options || {};
    if (data.meta) {
      state.meta = { ...defaultMeta(), ...data.meta };
      state.meta.currentProjects = normalizeProjects(state.meta.currentProjects);
      state.meta.upcomingMeetings = normalizeUpcoming(state.meta.upcomingMeetings);
      const meetings = parseInt(state.meta.meetingsSince, 10);
      state.meta.meetingsSince =
        Number.isFinite(meetings) && meetings >= 0 ? meetings : 0;
      if (!state.meta.plenaryNumber) {
        state.meta.plenaryNumber = defaultPlenaryNumber();
      }
      if (state.meta.groupId || state.meta.group) {
        applyGroup(state.meta.groupId || state.meta.group);
      }
      applyPlenary(state.meta.plenaryNumber);
    } else if (opts.replaceMissingMeta) {
      state.meta = defaultMeta();
      applyPlenary(state.meta.plenaryNumber);
    }
    if (Array.isArray(data.items)) {
      state.items = data.items.map((item) => {
        const next = { ...item };
        if (next.type === "priority_notice") next.type = "major_item";
        if (next.type === "status_only") next.type = "other_item";
        if (!next.id) next.id = uid();
        if (!next.heading) next.heading = next.summary || next.title || "Item";
        next.heading = C.resolveHeading(next) || next.heading;
        return next;
      });
    } else if (opts.replaceMissingItems) {
      state.items = [];
    }
    if (opts.refreshCatalog) refreshLoadedProjects();
    state.editingId = null;
    renumber();
  }

  function parseReportFile(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error("The report file is not valid JSON.");
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("The file is not a convenor report JSON object.");
    }
    if (data.schema && data.schema !== REPORT_SCHEMA) {
      throw new Error("The file is not a TC 204 convenor report.");
    }
    if (!data.meta && !Array.isArray(data.items)) {
      throw new Error("The file does not contain report identity or items.");
    }
    if (data.schemaVersion && Number(data.schemaVersion) > REPORT_SCHEMA_VERSION) {
      throw new Error(
        `This file uses schema version ${data.schemaVersion}, which is newer than this builder (${REPORT_SCHEMA_VERSION}).`
      );
    }
    return data;
  }

  function pickReportFile() {
    const input = document.getElementById("report_file_input");
    if (input) input.click();
  }

  function saveReportFile() {
    try {
      const payload = snapshotReport();
      persist();
      const filename = reportFileName();
      downloadText(JSON.stringify(payload, null, 2) + "\n", filename, "application/json");
      fileStatus = {
        kind: "ok",
        text: `Saved ${filename}. Keep this file to resume editing later.`,
      };
    } catch (err) {
      fileStatus = {
        kind: "warn",
        text: "The report file could not be saved.",
      };
    }
    renderAll();
  }

  async function loadReportFile(file) {
    try {
      const data = parseReportFile(await file.text());
      if (draftHasContent()) {
        const ok = confirm(
          "Replace the current in-browser draft with the contents of this report file?"
        );
        if (!ok) return;
      }
      applyReportData(data, {
        refreshCatalog: true,
        replaceMissingItems: true,
        replaceMissingMeta: true,
      });
      persist();
      fileStatus = {
        kind: "ok",
        text: `Loaded ${file.name}. You can continue editing, then save the report file again.`,
      };
      renderAll();
    } catch (err) {
      fileStatus = {
        kind: "warn",
        text: err && err.message ? err.message : "The report file could not be loaded.",
      };
      renderExport(document.getElementById("convenors-export"));
    }
  }

  function persist() {
    try {
      sessionStorage.setItem(
        "tc204_convenors_draft",
        JSON.stringify({ meta: state.meta, items: state.items })
      );
    } catch (_) {}
  }

  function restore() {
    try {
      const raw = sessionStorage.getItem("tc204_convenors_draft");
      if (!raw) return;
      applyReportData(JSON.parse(raw));
    } catch (_) {}
  }

  function renderAll() {
    renderMeta(document.getElementById("convenors-meta"));
    renderAdd(document.getElementById("convenors-add"));
    renderList(document.getElementById("convenors-list"));
    renderExport(document.getElementById("convenors-export"));
  }

  async function loadCatalog() {
    try {
      const [groupsRes, plenariesRes, projectsRes] = await Promise.all([
        fetch(DATA.groupsUrl),
        fetch(DATA.plenariesUrl),
        fetch(DATA.projectsUrl),
      ]);
      if (!groupsRes.ok || !plenariesRes.ok || !projectsRes.ok) {
        throw new Error("Could not load convenor reference data.");
      }
      const groupsJson = await groupsRes.json();
      const plenariesJson = await plenariesRes.json();
      const projectsJson = await projectsRes.json();
      catalog.groups = groupsJson.groups || [];
      catalog.plenaries = plenariesJson.plenaries || {};
      catalog.projects = projectsJson.projects || [];
      catalog.loaded = true;
    } catch (err) {
      catalog.error =
        "Reference data for groups, plenaries, or projects could not be loaded. Check that the site data files are published.";
    }
  }

  async function init() {
    if (!document.getElementById("convenors-builder")) return;
    await loadCatalog();
    restore();
    if (!state.meta.plenaryNumber) applyPlenary(defaultPlenaryNumber());
    else applyPlenary(state.meta.plenaryNumber);
    if (state.meta.groupId || state.meta.group) {
      applyGroup(state.meta.groupId || state.meta.group);
    }
    applyGroupProjects({ replace: false });
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  C.getState = () => state;
})();
