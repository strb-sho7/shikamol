# APBS and PDB2PQR in the browser: a feasibility trial

**要約（日本語）** 2026 年 12 月に試したこと：APBS の差分法（mg-auto）を WebAssembly にし、PDB2PQR（PROPKA 込み）を
Pyodide で動かして、PC に何も入れずブラウザの中だけで静電ポテンシャル（.dx）を作れることを確かめた。結果は PC 版と
一致した。運用の手間（版の追従、15 MB の Python 一式、メモリ、ライセンス表記）を考えて、ShikaMol には**入れていない**。
ShikaMol は今のまま、簡易計算（`ELEC_SCHEME`）と、外で作った APBS の .dx の読み込みで使う。再開するときはこの文書から。

Nothing here is used by ShikaMol. This folder keeps the recipe and the measurements, so the work can be picked up again.

## What was tried

1. **APBS → WebAssembly** (`build.sh`). APBS 3.5.0 (commit `1fcfba7`) with FETK's base library maloc (commit `9e803a3`),
   finite-difference solver only: the finite-element part (FETK's MC, `HAVE_MC`) is left out, which `mg-auto` does not use.
   The script skips CMake and compiles the needed sources directly, once with gcc (for comparison) and once with Emscripten.
   - One change to APBS: `src/apbs.h` includes the finite-element headers unconditionally; they are wrapped in
     `#ifdef HAVE_MC`.
   - The configuration headers CMake would write (`apbscfg.h`, `maloccf.h`) are made by the script.
   - Emscripten needs a larger stack (`-sSTACK_SIZE=8MB`; the default 64 KB overflows while the input file is parsed) and
     memory growth up to 4 GB.
   - Result: `apbs.wasm` 0.47 MB + `apbs.js` 85 KB. Built with Emscripten 7.0.3.
2. **PDB2PQR in Pyodide.** PDB2PQR 3.8.0 and PROPKA 3.5.1 are pure Python. They run in Pyodide 314.0.8 with NumPy from the
   Pyodide distribution. Two points:
   - `pdb2pqr/io.py` imports `requests` (only used to fetch PDB entries), so a stub module is put in first.
   - Install the wheels with `deps: false`, dependencies first (typing-extensions, mmcif-pdbx, propka, then pdb2pqr);
     otherwise micropip looks for `requests` and friends on the CDN.

## Checks

- The WebAssembly APBS gives **the same potential** as the native build on the same input (24PU, grid 161×193×161,
  5,002,753 points, largest difference 0.0).
- The PQR from Pyodide matched the native PDB2PQR except for the positions of two water hydrogens (charges and radii the same).
- The pattern of the APBS potential on 24PU (chain E hidden) agreed with ShikaMol's approximate colouring (`ELEC_SCHEME`):
  the same faces red and blue.

## Measurements (24PU, chains A–D, no water; Chromium, Linux container)

| Step | Time | Memory |
|---|---|---|
| Pyodide + NumPy + wheels, loaded from local files | 2.6 s | |
| PDB2PQR (AMBER, PROPKA, pH 7.0) | 3.0 s | |
| APBS, grid 129³ | 4.3 s | 0.96 GB |
| APBS, grid 97³ (Node) | 1.9 s | 0.44 GB |
| APBS, PDB2PQR's default grid 161×193×161 (Node / native) | 11 s / 8 s | 2.3 GB |

The grid is chosen by `dime` in the APBS input that PDB2PQR writes (`--apbs-input`). 97³ gives about 0.9 Å spacing here,
fine for colouring a surface.

## Why it was not added to ShikaMol (the owner's decision)

- Pyodide (12 MB), NumPy (3 MB) and the wheels must be shipped or fetched from a CDN; their versions have to be pinned and
  followed.
- APBS needs the same build each time it is updated.
- Memory: the default grid needs 2.3 GB, too much for a tablet; a coarser grid would have to be the default.
- Licences: APBS BSD-3-Clause; PDB2PQR BSD; maloc (FETK) LGPL 2.1; PROPKA LGPL 2.1; Pyodide MPL 2.0; NumPy BSD. Shipping them
  means adding them to `THIRD_PARTY_LICENSES.txt` and pointing to the LGPL sources.

## Running it again

Build (about 10 minutes the first time, mostly the Emscripten download of about 300 MB):

```bash
mkdir apbs-try && cd apbs-try && bash /path/to/shikamol/apbs-wasm/build.sh
```

PDB2PQR (native, for a PQR and an APBS input):

```bash
pip install pdb2pqr==3.8.0
```

```bash
pdb2pqr --ff=AMBER --titration-state-method=propka --with-ph=7.0 --apbs-input=m.in model.pdb m.pqr
```

APBS in Node (or the same calls in a page or worker):

```js
const APBS = require('./apbs.js'), fs = require('fs');
(async () => {
  const M = await APBS({print: s => console.log(s), printErr: s => console.error(s)});
  M.FS.writeFile('/m.pqr', fs.readFileSync('m.pqr', 'utf8'));
  M.FS.writeFile('/in.in', fs.readFileSync('m.in', 'utf8')
    .replace(/mol pqr \S+/, 'mol pqr /m.pqr').replace(/write pot dx \S+/, 'write pot dx /pot')
    .replace(/dime .*/, 'dime 97 97 97'));
  M.callMain(['/in.in']);
  fs.writeFileSync('pot.dx', M.FS.readFile('/pot.dx'));   // load this in ShikaMol: surface colour "APBS"
})();
```

PDB2PQR in Pyodide (wheels from `pip download --no-deps pdb2pqr==3.8.0 propka==3.5.1 mmcif-pdbx typing-extensions`):

```js
const py = await loadPyodide();
await py.loadPackage(['numpy', 'micropip']);
const mp = py.pyimport('micropip');
for (const w of ['typing_extensions-…whl', 'mmcif_pdbx-…whl', 'propka-3.5.1-…whl', 'pdb2pqr-3.8.0-…whl']) {
  py.FS.writeFile('/tmp/' + w, wheelBytes(w));
  await mp.install('emfs:/tmp/' + w, {deps: false});
}
py.FS.writeFile('/in.pdb', pdbText);
py.runPython(`
import sys, types
sys.modules.setdefault('requests', types.ModuleType('requests'))   # only used to download entries
from pdb2pqr.main import main_driver, build_main_parser
main_driver(build_main_parser().parse_args(['--ff=AMBER', '--titration-state-method=propka', '--with-ph=7.0',
                                            '--apbs-input=/o.in', '/in.pdb', '/o.pqr']))
`);
// /o.pqr and /o.in are then handed to APBS as above
```

## If it is taken up again

- Run both in a worker (as `dssp-worker.js` does), so the page does not freeze.
- Send only the chains whose surface is shown (as `ELEC_SCHEME` does), with no water. PDB2PQR leaves ligands and metal
  ions out by default; decide whether to keep metals.
- Offer two grid sizes (97³ fast, 129³ fine) and say the grid spacing and versions in the figure text (`figInfo`).
- Not yet tried: Safari and iPad, loading Pyodide over a real network, large structures.

## References

- APBS / PDB2PQR: Jurrus E, et al. Improvements to the APBS biomolecular solvation software suite. *Protein Sci.* 27(1):112–128
  (2018). doi:10.1002/pro.3280
- Sources: https://github.com/Electrostatics/apbs, https://github.com/Electrostatics/FETK,
  https://github.com/Electrostatics/pdb2pqr, https://github.com/jensengroup/propka, https://pyodide.org
