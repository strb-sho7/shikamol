# Figure 1 (draft) — ShikaMol overview

Only the scripts are kept in the repository. The figure files (`figure1.pdf`, `.svg`, `.png`, `figure1_preview.png`)
and the panel images in `panels/` are left out (`.gitignore`): they are large, and the figure stays unpublished until
the paper is submitted. Rebuild them with the steps below, and keep the submitted version elsewhere, since a rebuild
depends on the PDB/EMDB servers and on the current interface.

| Panel | Content | Data | Made by |
|---|---|---|---|
| A | Workflow: input → visualize and analyse → output | — | `build_fig.py` |
| B | The interface (English), 2QSG with density and the interaction list | PDB 2QSG, PDBe density server | `scripts/ui.js` → `panels/ui.png` |
| C | Rad4 β-hairpin (A:596–606) in the DNA duplex | PDB 2QSG | `scripts/hairpin.js` → `panels/hairpin.png` |
| D | 2mFo–DFc (1.0σ) around W:T15–T17 | PDB 2QSG, PDBe density server | `scripts/density.js` → `panels/density.png` |
| E | Cryo-EM map coloured by nearest chain (0.015, EMDB recommended) | EMD-4970, PDB 6RO4 | `scripts/cryoem.js` → `panels/cryoem.png` |

Panel images go to `panels/` (created by the scripts). C–E are exported with ShikaMol's own PNG export (60 mm, 600 dpi).

## Rebuilding

Needs network access to files.rcsb.org, www.ebi.ac.uk and ftp.ebi.ac.uk, Node with Playwright, and Python with Pillow.

```bash
scripts/serve.sh &                 # debug copy of index.html on http://localhost:8765/
cd scripts
node ui.js; node hairpin.js; node density.js; node cryoem.js
python3 build_fig.py               # -> ../figure1.svg
node render.js ../figure1.svg ../figure1 600          # -> ../figure1.pdf, ../figure1.png
node render.js ../figure1.svg ../figure1_preview 150
```

`hairpin.js` and `density.js` take the rotation about the vertical axis (degrees) as an argument;
`cryoem.js grid` renders six candidate directions for choosing the view.

## Notes

- Chain colours: Okabe–Ito for C and D; E uses Okabe–Ito plus two colours (nine chains), set in `cryoem.js`.
- Subunit names in E come from the entity names in 6RO4 (GTF2H2–5 = p44, p34, p52, p8).
- The app fills the EMDB ID from data.rcsb.org; `cryoem.js` sets it to 4970 by hand.

## References for the structures shown

- 2QSG: Min JH, Pavletich NP. Recognition of DNA damage by the Rad4 nucleotide excision repair protein. *Nature* 2007;449:570–575. doi:[10.1038/nature06155](https://doi.org/10.1038/nature06155)
- 6RO4 / EMD-4970: Kokic G, et al. Structural basis of TFIIH activation for nucleotide excision repair. *Nat Commun* 2019;10:2885. doi:[10.1038/s41467-019-10745-5](https://doi.org/10.1038/s41467-019-10745-5)
