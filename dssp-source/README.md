# DSSP WebAssembly source
This library adapts the DSSP 2.2.0 assignment code in MDTraj 1.11.2
(mdtraj/geometry/src/dssp.cpp). See LICENSE for the LGPL 2.1 license.
The adaptation replaces SIMD and the hydrogen bond search with portable code
and respects polymer segment boundaries when constructing backbone hydrogens.
Coordinates are in Å. Assignment runs once per model, with all protein segments
available for the beta-sheet search.

To rebuild from this directory with Zig:
```bash
zig c++ dssp.cpp -target wasm32-wasi -mexec-model=reactor -O2 -fno-exceptions -Wl,--strip-all -Wl,--export=dssp -Wl,--export=malloc -Wl,--export=free -o ../dssp.wasm
```
