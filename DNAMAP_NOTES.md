# DNA–protein 2D map: where it stands

Notes for picking this up in a new session. Delete this file once the plan is settled.

## What exists (branch `feat/dna-map`, not merged)

- `index.html`:
  - The "DNA との相互作用を2Dマップに" button and the distance box (`#dnaMapBtn`, `#dnaMapCut`) in the Analysis tab.
  - `dnaMapData(cut)` runs `analyseSel` (nucleic-acid chains against everything else) and finds Watson–Crick pairs
    (purine N1 – pyrimidine N3 ≤ 3.5 Å).
  - It writes `{nts, pairs, res, contacts, colors, crit, cut}` to localStorage `shikamol_dnamap` and opens `map.html`.
- `map.html`: a standalone page.
  - The ladder layout is `buildLadder`; automatic label placement is `autoPlace`.
  - Labels and legends can be dragged; positions are kept in localStorage per structure name.
  - Saves as SVG, PNG (4×) or JSON.
- Tested with Playwright on the owner's unpublished structure (SX-Si60, 24/23-nt DNA M/N, six S/X heterodimers).
  - Results: 84 interactions (29 salt bridges, 23 H-bonds, 32 other contacts) and 22 base pairs.
  - The structure is **not** in the repository. Ask the owner to upload it again.

## The owner's own figure (the target style)

- A ladder with relative numbering: −11…−1, +1…+11, and ′ for the other strand. A dashed centre line.
- Subunits are coloured S^A, S^B, S^C, S^C′, S^B′, S^A′ and X^A, X^A′.
- Secondary-structure elements (α2–α4, L1, L2) are drawn as translucent bands. Optional; "probably hard".
- Dotted lines go from residues (K70, R71, S72, T73, T75, K108, K111, N104, R25, R27) to phosphates and sugars.
  - The arrows in that figure mean nothing; they are plain contact lines.
  - Interaction types should differ by colour or dash (that figure mixes H-bonds and salt bridges).
  - Residues were picked within 5 Å.
- "2.5 bp" spacing notes between equivalent subunits.

## Open decisions (the owner has not settled them)

- The owner will redraw the final figure by hand, so this tool is a draft and checking aid, not the figure itself.
- The owner leans to a **separate repository** for the map.
  - ShikaMol would keep only the analysis and export. `strb-sho7.github.io/<repo>/` shares the origin with
    `/shikamol/`, so the localStorage handoff keeps working; add a JSON file export too.
- Ideas raised, none chosen yet:
  - A per-nucleotide contact table (TSV).
  - Comparing equivalent subunits, with the base-pair offset between their contact patterns.
  - SVG with named groups, for editing in PowerPoint or Illustrator.
- Still to decide: the repository name, and who creates it.
  - Claude can create only private repositories.
  - Pages on the free plan needs a public one.
