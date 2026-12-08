# Workbench

Workbench opens Chinese-to-English document, spreadsheet and presentation translation workspaces. Enter a source UUID, choose a Word, PDF, Excel or PowerPoint file, or browse the sample libraries. Uploads open a local sample of the matching format. Parsing, translation and SI Vision use local fixtures.

Workbench Slides is the presentation editor. Its three sample decks contain 14 paired slides. Source elements retain stable shape IDs so a linguist can trace each English block back to its Chinese source. The app automatically saves edits, layout choices, coverage decisions, diagrams, and notes in this browser. Reopen the same deck to resume. If browser storage is unavailable, the workspace shows pending changes and offers a retry. You can still export your work.

## Offline build

Verified on Linux x64 with Node.js 24.22.3 and npm 11.19.1. Use Node.js 20.19+ (Node 22 LTS recommended) with npm 10 or 11. From the repository root, run:

```sh
npm ci --offline --cache ./vendor/npm-cache && npm run build
```

The production site is in `dist/`. Run `npm run preview` and open the local URL printed by Vite. For development, use `npm run dev`. Both commands serve assets locally. A browser must access the app through an HTTP server to load its ES modules. Clipboard access works on localhost or HTTPS, with a selection-based copy fallback.

Run `node --test` to check review persistence, source mappings, revision boundaries and Office export handling.

### Vendored dependencies

- `package-lock.json` pins the application and build dependency graph. `vendor/npm-cache/_cacache/` contains its content-addressed npm tarballs and lookup index. Commit both parts of the cache.
- The supported offline build targets are Linux x64, macOS arm64, and Windows x64. The cache includes the matching esbuild and Rollup optional native packages, including Linux GNU/musl and the macOS file watcher. Other target architectures need their matching tarballs before disconnecting.
- `.npmrc` directs installs to the project cache in offline mode, disables registry audit, funding, and update checks, and suppresses dependency installation scripts. esbuild resolves the executable from the locked optional native package.
- Mermaid 10.9.4 is committed as its complete upstream browser bundle in `vendor/mermaid/`. Its MIT license is alongside the script. The bundle is loaded locally when a diagram is rendered. Its SHA-256 is `1360dfc1fbdbf83466b8c49c778c17a23bbb15718c176356a7f4d2c95c54da07`.
- Word export loads docx 9.5.1 in the browser on demand. It writes native headings, lists, tables, footnotes and anchored review comments. The [MIT license](public/licenses/docx.txt) is included.
- Excel export loads ExcelJS 4.4.0 in the browser on demand. Each download is a freshly generated static workbook with the selected sheets, current edits, styling and visuals. Its [MIT license](public/licenses/exceljs.txt) is included.
- PowerPoint export dynamically imports the browser-compatible ES distribution of PptxGenJS 4.0.1. All charts, diagram assets, icons, and slide previews are local.
- The interface bundles Noto Sans Latin (`@fontsource-variable/noto-sans` 5.3.1) and a Noto Sans CJK SC 2.004 subset covering the prototype’s Chinese text. Other characters use installed fonts. The fonts are in `src/fonts/`. Document figures also embed the glyphs they need so their Chinese labels travel with Word exports. See the [SIL Open Font License](public/licenses/noto-sans.txt).

## Publish on GitHub Pages

This repository serves the root of the `gh-pages` branch. Build from `main`, publish the contents of `dist/` and keep `.nojekyll` in the publishing branch. For repositories configured to use GitHub Actions as the Pages source, the **Deploy Workbench to GitHub Pages** workflow builds the same artifact on manual dispatch.

Vite emits relative URLs. The landing page is at `/`, the document library at `/#/docs`, the workbook library at `/#/sheets`, and the deck library at `/#/slides`. Appending a sample UUID to a library route opens its source for review. These links also work under a GitHub Pages project subpath.

## Review a translation

In Docs, Sheets or Slides, select an English segment and choose **Add comment**. Enter your reviewer name and feedback. Turn on **Track my edits** to suggest wording. **Translation review** shows the full mapped Chinese source and current English translation for each comment and suggestion. Use the location link to jump back to it. Accepting or rejecting an edit updates the translation and removes the pending suggestion.

Each Office download includes the current translation and pending feedback:

- **Excel** attaches feedback as cell notes. Where a cell already has a source note, it keeps that text alongside the reviewer feedback. In Excel, use **Review → Notes** to read it.
- **PowerPoint** places native comments on the associated slides, near the reviewed content. Open **Review → Show Comments** to read them. Speaker notes remain in the notes pane.
- **Word** uses native comment ranges and tracked insertions and deletions with reviewer names. Footnote comments attach to the corresponding superscript. Source comments and revisions have separate controls.

Excel and PowerPoint suggestions include the previous and proposed English wording in the annotations. Use Workbench to accept or reject them. Clean Markdown uses the current translation.

## Try Workbench Docs

| Document | Source ID | What to try |
| --- | --- | --- |
| 2026 Data Security Governance Whitepaper · Word · 4 pages | `84dc2026-0001-4000-8000-000000000001` | Compare accepted text with flagged revisions. Split or merge a sentence, follow its Chinese source, and edit a footnote or review comment. |
| Official Policy Notice on Compute Infrastructure · PDF · 4 pages | `84dc2026-0002-4000-8000-000000000002` | Run SI Vision on pages 2–4 to recover the reading order, sidebar, chart summary and seal transcription. Compare the result with the original and restore the omitted sidebar note. |
| Master Cloud Services Agreement & Tech Spec · Word · 6 pages | `84dc2026-0003-4000-8000-000000000003` | Exclude the two-page appendix, check the Article 3.2 number and SLA percentage, and apply a revised legal phrase to matching segments. |

Open a document, select sections or pages and choose **Translate Document**. The source stays read-only. Edit English sentences in the page, then inspect or copy the Markdown or download a Word document. **Include source comments** controls whether imported Word comments appear in the Markdown and Word exports. The PDF sample demonstrates pre-authored extraction and layout recovery. All sample files and edits stay in the browser.

## Try Workbench Sheets

| Workbook | Source ID | What to try |
| --- | --- | --- |
| East China Quarterly Budget & Expense Tracker | `67ad2026-0001-4000-8000-000000000001` | Turn on USD conversion, review the cost-center mismatch, edit a repeated approval status, and include hidden claims or the code lookup tab. |
| Supplier Onboarding & Compliance Evaluation Form | `67ad2026-0002-4000-8000-000000000002` | Compare the form before and after SI Vision. Restore the omitted ISO 9001 footnote and inspect how the merged form becomes Markdown sections. |
| South China Logistics Fulfillment Analytics | `67ad2026-0003-4000-8000-000000000003` | Edit the delay-and-cost chart summary and compare it with the Chinese chart. Switch to the warehouse table to edit chart labels. |

Workbench Sheets saves the workbook options, edits and review decisions in this browser. Reopen the same workbook to resume.

Choose sheets during triage, then select **Translate workbook**. Both panes track the same cell as you scroll. Edit English cells, chart labels or comments, and resolve amber review items in context. The optional currency conversion uses a fixed December 8, 2026 rate of USD 0.1500 per CNY. It accounts for both yuan and ten-thousand-yuan units and keeps the Chinese source intact. **Inspect Markdown**, **Copy Clean Markdown** and **Download .xlsx** use the current edit state.

## Try Workbench Slides

| Sample                                         | What to try                                                                                                                                                                                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Regional Market Strategy Review** · 5 slides | On slide 2, hover a bullet and its Chinese source, then dismiss the internal footer as decorative. Edit the comparison table on slide 3. Slide 4 retains the original revenue chart and an editable caption. Slides 1, 2, and 4 have speaker notes. |
| **Supply Chain Risk Architecture** · 5 slides  | Preview slides 2 and 4 during triage. Compare their standard reading order with the grouped SI Vision result, or run SI Vision again inside the workspace. Insert the omitted Q4 footnote on slide 3. The deck has zero speaker notes.                          |
| **SI Agent Workflow & Metrics** · 4 slides     | Click the reconstructed flowchart on slide 2 or the metrics chart on slide 3 to edit Mermaid and preview the SVG. Slide 4 translates the infographic into an editable structured summary. Peek at the original graphics. Slides 1 and 3 have notes. |

Open a deck from Recent files or enter its source UUID. Dropping a `.pptx` opens the regional strategy sample and shows a notice explaining the simulated parser. The staged translation uses preloaded Chinese and English data. Layouts produced with SI Vision for the two complex slides have distinct reading order and callout groups.

Use the thumbnail rail, pane arrows, or keyboard arrows to navigate both slides together. Click English text to edit it. Entered text updates the deck immediately. Use **Inspect Markdown**, **Copy Clean Markdown**, or **Download .pptx** at any point. Unresolved omissions remain visible as amber notices. Inserting an omission maps the new block to the missing source ID. Dismissing it records the decision in the current deck.

## Architecture

| Entry point                                 | Responsibility                                                                                                                                                                                                                                                               |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/model.ts`, `src/data.ts`               | Typed immutable sample definitions, source bounding boxes, per-cell and per-item provenance, SI Vision variants, and mutable working-slide types.                                                                                                                                  |
| `src/services/ingestion.ts`                 | `ingestionService.loadDeck(uuidOrFile)` resolves source metadata, source shapes, and sample slides.                                                                                                                                                                          |
| `src/services/translation.ts`               | `translationService.translateDeck(deckId, vlmSlideIndices)`, per-slide layout reprocessing, and deterministic coverage checks. Existing edits and reviewed omissions survive layout changes.                                                                                 |
| `src/services/diagrams.ts`, `src/assets.ts` | Local Mermaid rendering and the original Chinese SVG visuals.                                                                                                                                                                                                                |
| `src/services/export.ts`                    | `exportService.toMarkdown(deckState)` returns semantic Markdown. `exportService.toPptx(deckState)` creates a fresh wide-format presentation with editable text, tables, and notes. Original and reconstructed visuals are rasterized to PNG in the browser before embedding. |
| `src/components/`                           | Library, triage, linked slide panes, editor, notes tray, and export controls.                                                                                                                                                                                                |

Docs keeps its document model, sample pages, translation services, coverage checks, and exporters in `src/docs/`. Its English sentences carry the IDs of their Chinese source sentences, including after a split or merge. Markdown and Word both use the selected pages in their translated reading order.

Sheets keeps its typed fixtures, mock ingestion and translation, FX conversion, deterministic checks and export services in `src/sheets/`. Its Markdown and Excel serializers both read the same workbook state.

A production parser or translation service can implement the same interfaces. Keep long-lived service credentials on a server behind a CORS-enabled API. Pages serves the public client bundle.
