---
title: Convenor's report builder
---

# Convenor's report builder

<div id="convenors-gate" class="convenors-gate" markdown="1" hidden>

## Password required

<form id="convenors-gate-form">
  <label for="convenors-password">Shared password</label>
  <input id="convenors-password" name="password" type="password" autocomplete="current-password" required>
  <button type="submit" class="md-button md-button--primary">Unlock</button>
</form>

<p id="convenors-gate-error" class="convenors-error" hidden>Incorrect password.</p>

</div>

<div id="convenors-content" markdown="1" hidden>

<div id="convenors-builder" markdown="1">

<div class="convenors-callout" markdown="1">

**How this works:** the interview follows the TC 204 convenor report template structure:

1. **Report identity** — group (from the TC 204 structure list), plenary number (venue and date are filled from the site plenary list and the plenary date is used as the report date), meeting count, upcoming meetings, current projects (filled from the group’s maintained project list, with stage from ISO)
2. **Proposed resolutions** — standard templates; formal text stays short and cites this report, dated with the plenary date, for full scope / justification. Document resolutions get a formulaic heading such as “New PWI for Vocabulary” or “New PWI for ISO 14812” when the shortened title is too long for one line.
3. **Other major items of interest to the TC** — awareness / discussion (DOCX + PPTX)  
4. **Other items of interest** — report only (DOCX)

Exports match that pattern: **DOCX** = full report; **PPTX** = title slide → major-issues overview → resolution-request slides → major-item slides.

Use **Save report file** to download a JSON text file of the interview answers, and **Load report file** to reopen that file later and continue editing. The JSON file is also the source a site maintainer script can read. Nothing is uploaded; keep the file locally.

</div>

<div id="convenors-meta"></div>
<div id="convenors-add"></div>
<div id="convenors-list"></div>
<div id="convenors-export"></div>

</div>

</div>

<link rel="stylesheet" href="/assets/stylesheets/convenors.css">
<script src="https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js"></script>
<script src="https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js"></script>
<script src="/javascripts/convenors/config.js"></script>
<script src="/javascripts/convenors/gate.js"></script>
<script src="/javascripts/convenors/templates.js"></script>
<script src="/javascripts/convenors/export.js"></script>
<script src="/javascripts/convenors/builder.js"></script>
