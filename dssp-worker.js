/* Run DSSP locally, with each coordinate model calculated independently. */
const wasm = fetch('dssp.wasm').then(response => {
  if (!response.ok) throw Error('Could not load DSSP (' + response.status + ')');
  return response.arrayBuffer();
}).then(bytes => WebAssembly.instantiate(bytes, {
  wasi_snapshot_preview1: {
    fd_close: () => 8,
    fd_seek: () => 8,
    fd_write: () => 8,
    random_get: (pointer, length) => {
      crypto.getRandomValues(new Uint8Array(memory.buffer, pointer, length));
      return 0;
    }
  }
}));
let memory;

self.onmessage = async ({data: models}) => {
  try {
    const {instance} = await wasm;
    const {malloc, free, dssp, _initialize} = instance.exports;
    memory = instance.exports.memory;
    _initialize();
    const assignments = models.map(({coords, nco, ca, proline, segments}) => {
      const arrays = [coords, nco, ca, proline, segments];
      const pointers = [];
      function allocate(bytes) {
        const pointer = malloc(bytes);
        if (!pointer) throw Error('DSSP allocation failed');
        pointers.push(pointer);
        return pointer;
      }
      try {
        const input = arrays.map(values => {
          const pointer = allocate(values.byteLength);
          new Uint8Array(memory.buffer, pointer, values.byteLength)
            .set(new Uint8Array(values.buffer, values.byteOffset, values.byteLength));
          return pointer;
        });
        const output = allocate(ca.length);
        dssp(...input, 1, coords.length / 3, ca.length, output);
        return new Uint8Array(memory.buffer, output, ca.length).slice();
      } finally { pointers.forEach(pointer => free(pointer)); }
    });
    self.postMessage({assignments}, assignments.map(a => a.buffer));
  } catch (error) {
    self.postMessage({error: error.message || String(error)});
  }
};
