/* The PML carries its own coordinates and bond table, including local files
   and structures moved after loading. Session data is encoded as JSON. */
'use strict';

const PYMOL_REPRESENTATIONS = new Map([
  ['cartoon', 'cartoon'],
  ['backbone', 'ribbon'],
  ['licorice', 'sticks'],
  ['ball+stick', 'sticks'],
  ['line', 'lines'],
  ['spacefill', 'spheres'],
  ['surface', 'surface'],
]);

function pymolModel(st) {
  const structure = st.comp.structure;
  const indices = new Map(), atoms = [], bonds = [];
  const model = new NGL.Selection('/0');
  structure.eachAtom(a => {
    indices.set(a.index, atoms.length);
    atoms.push([
      a.atomname, a.element, a.resname, a.resno, a.inscode || '', a.chainname || '',
      a.altloc || '', a.bfactor || 0, a.occupancy ?? 1, Number(a.hetero || 0), a.formalCharge || 0,
      {h: 'H', g: 'H', i: 'H', e: 'S', b: 'S'}[a.sstruc] || 'L',
      [a.x, a.y, a.z],
    ]);
  }, model);
  structure.eachBond(b => {
    const i = indices.get(b.atomIndex1), j = indices.get(b.atomIndex2);
    if (i !== undefined && j !== undefined) bonds.push([i, j, b.bondOrder || 1]);
  });

  // Use rendered molecular layers so chain colours, residue highlights and
  // imported per-atom RGB values are resolved by ShikaMol's normal colour schemes.
  const layers = [
    ...st.chains.flatMap(c => c.reps),
    ...st.hetReps,
    ...st.extras.map(e => e.rep),
    ...(st.groups || []).flatMap(g => g.reps || []),
    // sticks of a clicked residue (with its surroundings) and of a shown interface
    ...(st.focusReps || []),
    ...((st.ifc && st.ifc.reps) || []),
  ];
  const styles = new Map();
  for (const layer of layers) {
    if (!layer?.visible || layer.__pickOnly || layer.repr?.type === 'base') continue;
    const arrow = layer.__arrow && layer.__arrowArgs;
    const rep = layer.repr;
    let type = arrow ? 'cartoon' : PYMOL_REPRESENTATIONS.get(rep?.type);
    if (!type) continue;
    if (type === 'spheres') {
      // PyMOL's sphere_scale multiplies the van der Waals radius, as NGL's radiusScale does
      const p = layer.getParameters ? layer.getParameters() : {};
      const scale = Number.isFinite(p.radiusScale) ? p.radiusScale : 1;
      if (Math.abs(scale - 1) > 0.01) type = 'spheres:' + scale.toFixed(3);
    }
    const params = arrow
      ? {structure, ...(arrow.c.startsWith('#') ? {scheme: 'uniform', value: parseInt(arrow.c.slice(1), 16)} : {scheme: arrow.c})}
      : rep.getColorParams({structure});
    const maker = NGL.ColormakerRegistry.getScheme(params);
    const sele = arrow ? new NGL.Selection(`:${arrow.n} and protein and /0`) : undefined;
    const view = arrow ? structure : rep.structureView;
    if (!styles.has(type)) styles.set(type, new Map());
    const colors = styles.get(type);
    view.eachAtom(a => {
      const i = indices.get(a.index);
      if (i !== undefined) colors.set(i, maker.atomColor(a) & 0xffffff);
    }, sele);
  }
  const display = [];
  for (const [type, colors] of styles) {
    const groups = new Map();
    for (const [atom, color] of colors) {
      if (!groups.has(color)) groups.set(color, []);
      groups.get(color).push(atom);
    }
    if (groups.size) display.push([type, [...groups]]);
  }
  return {name: st.name, visible: st.visible !== false, atoms, bonds, display};
}

function pymolView(stage) {
  const m = stage.viewerControls.getOrientation().toArray();
  const distance = Math.hypot(m[8], m[9], m[10]);
  const {near, far} = stage.viewer.camera;
  const front = Math.max(0.1, near);
  const back = Math.max(front + 1, far);
  return [
    ...[0, 1, 2, 4, 5, 6, 8, 9, 10].map(i => m[i] / distance),
    0, 0, -distance, -m[12], -m[13], -m[14], front, back,
    stage.viewer.camera.isOrthographicCamera ? 20 : -20,
  ];
}

async function pymolScript(models, view, bg) {
  const data = new Blob([JSON.stringify({models, view, bg})]);
  const zipped = data.stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(zipped).arrayBuffer());
  // Each chunk except the last is a multiple of three bytes, so the encoded
  // lines concatenate without interior base64 padding.
  const lines = [];
  for (let i = 0; i < bytes.length; i += 576) {
    lines.push('        "' + btoa(String.fromCharCode(...bytes.subarray(i, i + 576))) + '"');
  }
  return `# ShikaMol view. Open in PyMOL, then use File > Save Session for a .pse.
python
def _shikamol_restore(cmd):
    from base64 import b64decode
    from chempy import Atom, Bond
    from chempy.models import Indexed
    import gzip
    import json
    import re

    data = json.loads(gzip.decompress(b64decode(
${lines.join('\n')}
    )))
    selection = cmd.get_unused_name("shikamol_atoms")

    for source in data["models"]:
        slug = re.sub(r"[^A-Za-z0-9_]", "_", source["name"])[:60]
        name = cmd.get_unused_name("shikamol_" + (slug or "model"), alwaysnumber=0)
        model = Indexed()
        for row in source["atoms"]:
            a = Atom()
            (a.name, a.symbol, a.resn, a.resi_number, a.ins_code, a.chain,
             a.alt, a.b, a.q, a.hetatm, a.formal_charge, a.ss, a.coord) = row
            model.atom.append(a)
        for i, j, order in source["bonds"]:
            bond = Bond()
            bond.index = [i, j]
            bond.order = order
            model.bond.append(bond)
        cmd.load_model(model, name, zoom=0)
        cmd.hide("everything", name)
        settings = {"cartoon": "cartoon_color", "ribbon": "ribbon_color",
                    "spheres": "sphere_color", "surface": "surface_color"}
        # Cartoon and sphere colours can coexist with different atom colours for sticks.
        for rep, groups in sorted(source["display"], key=lambda pair: pair[0] in ("sticks", "lines")):
            rep, _, scale = rep.partition(":")
            for rgb, atoms in groups:
                cmd.select_list(selection, name, atoms, mode="rank")
                cmd.show(rep, selection)
                if scale:
                    cmd.set("sphere_scale", float(scale), selection)
                color = "0x%06x" % rgb
                cmd.color(color, selection)
                if rep in settings:
                    cmd.set(settings[rep], color, selection)
        if not source["visible"]:
            cmd.disable(name)

    cmd.delete(selection)
    cmd.bg_color("0x%06x" % data["bg"])
    cmd.set_view(data["view"])

_shikamol_restore(cmd)
del _shikamol_restore
python end
`;
}
