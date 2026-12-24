---
title: Convenors
---

# Convenors (internal)

<div id="convenors-gate" class="convenors-gate" markdown="1" hidden>

## Password required

This area is intended for ISO/TC 204 convenors and related officers. It uses a shared password as a simple signal that the material is for internal use. It is **not** strong access control, and it does not collect or store personal data.

Ask the TC 204 secretariat (or your coordinating AG) for the current shared password.

<form id="convenors-gate-form">
  <label for="convenors-password">Shared password</label>
  <input id="convenors-password" name="password" type="password" autocomplete="current-password" required>
  <button type="submit" class="md-button md-button--primary">Unlock</button>
</form>

<p id="convenors-gate-error" class="convenors-error" hidden>Incorrect password.</p>

<p class="convenors-gate-note">Unlock lasts for this browser session only.</p>

</div>

<div id="convenors-content" markdown="1" hidden>

<div class="convenors-callout" markdown="1">

This section helps convenors prepare **dated convenor's reports (DOCX)** and **plenary presentation packs (PPTX)** using standard resolution templates aligned with the current [ISO/IEC Directives, Part 1](https://www.iso.org/sites/directives/current/consolidated/) (including PWI requirements in clause 2.2.2).

</div>

## What you can do here

- Build a convenor's report through a short interview that fills standard resolution templates.
- Keep **formal resolution text short**, with full scope, justification, and other decision detail recorded in the dated report (so plenary resolutions can reference the report instead of repeating long text).
- Export a **DOCX** (complete report) and a **PPTX** (only proposed resolutions and priority awareness items).
- Save a **JSON report file** and load it later so editing can resume without starting from scratch.

## Tools

- [Convenor's report builder](report-builder.md) — interview → JSON report file, DOCX + PPTX

## Related guidance

- [Guide for Convenors (wiki)](https://github.com/ISO-TC204/ISO-TC204.github.io/wiki/Guide-for-Convenors) — historical resolution wording; this site tool updates those examples where Directives have changed (e.g. PWI scope and justification).
- Export layout follows the usual TC 204 convenor report DOCX/PPTX section and slide pattern.
- Group and convenor names come from [`convenors/data/groups.json`](data/groups.json), aligned with the [ISO/TC 204 structure](https://www.iso.org/committee/54706.html).
- Plenary dates and locations come from [`convenors/data/plenaries.json`](data/plenaries.json). Update that file when a plenary venue is confirmed.
- Working group, project number, and limit date come from [`convenors/data/projects.json`](data/projects.json). Title, target, and stage are refreshed from [ISO Open Data](https://www.iso.org/open-data.html) into [`convenors/data/project-status.json`](data/project-status.json) on the Saturday before the next plenary.

</div>

<link rel="stylesheet" href="/assets/stylesheets/convenors.css">
<script src="/javascripts/convenors/config.js"></script>
<script src="/javascripts/convenors/gate.js"></script>
