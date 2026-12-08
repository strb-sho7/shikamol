# ShikaMol — notes for Claude

ShikaMol is a browser molecular viewer for structural biology (X-ray and cryo-EM), built on NGL.
It is published with GitHub Pages at https://strb-sho7.github.io/shikamol/ from `main`.

## The owner and how we work

- **Reply in Japanese**, plainly, and say what was and was not checked.
- Each change follows this flow:
  1. Implement the change and test it in a browser (Playwright, see below).
  2. Report in Japanese, with screenshots when the change is visible.
  3. **Do not push until the owner says 「送って」/「おくって」.** Then push a feature branch made from
     the latest `origin/main` (one topic per branch) and open a PR with `gh api repos/strb-sho7/shikamol/pulls`.
- The owner merges PRs themselves. Never push to `main`, force-push, or merge.
- A Stop hook may ask to commit and push. Committing locally on the feature branch is fine; pushing
  still waits for 「送って」.
- When citing papers or software, check the reference (WebSearch) and give the source.
- Keep the token cost down:
  - Never read `index.html` or `ngl.js` whole. Grep for a name, then read only that part.
  - Start a new session for each new topic.

## Files

| File | What it is |
|---|---|
| `index.html` | The app: HTML, CSS and one big `<script>` (about 15,100 lines, 1.25 MB), wrapped in a `{ … }` block, so its names are not globals. Nearly all features live here. |
| `pymol-export.js` | Loaded by `index.html` with a `<script>` tag: writes the view as a PyMOL script (`pymolModel`, `pymolView`). |
| `pymol-session.js` | A worker started by `openPymolSession`: reads PyMOL `.pse` sessions (pickle records read as data, never executed). |
| `dssp-worker.js`, `dssp.wasm` | A worker that assigns secondary structure with DSSP (`calculateSecondaryStructure`). |
| `dssp-source/` | Source of `dssp.wasm` (adapted from MDTraj's DSSP code, LGPL 2.1) and how to rebuild it with Zig. |
| `apbs-wasm/` | Notes and build script from a trial of APBS and PDB2PQR in the browser (WebAssembly, Pyodide); not used by the app. |
| `paper/` | Scripts for the figures of the paper about ShikaMol (not part of the app). |
| `ngl.js` | NGL Viewer, minified, unchanged. Read it only with `grep -o ".\{200\}name.\{200\}" ngl.js`. |
| `README.md`, `README.ja.md` | Feature list (English, Japanese). **Update both** when a feature is added or changed. |
| `manifest.webmanifest`, icons | PWA files. |
| `THIRD_PARTY_LICENSES.txt` | Licences (NGL, PeptideBuilder data, …). |

## Map of index.html

Line numbers move, so search for these names. Sections start with `/* ----------` or
`/* =====` banners; list them with:

```bash
grep -n "^/\* -\{3,\}\|^   [A-Z]" index.html
```

### Overall layout

- Names of the three parts of the screen, used in the UI text and both READMEs (the owner chose them; do not
  write 左パネル, 分子ウィンドウ, 画面下のタブ, viewer or side panel in user-facing text):
  操作パネル / control panel (left), 分子表示画面 / molecule window (top right), 結果パネル / results panel (bottom right).
- Side-panel tabs (`<div class="tabpane" data-tab="…">`):
  - `struct` 構造
  - `ana` 解析
  - `map` 電子密度
  - `view` 表示・出力, in folding sections `details.sec[data-sec=look|label|focus|img|ses|fix]`; `fix` (表示がおかしいとき) holds
    `#lookReset` (`lookReset`: the look back to its defaults now, then every `pdv_`/`shikamol_t` localStorage key removed except `LS_KEEP`)
- Bottom pane tabs (`#btabs button[data-b=…]`): sequence, interactions, 選択の履歴と保存 (`grp`: recent and saved selections of every
  structure, `renderGroups`; rows carry `data-s`, the structure's index, and pressing 選択 / ★ 保存 / カートゥーンも activates it), scenes (`scn`), 構造の注意 (`note`, red, shown when any structure has `st.notes`:
  `#npane`, `noteRender`; one fold per structure, `details.nst`, state by hand in `noteOpen[sid]`, else only the active structure is open when several have notes; `noteText(n, en)` gives what it means / what it affects per note kind `n.k` (alt | ssGone | lkGone | ssAdded | morph);
  `n.list` rows `{txt, at}` select the atoms' residues; `altResidues` lists conformations, occupancies and the one used; written in both
  languages, `data-notr`; a click on `#vnote` opens it), operation log.
- Molecule window: `#vwrap` contains the NGL canvas, `#lblLayer` (HTML labels, scale bar), `#chainLegend`,
  `#info` (status line), `#deerRun` (busy indicator) and `#vtools` (buttons on the view).

### Core

- **State.** `const stage = new NGL.Stage(…)`; the globals `structSrc, comp, pdbId, chains, extras, maps, servers, …`
  are for the active structure.
  - `structs[]` holds every loaded structure, and `active` is the one being edited.
  - `stash()` saves the globals into `structs[active]`; `activate(i)` switches to another structure.
- **Messages.** `status(msg, err)` shows a message at the bottom and in the operation log. A message
  ending in `…` means work is going on (the deer runs). `log()` writes an error into the operation log (`oplog(msg, true)`; counted on its tab as `#btLgN`, filtered by `#opErr`; there is no separate error log). `notice()` writes a yellow line that is not an error and not counted.
- **Language switch.** The page is written in Japanese; English mode translates text as it appears.
  - Fixed text goes in the `EXACT` map. Text with variable parts goes in `PATTERNS` (`P(/regex/, fn)`),
    and single words in `FRAGS`. `tr()` translates, `tr2()` translates only when `LANG === 'en'`.
  - **Every new Japanese UI text or status message needs an `EXACT` or `PATTERNS` entry.**
- **Undo and scenes.**
  - `undoSnap()` / `undoApply()` record and restore the display state, including `g.leg` (the chain legend).
  - Scenes reuse these snapshots: `sceneGo`, `scenesToJSON` / `scenesFromJSON`.
  - The scene video is `vidRun`; it draws overlays in its `paint` loop.
- **Sessions.** `buildSession()` / `openSessionObj()` handle structures; `s.view` holds the view settings.
  `mapSettings(m)` holds the per-map settings.

### Features (search terms)

- **Loading.** `loadStructure`, `loadPdbEntry`, `normPdbId`, AlphaFold `loadAfEntry`.
  - NGL's PDB parser marks only the last model's chains as polymers; `fixModelEntities` (called in `loadStructure`)
    repairs this for files with several models (NMR), since chains are made from `/0 and polymer`.
  - Bonds are tidied after loading: `addMissingSS` (SG–SG ≤ 2.35 Å not recorded), `dropMetalBonds`, `dropLongLinks` (recorded S–S
    longer than `SS_MAX` 2.5 Å, e.g. the zinc cysteines of 1IBL; any other bond between residues longer than the covalent
    radii `COV_R` + `LINK_SLACK`). Such changes go in `st.notes`, shown in red at the top of the
    molecule window while the structure is active (`#vnote`, `vnoteUpdate`).
  - Drag and drop goes through `routeFiles` → `handleFile`.
  - A dropped `emd_N.map(.gz)` is shown whole at the EMDB recommended level.
- **Chains and colours.** `setupChains`, `chainReps`, `renderChains`, `PALETTES`. Chain display types are `TYPES`; `ball+stick` is drawn as thin licorice plus small spacefill (as in `drawGroups`), which `figInfo` counts as sticks.
- **Copy to a new structure.** `copyStructure(S, list)`; `aroundList(S, list)` adds the residues, ligands, ions and waters within `focusR` (also for the menu's 周囲も選択に加える); a saved selection used as an analysis side drops its waters (`selNoWater` in `ifItems`): the right-click menu (`copyAround`) and the `select[data-k=copy]` of each row in `renderGroups`. `#scSet` beside `#scBtn` calls `openSec('focus')`.
- **Hydrogens.** `structure.__hmode` (none (default) | polar | all; `hModeOf`, `#hMode`, shown when `hCount` > 0). `hWrap(c)` wraps
  `addRepresentation` of every structure component (and symmetry copy): atom-drawing types (`H_TYPES`) get the filter added to
  their selection (`hSele`; the base selection is kept in `r.__hBase`, `r.setSelection` is wrapped too), so **do not write
  `not hydrogen` in a display selection**. `hApply` changes it for the reps that exist. Atom lists of clicked residues stay
  free of hydrogens (the analysis uses them); `focusDraw` adds the bonded ones with `hWith`. Saved as `hMode` (session), `hm` (undo).
- **Maps** (banner "Maps"):
  - Creating and drawing them: `newMap`, `loadMap`, `mapReps`. Map surfaces use `side: 'double'`,
    because the winding follows the grid's handedness.
  - Mesh line width: `wideMesh`. Spherical display range: `sphereClip`.
  - Colouring by the nearest chain: `mapZoneScheme` (color zone).
  - Smoothing: `mapSmooth`, `SMOOTH_WORKER` (Gaussian blur in a worker; the level is matched by enclosed volume).
  - The map list: `renderMaps`.
- **Density sources.**
  - PDBe density server: `srvFetch`, `parseCif`.
  - MTZ files: `loadMtz` (FFT in the browser).
  - wwPDB map coefficients: `loadCoefById`.
  - EMDB: `openEm` (density server), `openEmFile` (whole file, with progress, a 30 s stall timeout and a
    mirror fallback), `emdbInfo`, `renderEmManual`, `applyPendingAbs`.
- **Interactions and interfaces.** Banner "Interface analysis"; PLIP thresholds; buried surface area (`SASA`).
  Hydrogen bonds: `hbGeom` = PLIP's donor angle (`donorAngle`) and, with `HBSET.acc` (`#hbAcc`, default on, sent as `crit.acc`),
  the acceptor's side as in HBPLUS (`accOk`: D···A–AA ≥ 90°). Finer kinds in brackets (`CHPI`, `chPi`, `chDirs`, end of `analyseSel`):
  the `hyd` item's `sub`, or `p.csub` for a pair with only a plain contact, is CH–π / S–π / π–アルキル / アルキル (joined by `/`); a pair with
  other items but no `hyd` gets a `cont` item (carbon or sulfur to the ring centroid, `ring: true`) in `p.items`, so `cont` can now sit
  beside other types (the mutation analysis skips it). A note, not a type: ShikaPlot's data format is unchanged (the owner's choice). π–anion and amide–π are not done.
  The chain pickers `#ifA` / `#ifB` are chip rows (`ifPick`, `renderIfPick`, `fillIfSelects`); one chain per side runs the pair
  analysis, more run `analyseInterface(…, groups)` (`groups[1] = ['*']` for everything else). `chainsJa` / `chainsEn` word a side. Pointing at a chip, or at a row of a result in `#ifList`, highlights it like a chain-list row (`updatePanelHover`, `hoverPanels`).
  Side tokens: chain name, `'r:<label>|<NGL sele>'` (ranges `S.ifRanges`, saved in the session's `ifc.ranges`, and saved selections
  from `ifItems()`), `'*'`, `'*p'` (other proteins); `ifTokSel`, `ifTokLabel`, `ifTokChains`, `ifcChainsOf(e)`. Side B is always minus side A.
  Alternate conformations: analyses take the first one listed for each atom (`collectAtoms`; the same in `symIfaceRun`'s
  `atomsOf`, `dnaMapData`'s nucleotide atoms and `ligMapData`). The view draws them all, the unused ones see-through: the banner
  "Alternate conformations" patches `NGL.StructureComponent.prototype.addRepresentation` so that stick-like
  representations lose the unused atoms (`altInfo(st).used`; NGL cannot negate `@` lists, hence the `%B` letters) and get
  a see-through twin (`r.__twin`, `__alt`); `altMode` all | one (`#altMode`, localStorage `pdv_alt`, `s.view.alt`), `altApply`.
  Surfaces take the used conformation only. The notice 交互配座あり is one of `st.notes`.
- **Click focus.** `focusOn`, spotlight, focus interactions list, linked display across structures.
- **Selections.** Box selection, saved groups (`drawGroups`), the sequence strip (`renderSeq`).
  - Search in the sequences (`#seqFind`, Ctrl/⌘+F): `sfRegex` (motif → regular expression), `sfSearch` (hits `{c, a, b}` in `seqData`,
    cut at unmodelled gaps), `sfMark` (classes `fd` / `fc`, run again by `renderSeq`), `sfGo` (select and zoom), state `sf`.
- **Labels.** `lblPref`, `lblFrame`, `lblSnapshot` / `lblDraw` (drawn into exports), `lblColors()`.
- **Overlays.**
  - Scale bar: `scaleFrame`, `scaleSnapshot`, `scaleDraw`.
  - Chain legend: `legend`, `legItems`, `legRender`, `legSnapshot`, `legDraw`.
  - Measurement texts: `ovlSnapshot`.
  - `layoutBottom()` places the status line between the deer and the scale bar.
- **Export.**
  - PNG: `exportImage` (tiles through `makeImageSafe`: `imgSamples` gives 4 × 4 samples per pixel on any screen, fewer for
    very large images; `fineRibbons` builds ribbons finer for the export and puts them back; outlines take up to 32
    directions there (`uN`); then labels, measurements, the scale bar and the legend are drawn on a 2D canvas; `pngSetDpi`).
  - Quick buttons in `#vtools`: `#qPng` (= `exportImage` with the panel's settings, `imgTarget`), `#qSes` (= `saveSession`); the cogs call `openSec('img' | 'ses')`.
  - Figure text: `figInfo` (structures, maps and levels, smoothing, a draft legend and Methods sentence).
  - The bottom tab 図の説明文 (`#tpane`, `data-b="txt"`): `txtRender` (cached by `txtKey`, called from `bottomUpdate`), `anaText(e, en)`
    writes legend / Results / Methods from `mapPayload(e)` (same wording as ShikaPlot's `draftText` / `resultsText`), `figTexts()` reuses `figInfo`.
- **Other.**
  - Superposition result tab, deviation per residue (banner "deviation per residue"; bottom tab `dev`, named 重ね合わせ結果: the result text `#devInfo` from `S.supDev.info` (`supMsg`, `showSupCoverage`; `#supInfo` in the side panel only points there, `supPointer`), how to read the plot `#devDesc` (written in both languages in `devRender`, `data-notr`), beside the plot when the pane is ≥ 980 px wide; chains a whole-structure fit left unpaired are paired for the plot too (`S.supDev.extra`); `dev.lay` row | col (`#devLay`, localStorage `pdv_devlay`): chains side by side or one panel per chain in `devSvg`; stacked, `dev.xs` fit | same (`#devXs`, `pdv_devxs`: same = the longest chain's residue spacing for every panel); `dev.ymax` (`#devYmax`, `pdv_devymax`, 0 = auto; values above it drawn as `.off-scale` triangles on the top edge); a click on a dot sets `dev.pick` and `devPartner` (called after `linkMirror` in `focusOn`) draws the partner residue in the reference into `linkDrawn`): `superposeActive` calls `devSet`, which keeps the aligned
    pairs' Cα distance and main-chain RMSD on the moved structure (`S.supDev`, rows with `fit`; `structure.__dev` for the colouring `'dev'`:
    `devColor`, `devCap`); chains not used for the fit are paired by sequence and closeness; `devClear` drops it when the structure or its
    reference moves; bottom tab `dev` (`#dpane`, `devRender`, `devSvg`: dots per residue, threshold `dev.thr` with counts per chain; `devSeries`: one structure along its own
    residues, or with `dev.over` every structure on the same reference along the reference's residues). Not saved in sessions. Legend entries (`data-dc`) open the colour picker: `devCols` ('fit', 'rest', 's:<name>'; localStorage `pdv_devcols`). The bar `#devWbar` sets the plot width `dev.w` (localStorage `pdv_devw`, double-click = automatic); `dev.W` is the width drawn, used by `#devSave` (SVG) and `#devPng` (PNG, 600 dpi).
  - Morph (banner "morph between a superposed structure and its reference"; `#morphBox` in `#supBox`, shown by `morphUi` when the active
    structure has `supDev`): `morphBuild` makes start and end coordinates (`mo.a`, `mo.b`) from `S.supDev.rows` (`rri` = reference residue;
    atoms by name, `MORPH_FLIP` for symmetric side chains, `same[i]` = the atom itself is in the reference; atoms the reference residue
    lacks go rigidly with the residue's matched atoms; residues without a partner follow `lead(rp)`: the paired residue next along the
    chain, rigidly with the main chain of it and its neighbours; rows with `fit` only unless `#morphAll`). Nucleic acids and ligands are paired inside `morphBuild`
    (strands by `alignAffine` on where the C1′ atoms lie (TM-like score with 5 Å, a little more for the same base or modified residue; by sequence a DNA of another length slipped a step, 3GO8 → 1R2Y), best-scoring strand pair first, pairs within `CHAIN_NEAR`; residues with C1′ and C4′ count as nucleotides, e.g. DOC, 8OG; purine against pyrimidine pairs sugar and phosphate only (`sugarOnly` in `pairRes`); a chain link longer than 2.7 Å at the end joins `mo.brk`; ligands and ions by
    name within `MORPH_LIG_NEAR`, `ligRes`: one motion fitted to the ligand's own atoms); P and C1′ join the Cα as fit points; `morphMain` / `morphPivot` say what is frame and what
    is the block of its own (side chain about Cβ, base about C1′). The motion:
    one screw motion per paired residue (`screwFit` on the paired Cα around it, `MORPH_SIGMA` 7 Å; `screwAt`; `mo.mot`, `mo.am`,
    left-over `mo.res` added linearly; the side chain beyond Cβ gets a motion of its own, fitted to its atoms and Cβ), `morphBonds` (links
    between residues, `mo.brk`, are pointed at one atom twice in the bond store, i.e. not drawn, while `MORPH_BREAK` longer than at the start), then `morphTidy` puts bonds, 1–3 distances and successive Cα back to the distance between the two
    ends' (`mo.con`; conditions with an atom the reference lacks, `mo.conF`, keep the start distance, only that atom gives way, and get
    many more passes). Cα two to four residues on (`nextCA`) are held loosely (kind 3 in `mo.con`, slack `MORPH_LOOSE` 0.5 Å, placed first in each pass and not counted for the stop): without them a loop becoming a helix crumpled half way (E 775–778 of 24PU on 7DA2); held strictly they pulled bonds off. The notice in `#vnote` tells to press 終了 before analysing or editing (stopping on the way keeps the interpolated coordinates). Fitting motions per atom instead of per residue was tried and tore neighbours apart. `morphSet(t)` goes through
    `setPositions`, `morphPlay`, `morphRec` (one round trip with `vidRecorder`, the recorder shared with `vidRun`). Every way out goes
    through `morphEnd` (real coordinates back; called by `superposeActive`, `#supUndo`, `devClear`, `removeStruct`). Morph scenes: `sc.morph = {sid, dir: go | back | round, sec}` (`morphScnAdd`, `#scnMorph`; `#morphScn` in the morph box, `morphScnBoth`, adds a scene of the current view and the morph scene after it, `morphScnRun` called by `sceneGo`; like `sc.spin`
    they keep the view of the scene before, `still(sc)` in `vidRun`; saved with the structure's index, but `supDev` is not in sessions, so a
    reopened session needs the superposition again). Apo against holo (`#morphFade`, on at first): `morphBuild` returns `soloA` / `soloB` (ligands and ions without a partner; the reference's only within 4.5 Å of a paired atom); `morphFadeOn` copies the representations that show them (`mo.tw` in the moving component, marked `__morph`; the originals leave them out through `structure.__fade`, read by `hSeleOf` / `hRefresh` next to the hydrogen filter) and makes a component of the reference's structure for the reference's (`mo.ghost`: one `{g, reps, d}` per group, shown only while the reference is hidden); `morphFadeSet(t)` sets the opacities (1 − t, t), `morphFadeOff` undoes it. `#morphSlide` (schematic, off at first, needs the fade): `groups` (solo ligands within 8 Å go together), `wayOut` (of 1500 directions the one with fewest atoms, softly counted, near the line; waters not counted), `mo.slide` adds `MORPH_SLIDE` (18 Å) · t² to the moving structure's own in `morphSet`, the reference's component is set off by (1 − t)². A fade over by half way was tried and not kept (the owner's choice). The focus lines (`focusShape`) are hidden while t > 0; residue labels go with their atoms (`morphLabels` sets the items' x, y, z from the positions, also when the morph ends). No clash avoidance. A straight-line choice was removed (the owner saw no use for it).
  - Superposition panel: the moving structure is the active one, chosen in `#supMov` (a list; `supSetMov` activates it) or exchanged with the reference by `#supSwap`; the reference is kept by structure id in `supRefSid` (`renderSup`).
  - Superposition (TM-align-like; sequence pairs over several chains come from `chainwisePairs`: chains aligned one against one, the assignment chosen in space from seeds on the longest chain, `CHAIN_NEAR`; the structure-based one from `superposeStructChains`, seeded by `superposeStruct` on single chain pairs and finished by `structFinish`; the alignment over the joined chains is kept when its TM-score is higher; auto goes to the structure at identity < 40% or RMSD > 3 Å); symmetry mates (`computeSym`). NGL ignores the file's SCALE matrix: `applyFileScale`
    (after loading, `S.scaleReady`) reads it (`fileText`, `parseScale`) and, when it differs, makes it the unit cell, keeping
    NGL's standard one in `S.symStd`; `computeSym` turns NGL's operators into exact fractional ones and places them with
    the file's axes (`opsFromNgl` gets `S.symStd`).
    A superposed structure (`S.xf`: current = R·file + t) keeps the crystal frame: `xfMat(S)` gives X, `computeSym` makes each operator
    X·m·X⁻¹ (`toCur`; the cell's centre is taken back with X⁻¹), `symOpText` undoes it, and `cellFollow(S)` patches that structure's
    `unitcell.getPosition` so the box is placed in the file's frame and moved by X; `afterMove` redraws the box.
    In near mode with the box on, `cellsDraw` (end of `drawSym` and `setCell`; `cellsClear` in `clearSymComps`) draws the cells holding
    each drawn copy's asymmetric-unit centre as a faint `NGL.Shape` (kept on the structure as `S.cellsComp`), with a note `#cellsNote` under `#cellInfo`.
    Copies and these cells follow the structure's visibility (`setStructVisible`; `drawSym` hides what it redraws for a hidden structure).
    Near mode options: `#symWhole` (`symWhole()`: draw every chain of each touching copy; ui `symWhole`, session `sym.whole`) and
    `#symAsuColN` (ui `symAsuN`, session `sym.asuN`; off at first). `symAsuOn()` reads `#symAsuCol` in cell mode and `#symAsuColN` in near
    mode; `symCol(s)` gives one colour per operator in cell mode (null for x,y,z, i.e. the original's copies in the next cells keep the chain colours) and per copy (list index) in near mode. Copies drawn in such a
    colour pass `__symCol` to `repSpecs`, which then ignores the structure's colouring (rainbow, secondary structure, conservation …) and uses `ovFixed(colour)` (one scheme per colour, residues painted by saved selections kept)
    instead of the shared `st.__ovBase`.
    `#symMode` near | cell: 'cell' (`computeSym(…, 'cell')`) lists one copy of the whole asymmetric unit per operator, moved into
    the cell holding `structure.center` (where NGL draws the cell box); `asuColor(op)` colours them (`#symAsuCol`, `symAsuOn`),
    `#symAsuList` lists the operators; the info line gives their number (Z is not shown: the owner found the multiplicity enough).
    `symCells()` (`#symNa`/`#symNb`/`#symNc`, 1–3 each; ui `symCells`, session `sym.cells` "a,b,c") repeats the cell contents along +a, +b, +c
    (list entries carry `cell`; `list.cells`, `list.n0`; `sym.cellsKey` makes a change recompute); `cellsDraw` draws those extra cells faintly in cell mode.
    `#symMid` (beside `#cellOn` under the first row, for both modes; `cellMid()`, ui `symMid`, session `sym.mid`; kept on the structure as `S.cellMid` by `cellMidSync` / `setCell`): the box's corner `list.n0` is the centre minus half a cell instead of a lattice point, and `cellFollow`'s `getPosition` shifts NGL's box the same way; in near mode only the box and `cellsDraw`'s faint cells (counted from that corner) change.
    Hover: `hoverSym(i, ch)` links a row of `#symList` and the copy in the molecule window (`hl.keep`: the outline uses the copy's own representations, `clearHL` removes nothing; from `updatePanelHover` and, through `symCompAt`, `hoverCanvasPick`).
    `symIfaceRun` switches back to near. Saved as `sym.mode` / `sym.asu` in the session.
    Interfaces with symmetry copies: `symIfaceRun` (rows in `sym.ifs`, drawn by `renderSymIf`; geometric counts and
    `sasaOf` on transformed coordinates; "加えて解析" calls `buildSymStruct([{i, ch}])`, then `queueIfc`). Added copies keep
    their operator matrix in `S.symBuilt[].m`; `symTwoFold` / `markTwins` mark the turned-round pairs of a 2-fold
    interface (`e.sym2`, shown once with `e.ui.fold2`), and `ifcSymNote` names the operators.
  - Mutations: `mutRun`, mutagenesis. Built on the structure (`mm`, `mmRun` → `mmRunAt(S, r, to, all, picks, quiet)`; `mm.key` = sid|ch|resno|ins|to|copies):
    marks (`mmMarkDraw`: label source `mmk`, pink and never dimmed, a see-through ball at Cα, `mmSeqMark` class `mmk` in the sequence strip; `#mmMark`, `pdv_mm_mark`),
    history `S.mmHist` (`mmHistAdd`, `renderMmHist`, `mmHistShow`; rotamers kept as χ in `picks`; sessions `mmHist`, `mmOn`; rebuilt in `afterMove`),
    measurements on new atoms (`mmMeasRec` in `measPick`: atom kept as `a.mut` {key, si, an}, `mm.amap` maps the mutant file's atoms; `mmMeasSync` after each
    redraw, `mmMeasDrop` in `mmClear`; a click on the mutant measures its atom or, outside measuring, only names it in the status line (selecting the residue drew the original side chain over the new one); the mark ball is a `SphereBuffer` without picking data; not in `measToJSON`).
  - Measurements (`measPick`, `measDraw`, `measMarked`: a click on a measurement ball gives its atom; `measZoom` from a list row; measurements of every structure are drawn and listed together, for comparing structures; the owner did not want them switched with the active structure); the right-click menu ("the menu"); share links (`packLink`).
  - 2D interaction diagrams: chosen in the chain–chain section (one entry point). Side tokens `n:*` (`IF_NUC`, all nucleic acids) and
    `l:<resCode>;…` (ligands: `ifLigAdd`, nearby ones as buttons in `#ifLigNear`; kept in `S.ifLigs`, session
    `ifc.ligs`); 「すぐ解析」 (`#ifQuickSel` filled by `ifLigUi`: 核酸 and every ligand, `#ifQuickRun`: the choice ⇄ everything else, run at once). `#ifRun` asks `ifRowSpec(A, B)`: a side of ligands only (wins) or of nucleic acids only
    makes a 2D-map row (`queueMapRow` → `mapRow`: `sel` gains `sides`, `other` (partner tokens), `nuc` (chains, null = all); `nucSels(chs,
    other)`, `ligSels(comps, other)`, `ifPartnerSel`); anything else stays a pp row. NGL misreads a bare `not (… not …) and …`: write
    `(not (…))`. The old section (`#dnaMapSec`, `#dnaMapTarget`, `fillMapTargets`) is hidden but still driven by ShikaPlot's embed.
    `mapWithBsa` adds per-residue buried area to nucleic/ligand payloads.
    The old section picked the partner. `ligMapData(comps, cut)` analyses one ligand copy or a group of bonded ligand residues (`ligGroups`), plus
    any ligands or ions ticked to draw with it (`#dnaMapWith`, `fillMapWith`), and sends the atoms and bonds of each amino acid around it (ligand rings come from `ligRings`, its charged groups
    from `ligCharges`, both used by every analysis).
  - DNA 2D map: `dnaMapData` analyses (each nucleotide carries `xb`, its base-ring centre from `ringMid`, for ShikaPlot's flipped-out bases; metal ions get `ion`; `nucSels` adds `nucExtras`, residues NGL does not call nucleic but joined by phosphates (O3′–P ≤ 2.0 Å) inside a nucleic chain, such as the abasic analogues ORP and NRI; a residue with carbons but no C1′ takes C1 / N1′ / C2′ … as its C1′; `mlinks` lists protein residues coordinating metals that
    touch the nucleic acid) and hands the result to ShikaPlot (`mapStore`: localStorage `shikamol_dnamap:<id>`, newest 30 kept, `shikamol_dnamap_last`;
    `mapSend` opens a new tab `../shikaplot/?d=<id>` each time),
    a separate repository (strb-sho7/shikaplot) opened at `../shikaplot/`. ShikaPlot can ask ShikaMol to turn the
    view down the DNA axis (`shikamol_dnamap_view`). Changing the data format means changing ShikaPlot too.
  - ShikaPlot can also load this page hidden (`?embed=shikaplot`, `EMBED`: no auto-save, restore banner or history
    entries). It sends `sp: load | with | analyze` messages; the reply (`analyze`) sends `mapPayload(mapReady() || mapRunNow())`.
  - Analysis first, then the figure: `#dnaMapRun` runs `mapRunNow()` (`mapSpec`, `mapCompute`: `analyseSel` + `buriedArea`)
    and adds a row with `sel` to `ifcHist`; `#dnaMapBtn` is enabled only when `mapReady()` finds a fresh row with the same
    `mapSig` (structure, partner, with, cut, `HBSET`), and `mapSend` hands `mapPayload(e)` (data + `ana`: row number, title,
    cut, areas) to ShikaPlot. Such rows have a "ShikaPlot で図にする" button in the table. The contact distance is the
    criterion `HBSET.cont` (`contCut()`, field `#ifCut`, default 4.0 Å), used by every analysis; ShikaPlot reads and sets
    it through localStorage `pdv_crit2` (a `storage` listener keeps open tabs in step).
    Every row of the table has the button: chain–chain rows (and symmetry copies, groups, "everything else") are sent by
    `ppMapData(e)` as `kind: 'pp'` (two columns in ShikaPlot; residues with side, element, buried area; contacts with `twin`).
    A structure file for ShikaPlot's 3D button arrives at `#shikaplot-open-structure` (`structTabOpener`).
- **Devices.** `IOS` and the user-agent checks: tablets favour speed, and whole EM maps are for a PC only.

## Testing

- Chromium and Playwright are installed: `require('playwright')`. Do not install them again.
- Write test scripts in the scratchpad, not in the repo.
- Serve the repo with `python3 -m http.server 8765`.
- Block or mock outside hosts with `context.route`. The network here usually cannot reach EBI or RCSB,
  so mock EMDB/PDBe/RCSB answers.
- To reach NGL from a test, make a debug copy that adds `window.__stage = stage;`:
  ```bash
  sed "s/^const stage = new NGL.Stage(.*);\$/& window.__stage = stage;/" index.html > DEBUGDIR/index.html
  ```
  Copy `ngl.js` and the other files (`pymol-export.js`, `pymol-session.js`, `dssp-worker.js`, `dssp.wasm`) next to it.
- The script sits in a block, so a test cannot call its functions by name. Add an eval hook to the debug copy, just
  before the last `}` of the script, and call `__ev('…')` from `page.evaluate`:
  ```js
  window.__ev = s => eval(s);
  ```
- `buildSession()` resolves to `{s, skipped}`; pass `s` to `openSessionObj`.
- Test data:
  - Use small local PDB files; download them into the scratchpad when needed.
  - Make synthetic MRC maps with numpy: a 1024-byte header, `MAP ` at byte 208, mode 2 floats.
  - Gzip them, and name them `emd_N.map.gz` to exercise the EMDB path.
- Check that the script still parses:
  ```bash
  node -e "const s=require('fs').readFileSync('index.html','utf8');[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(x=>new Function(x[1]))"
  ```
- Look at screenshots yourself before reporting. A closed `details` section hides its buttons, so open it,
  or click with `element.click()` in `evaluate`.

## Style

- Code comments are in plain English and explain why, not what.
- The UI text is Japanese; keep the help texts short and put details in `title` or a `詳しく` fold.
- Keep features in `index.html` (no build step), and do not add dependencies. Separate files are only for workers
  and for what a worker needs (the PyMOL session reader, DSSP); ask the owner before adding another.
