/* PyMOL session reader. Pickle records are interpreted as data in this worker.
   Python object names and constructors are never resolved or executed. */
'use strict';

const MAX_SESSION_BYTES = 48 * 1024 * 1024;
const MAX_ATOMS = 250000;
const MARK = Symbol('pickle mark');
const OPAQUE = Symbol('ignored Python object');
const utf8 = new TextDecoder('utf-8', {fatal: true});
const latin1 = bytes => Array.from(bytes, byte => String.fromCharCode(byte)).join('');

function readPickle(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const stack = [], memo = new Map();
  let offset = 0;
  function take(n) {
    if (!Number.isSafeInteger(n) || n < 0 || n > bytes.length - offset) throw Error('Truncated pickle');
    const start = offset;
    offset += n;
    return start;
  }
  const byte = () => view.getUint8(take(1));
  const short = () => view.getUint16(take(2), true);
  const word = () => view.getUint32(take(4), true);
  const wide = () => {
    const n = view.getBigUint64(take(8), true);
    if (n > BigInt(MAX_SESSION_BYTES)) throw Error('Pickle field is too large');
    return Number(n);
  };
  const block = n => { const start = take(n); return bytes.subarray(start, start + n); };
  const line = () => {
    const end = bytes.indexOf(10, offset);
    if (end < 0 || end - offset > 1024) throw Error('Invalid pickle line');
    const value = latin1(bytes.subarray(offset, end));
    offset = end + 1;
    return value;
  };
  function pop() {
    if (!stack.length) throw Error('Invalid pickle stack');
    return stack.pop();
  }
  function items() {
    const i = stack.lastIndexOf(MARK);
    if (i < 0) throw Error('Missing pickle marker');
    const values = stack.splice(i + 1);
    stack.pop();
    return values;
  }
  function setItems(dict, values) {
    if (!dict || Object.getPrototypeOf(dict) !== null || values.length % 2) throw Error('Invalid pickle dictionary');
    for (let i = 0; i < values.length; i += 2) {
      const key = values[i];
      if (typeof key === 'string' || typeof key === 'number') dict[key] = values[i + 1];
    }
  }
  function listAppend(target, values) {
    if (!Array.isArray(target)) throw Error('Invalid pickle list');
    for (const value of values) target.push(value);
  }
  function remember(key) {
    if (!stack.length) throw Error('Invalid pickle memo');
    memo.set(key, stack.at(-1));
  }
  function recall(key) {
    if (!memo.has(key)) throw Error('Invalid pickle memo reference');
    stack.push(memo.get(key));
  }
  function reduce(callable, args) {
    // Protocol 1/2 uses this record for arbitrary bytes. Decode only this literal combination.
    if (callable?.module === '_codecs' && callable.name === 'encode'
        && Array.isArray(args) && typeof args[0] === 'string' && args[1] === 'latin1') {
      return Uint8Array.from(args[0], c => c.charCodeAt(0));
    }
    return OPAQUE;
  }
  while (offset < bytes.length) {
    if (stack.length > 2000000 || memo.size > 2000000) throw Error('Session is too complex');
    const code = byte();
    switch (code) {
      case 0x2e:
        if (stack.length !== 1 || offset !== bytes.length) throw Error('Invalid pickle ending');
        return pop();
      case 0x80: if (byte() > 5) throw Error('Unsupported pickle protocol'); break;
      case 0x95: if (wide() > bytes.length - offset) throw Error('Truncated pickle frame'); break;
      case 0x28: stack.push(MARK); break;
      case 0x4e: stack.push(null); break;
      case 0x88: stack.push(true); break;
      case 0x89: stack.push(false); break;
      case 0x49: stack.push(Number(line())); break;
      case 0x4c: stack.push(Number(line().replace(/L$/, ''))); break;
      case 0x4a: stack.push(view.getInt32(take(4), true)); break;
      case 0x4b: stack.push(byte()); break;
      case 0x4d: stack.push(short()); break;
      case 0x46: stack.push(Number(line())); break;
      case 0x47: stack.push(view.getFloat64(take(8))); break;
      case 0x8a:
      case 0x8b: {
        const digits = block(code === 0x8a ? byte() : word());
        let value = 0;
        if (digits.length > 7) { stack.push(NaN); break; }
        for (let i = digits.length - 1; i >= 0; i--) value = value * 256 + digits[i];
        if (digits.at(-1) & 0x80) value -= 256 ** digits.length;
        stack.push(value);
        break;
      }
      case 0x55: stack.push(latin1(block(byte()))); break;
      case 0x54: stack.push(latin1(block(word()))); break;
      case 0x58: stack.push(utf8.decode(block(word()))); break;
      case 0x8c: stack.push(utf8.decode(block(byte()))); break;
      case 0x8d: stack.push(utf8.decode(block(wide()))); break;
      case 0x43: stack.push(block(byte())); break;
      case 0x42: stack.push(block(word())); break;
      case 0x8e: case 0x96: stack.push(block(wide())); break;
      case 0x5d: case 0x29: case 0x8f: stack.push([]); break;
      case 0x6c: case 0x74: case 0x91: stack.push(items()); break;
      case 0x85: stack.push([pop()]); break;
      case 0x86: stack.push([pop(), pop()].reverse()); break;
      case 0x87: stack.push([pop(), pop(), pop()].reverse()); break;
      case 0x7d: stack.push(Object.create(null)); break;
      case 0x64: { const dict = Object.create(null); setItems(dict, items()); stack.push(dict); break; }
      case 0x61: { const value = pop(); listAppend(stack.at(-1), [value]); break; }
      case 0x65: case 0x90: { const values = items(); listAppend(stack.at(-1), values); break; }
      case 0x73: { const value = pop(), key = pop(); setItems(stack.at(-1), [key, value]); break; }
      case 0x75: { const values = items(); setItems(stack.at(-1), values); break; }
      case 0x71: remember(byte()); break;
      case 0x72: remember(word()); break;
      case 0x94: remember(memo.size); break;
      case 0x68: recall(byte()); break;
      case 0x6a: recall(word()); break;
      case 0x63: stack.push({module: line(), name: line()}); break;
      case 0x93: { const name = pop(), module = pop(); stack.push({module, name}); break; }
      case 0x52: { const args = pop(); stack.push(reduce(pop(), args)); break; }
      case 0x69: line(); line(); items(); stack.push(OPAQUE); break;
      case 0x6f: items(); stack.push(OPAQUE); break;
      case 0x81: pop(); pop(); stack.push(OPAQUE); break;
      case 0x92: pop(); pop(); pop(); stack.push(OPAQUE); break;
      case 0x62: pop(); if (stack.at(-1) !== OPAQUE) throw Error('Invalid pickle object state'); break;
      case 0x30: pop(); break;
      case 0x31: items(); break;
      case 0x32: stack.push(stack.at(-1)); break;
      default: throw Error('Unsupported pickle record 0x' + code.toString(16));
    }
  }
  throw Error('Incomplete pickle');
}

async function decompress(bytes, format) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_SESSION_BYTES) {
      await reader.cancel();
      throw Error('Session exceeds the 48 MiB limit');
    }
    chunks.push(value);
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}

// Built-in RGB values obtained with get_color_indices(all=1) and get_color_tuple in Open-Source PyMOL.
const BUILTIN_COLORS = [
  'ffffff0000000000ff00ff00ff000000ffffffff00ffff00ff00ffff999980ff808080ffff0080ff800080ff0000ff808000ff0080ffc4b200bf00bf',
  '00bfbf9933333399334040a680808080808033ff333333ffff4d4de5e5e5ffb233e5c640ff333333ff334d4dffffff33ffde5eff8c261a1aff331ae5',
  '4d1acc661ab2801a99991a80b21a66cc1a4de51a33ff1a1affa6d9b221218e391ca6522bfcd1a6ff80ff0000000303030505050808080a0a0a0d0d0d',
  '0f0f0f1212121515151717171a1a1a1c1c1c1f1f1f2121212424242727272929292c2c2c2e2e2e3131313434343636363939393b3b3b3e3e3e404040',
  '4343434646464848484b4b4b4d4d4d5050505252525555555858585a5a5a5d5d5d5f5f5f6262626464646767676a6a6a6c6c6c6f6f6f717171747474',
  '7676767979797c7c7c7e7e7e8181818383838686868989898b8b8b8e8e8e9090909393939595959898989b9b9b9d9d9da0a0a0a2a2a2a5a5a5a7a7a7',
  'aaaaaaadadadafafafb2b2b2b4b4b4b7b7b7b9b9b9bcbcbcbfbfbfc1c1c1c4c4c4c6c6c6c9c9c9cbcbcbcececed1d1d1d3d3d3d6d6d6d8d8d8dbdbdb',
  'dededee0e0e0e3e3e3e5e5e5e8e8e8eaeaeaedededf0f0f0f2f2f2f5f5f5f7f7f7fafafafcfcfcffffffff33ccff00fffd00fffc00fffa00fff900ff',
  'f700fff600fff400fff300fff100fff000ffee00ffed00ffeb00ffea00ffe800ffe700ffe500ffe300ffe200ffe000ffdf00ffdd00ffdc00ffda00ff',
  'd900ffd700ffd600ffd400ffd300ffd100ffd000ffce00ffcd00ffcb00ffc900ffc800ffc600ffc500ffc300ffc200ffc000ffbf00ffbd00ffbc00ff',
  'ba00ffb900ffb700ffb600ffb400ffb300ffb100ffaf00ffae00ffac00ffab00ffa900ffa800ffa600ffa500ffa300ffa200ffa000ff9f00ff9d00ff',
  '9c00ff9a00ff9800ff9700ff9500ff9400ff9200ff9100ff8f00ff8e00ff8c00ff8b00ff8900ff8800ff8600ff8500ff8300ff8200ff8000ff7e00ff',
  '7d00ff7b00ff7a00ff7800ff7700ff7500ff7400ff7200ff7100ff6f00ff6e00ff6c00ff6b00ff6900ff6800ff6600ff6400ff6300ff6100ff6000ff',
  '5e00ff5d00ff5b00ff5a00ff5800ff5700ff5500ff5400ff5200ff5100ff4f00ff4e00ff4c00ff4a00ff4900ff4700ff4600ff4400ff4300ff4100ff',
  '4000ff3e00ff3d00ff3b00ff3a00ff3800ff3700ff3500ff3400ff3200ff3000ff2f00ff2d00ff2c00ff2a00ff2900ff2700ff2600ff2400ff2300ff',
  '2100ff2000ff1e00ff1d00ff1b00ff1a00ff1800ff1600ff1500ff1300ff1200ff1000ff0f00ff0d00ff0c00ff0a00ff0900ff0700ff0600ff0400ff',
  '0300ff0100ff0001ff0002ff0004ff0005ff0007ff0008ff000aff000bff000dff000eff0010ff0011ff0013ff0014ff0016ff0017ff0019ff001bff',
  '001cff001eff001fff0021ff0022ff0024ff0025ff0027ff0028ff002aff002bff002dff002eff0030ff0031ff0033ff0035ff0036ff0038ff0039ff',
  '003bff003cff003eff003fff0041ff0042ff0044ff0045ff0047ff0048ff004aff004bff004dff004fff0050ff0052ff0053ff0055ff0056ff0058ff',
  '0059ff005bff005cff005eff005fff0061ff0062ff0064ff0065ff0067ff0069ff006aff006cff006dff006fff0070ff0072ff0073ff0075ff0076ff',
  '0078ff0079ff007bff007cff007eff0080ff0081ff0083ff0084ff0086ff0087ff0089ff008aff008cff008dff008fff0090ff0092ff0093ff0095ff',
  '0096ff0098ff009aff009bff009dff009eff00a0ff00a1ff00a3ff00a4ff00a6ff00a7ff00a9ff00aaff00acff00adff00afff00b0ff00b2ff00b4ff',
  '00b5ff00b7ff00b8ff00baff00bbff00bdff00beff00c0ff00c1ff00c3ff00c4ff00c6ff00c7ff00c9ff00caff00ccff00ceff00cfff00d1ff00d2ff',
  '00d4ff00d5ff00d7ff00d8ff00daff00dbff00ddff00deff00e0ff00e1ff00e3ff00e4ff00e6ff00e8ff00e9ff00ebff00ecff00eeff00efff00f1ff',
  '00f2ff00f4ff00f5ff00f7ff00f8ff00faff00fbff00fdff00feff00fffe00fffc00fffb00fff900fff800fff600fff500fff300fff200fff000ffef',
  '00ffed00ffec00ffea00ffe900ffe700ffe600ffe400ffe200ffe100ffdf00ffde00ffdc00ffdb00ffd900ffd800ffd600ffd500ffd300ffd200ffd0',
  '00ffcf00ffcd00ffcb00ffca00ffc800ffc700ffc500ffc400ffc200ffc100ffbf00ffbe00ffbc00ffbb00ffb900ffb800ffb600ffb500ffb300ffb1',
  '00ffb000ffae00ffad00ffab00ffaa00ffa800ffa700ffa500ffa400ffa200ffa100ff9f00ff9e00ff9c00ff9b00ff9900ff9700ff9600ff9400ff93',
  '00ff9100ff9000ff8e00ff8d00ff8b00ff8a00ff8800ff8700ff8500ff8400ff8200ff8100ff7f00ff7d00ff7c00ff7a00ff7900ff7700ff7600ff74',
  '00ff7300ff7100ff7000ff6e00ff6d00ff6b00ff6a00ff6800ff6700ff6500ff6300ff6200ff6000ff5f00ff5d00ff5c00ff5a00ff5900ff5700ff56',
  '00ff5400ff5300ff5100ff5000ff4e00ff4d00ff4b00ff4900ff4800ff4600ff4500ff4300ff4200ff4000ff3f00ff3d00ff3c00ff3a00ff3900ff37',
  '00ff3600ff3400ff3200ff3100ff2f00ff2e00ff2c00ff2b00ff2900ff2800ff2600ff2500ff2300ff2200ff2000ff1f00ff1d00ff1c00ff1a00ff18',
  '00ff1700ff1500ff1400ff1200ff1100ff0f00ff0e00ff0c00ff0b00ff0900ff0800ff0600ff0500ff0300ff0200ff0002ff0003ff0005ff0006ff00',
  '08ff0009ff000bff000cff000eff000fff0011ff0012ff0014ff0015ff0017ff0018ff001aff001cff001dff001fff0020ff0022ff0023ff0025ff00',
  '26ff0028ff0029ff002bff002cff002eff002fff0031ff0032ff0034ff0036ff0037ff0039ff003aff003cff003dff003fff0040ff0042ff0043ff00',
  '45ff0046ff0048ff0049ff004bff004cff004eff0050ff0051ff0053ff0054ff0056ff0057ff0059ff005aff005cff005dff005fff0060ff0062ff00',
  '63ff0065ff0067ff0068ff006aff006bff006dff006eff0070ff0071ff0073ff0074ff0076ff0077ff0079ff007aff007cff007dff007fff0081ff00',
  '82ff0084ff0085ff0087ff0088ff008aff008bff008dff008eff0090ff0091ff0093ff0094ff0096ff0097ff0099ff009bff009cff009eff009fff00',
  'a1ff00a2ff00a4ff00a5ff00a7ff00a8ff00aaff00abff00adff00aeff00b0ff00b1ff00b3ff00b5ff00b6ff00b8ff00b9ff00bbff00bcff00beff00',
  'bfff00c1ff00c2ff00c4ff00c5ff00c7ff00c8ff00caff00cbff00cdff00cfff00d0ff00d2ff00d3ff00d5ff00d6ff00d8ff00d9ff00dbff00dcff00',
  'deff00dfff00e1ff00e2ff00e4ff00e5ff00e7ff00e9ff00eaff00ecff00edff00efff00f0ff00f2ff00f3ff00f5ff00f6ff00f8ff00f9ff00fbff00',
  'fcff00feff00fffe00fffd00fffb00fffa00fff800fff700fff500fff400fff200fff100ffef00ffee00ffec00ffeb00ffe900ffe800ffe600ffe400',
  'ffe300ffe100ffe000ffde00ffdd00ffdb00ffda00ffd800ffd700ffd500ffd400ffd200ffd100ffcf00ffce00ffcc00ffca00ffc900ffc700ffc600',
  'ffc400ffc300ffc100ffc000ffbe00ffbd00ffbb00ffba00ffb800ffb700ffb500ffb400ffb200ffb000ffaf00ffad00ffac00ffaa00ffa900ffa700',
  'ffa600ffa400ffa300ffa100ffa000ff9e00ff9d00ff9b00ff9a00ff9800ff9600ff9500ff9300ff9200ff9000ff8f00ff8d00ff8c00ff8a00ff8900',
  'ff8700ff8600ff8400ff8300ff8100ff8000ff7e00ff7c00ff7b00ff7900ff7800ff7600ff7500ff7300ff7200ff7000ff6f00ff6d00ff6c00ff6a00',
  'ff6900ff6700ff6500ff6400ff6200ff6100ff5f00ff5e00ff5c00ff5b00ff5900ff5800ff5600ff5500ff5300ff5200ff5000ff4f00ff4d00ff4b00',
  'ff4a00ff4800ff4700ff4500ff4400ff4200ff4100ff3f00ff3e00ff3c00ff3b00ff3900ff3800ff3600ff3500ff3300ff3100ff3000ff2e00ff2d00',
  'ff2b00ff2a00ff2800ff2700ff2500ff2400ff2200ff2100ff1f00ff1e00ff1c00ff1b00ff1900ff1700ff1600ff1400ff1300ff1100ff1000ff0e00',
  'ff0d00ff0b00ff0a00ff0800ff0700ff0500ff0400ff0200ff0100ff0001ff0003ff0004ff0006ff0007ff0009ff000aff000cff000dff000fff0010',
  'ff0012ff0013ff0015ff0016ff0018ff0019ff001bff001dff001eff0020ff0021ff0023ff0024ff0026ff0027ff0029ff002aff002cff002dff002f',
  'ff0030ff0032ff0034ff0035ff0037ff0038ff003aff003bff003dff003eff0040ff0041ff0043ff0044ff0046ff0047ff0049ff004aff004cff004e',
  'ff004fff0051ff0052ff0054ff0055ff0057ff0058ff005aff005bff005dff005eff0060ff0061ff0063ff0064ff0066ff0068ff0069ff006bff006c',
  'ff006eff006fff0071ff0072ff0074ff0075ff0077ff0078ff007aff007bff007dff007eff0080ff0082ff0083ff0085ff0086ff0088ff0089ff008b',
  'ff008cff008eff008fff0091ff0092ff0094ff0095ff0097ff0098ff009aff009cff009dff009fff00a0ff00a2ff00a3ff00a5ff00a6ff00a8ff00a9',
  'ff00abff00acff00aeff00afff00b1ff00b2ff00b4ff00b6ff00b7ff00b9ff00baff00bcff00bdff00bfff00c0ff00c2ff00c3ff00c5ff00c6ff00c8',
  'ff00c9ff00cbff00cdff00ceff00d0ff00d1ff00d3ff00d4ff00d6ff00d7ff00d9ff00daff00dcff00ddff00dfff00e0ff00e2ff00e3ff00e5ff00e7',
  'ff00e8ff00eaff00ebff00edff00eeff00f0ff00f1ff00f3ff00f4ff00f6ff00f7ff00f9ff00faff00fcff00fdffff00fdff00fcff00faff00f9ff00',
  'f7ff00f6ff00f4ff00f3ff00f1ff00f0ff00eeff00edff00ebff00eaff00e8ff00e7ff00e5ff00e3ff00e2ff00e0ff00dfff00ddff00dcff00daff00',
  'd9ff00d7ff00d6ff00d4ff00d3ff00d1ff00d0ff00ceff00cdff00cbff00c9ff00c8ff00c6ff00c5ff00c3ff00c2ff00c0ff00bfff00bdff00bcff00',
  'baff00b9ff00b7ff00b6ff00b4ff00b3ff00b1ff00afff00aeff00acff00abff00a9ff00a8ff00a6ff00a5ff00a3ff00a2ff00a0ff009fff009dff00',
  '9cff009aff0098ff0097ff0095ff0094ff0092ff0091ff008fff008eff008cff008bff0089ff0088ff0086ff0085ff0083ff0082ff0080ff007eff00',
  '7dff007bff007aff0078ff0077ff0075ff0074ff0072ff0071ff006fff006eff006cff006bff0069ff0068ff0066ff0064ff0063ff0061ff0060ff00',
  '5eff005dff005bff005aff0058ff0057ff0055ff0054ff0052ff0051ff004fff004eff004cff004aff0049ff0047ff0046ff0044ff0043ff0041ff00',
  '40ff003eff003dff003bff003aff0038ff0037ff0035ff0034ff0032ff0030ff002fff002dff002cff002aff0029ff0027ff0026ff0024ff0023ff00',
  '21ff0020ff001eff001dff001bff001aff0018ff0016ff0015ff0013ff0012ff0010ff000fff000dff000cff000aff0009ff0007ff0006ff0004ff00',
  '03ff0001ff0000ff0100ff0200ff0400ff0500ff0700ff0800ff0a00ff0b00ff0d00ff0e00ff1000ff1100ff1300ff1400ff1600ff1700ff1900ff1b',
  '00ff1c00ff1e00ff1f00ff2100ff2200ff2400ff2500ff2700ff2800ff2a00ff2b00ff2d00ff2e00ff3000ff3100ff3300ff3500ff3600ff3800ff39',
  '00ff3b00ff3c00ff3e00ff3f00ff4100ff4200ff4400ff4500ff4700ff4800ff4a00ff4b00ff4d00ff4f00ff5000ff5200ff5300ff5500ff5600ff58',
  '00ff5900ff5b00ff5c00ff5e00ff5f00ff6100ff6200ff6400ff6500ff6700ff6900ff6a00ff6c00ff6d00ff6f00ff7000ff7200ff7300ff7500ff76',
  '00ff7800ff7900ff7b00ff7c00ff7e00ff8000ff8100ff8300ff8400ff8600ff8700ff8900ff8a00ff8c00ff8d00ff8f00ff9000ff9200ff9300ff95',
  '00ff9600ff9800ff9a00ff9b00ff9d00ff9e00ffa000ffa100ffa300ffa400ffa600ffa700ffa900ffaa00ffac00ffad00ffaf00ffb000ffb200ffb4',
  '00ffb500ffb700ffb800ffba00ffbb00ffbd00ffbe00ffc000ffc100ffc300ffc400ffc600ffc700ffc900ffca00ffcc00ffce00ffcf00ffd100ffd2',
  '00ffd400ffd500ffd700ffd800ffda00ffdb00ffdd00ffde00ffe000ffe100ffe300ffe400ffe600ffe800ffe900ffeb00ffec00ffee00ffef00fff1',
  '00fff200fff400fff500fff700fff800fffa00fffb00fffd00fffe00feff00fcff00fbff00f9ff00f8ff00f6ff00f5ff00f3ff00f2ff00f0ff00efff',
  '00edff00ecff00eaff00e9ff00e7ff00e6ff00e4ff00e2ff00e1ff00dfff00deff00dcff00dbff00d9ff00d8ff00d6ff00d5ff00d3ff00d2ff00d0ff',
  '00cfff00cdff00cbff00caff00c8ff00c7ff00c5ff00c4ff00c2ff00c1ff00bfff00beff00bcff00bbff00b9ff00b8ff00b6ff00b5ff00b3ff00b1ff',
  '00b0ff00aeff00adff00abff00aaff00a8ff00a7ff00a5ff00a4ff00a2ff00a1ff009fff009eff009cff009bff0099ff0097ff0096ff0094ff0093ff',
  '0091ff0090ff008eff008dff008bff008aff0088ff0087ff0085ff0084ff0082ff0081ff007fff007dff007cff007aff0079ff0077ff0076ff0074ff',
  '0073ff0071ff0070ff006eff006dff006bff006aff0068ff0067ff0065ff0063ff0062ff0060ff005fff005dff005cff005aff0059ff0057ff0056ff',
  '0054ff0053ff0051ff0050ff004eff004dff004bff0049ff0048ff0046ff0045ff0043ff0042ff0040ff003fff003dff003cff003aff0039ff0037ff',
  '0036ff0034ff0032ff0031ff002fff002eff002cff002bff0029ff0028ff0026ff0025ff0023ff0022ff0020ff001fff001dff001cff001aff0018ff',
  '0017ff0015ff0014ff0012ff0011ff000fff000eff000cff000bff0009ff0008ff0006ff0005ff0003ff0002ff0000ff0200ff0300ff0500ff0600ff',
  '0800ff0900ff0b00ff0c00ff0e00ff0f00ff1100ff1200ff1400ff1500ff1700ff1800ff1a00ff1c00ff1d00ff1f00ff2000ff2200ff2300ff2500ff',
  '2600ff2800ff2900ff2b00ff2c00ff2e00ff2f00ff3100ff3200ff3400ff3600ff3700ff3900ff3a00ff3c00ff3d00ff3f00ff4000ff4200ff4300ff',
  '4500ff4600ff4800ff4900ff4b00ff4c00ff4e00ff5000ff5100ff5300ff5400ff5600ff5700ff5900ff5a00ff5c00ff5d00ff5f00ff6000ff6200ff',
  '6300ff6500ff6700ff6800ff6a00ff6b00ff6d00ff6e00ff7000ff7100ff7300ff7400ff7600ff7700ff7900ff7a00ff7c00ff7d00ff7f00ff8100ff',
  '8200ff8400ff8500ff8700ff8800ff8a00ff8b00ff8d00ff8e00ff9000ff9100ff9300ff9400ff9600ff9700ff9900ff9b00ff9c00ff9e00ff9f00ff',
  'a100ffa200ffa400ffa500ffa700ffa800ffaa00ffab00ffad00ffae00ffb000ffb100ffb300ffb500ffb600ffb800ffb900ffbb00ffbc00ffbe00ff',
  'bf00ffc100ffc200ffc400ffc500ffc700ffc800ffca00ffcb00ffcd00ffcf00ffd000ffd200ffd300ffd500ffd600ffd800ffd900ffdb00ffdc00ff',
  'de00ffdf00ffe100ffe200ffe400ffe500ffe700ffe900ffea00ffec00ffed00ffef00fff000fff200fff300fff500fff600fff800fff900fffb00ff',
  'fc00fffe00ffff00feff00fdff00fbff00faff00f8ff00f7ff00f5ff00f4ff00f2ff00f1ff00efff00eeff00ecff00ebff00e9ff00e8ff00e6ff00e4',
  'ff00e3ff00e1ff00e0ff00deff00ddff00dbff00daff00d8ff00d7ff00d5ff00d4ff00d2ff00d1ff00cfff00ceff00ccff00caff00c9ff00c7ff00c6',
  'ff00c4ff00c3ff00c1ff00c0ff00beff00bdff00bbff00baff00b8ff00b7ff00b5ff00b4ff00b2ff00b0ff00afff00adff00acff00aaff00a9ff00a7',
  'ff00a6ff00a4ff00a3ff00a1ff00a0ff009eff009dff009bff009aff0098ff0096ff0095ff0093ff0092ff0090ff008fff008dff008cff008aff0089',
  'ff0087ff0086ff0084ff0083ff0081ff0080ff007eff007cff007bff0079ff0078ff0076ff0075ff0073ff0072ff0070ff006fff006dff006cff006a',
  'ff0069ff0067ff0065ff0064ff0062ff0061ff005fff005eff005cff005bff0059ff0058ff0056ff0055ff0053ff0052ff0050ff004fff004dff004b',
  'ff004aff0048ff0047ff0045ff0044ff0042ff0041ff003fff003eff003cff003bff0039ff0038ff0036ff0035ff0033ff0031ff0030ff002eff002d',
  'ff002bff002aff0028ff0027ff0025ff0024ff0022ff0021ff001fff001eff001cff001bff0019ff0017ff0016ff0014ff0013ff0011ff0010ff000e',
  'ff000dff000bff000aff0008ff0007ff0005ff0004ff0002ff0001ff0100ff0300ff0400ff0600ff0700ff0900ff0a00ff0c00ff0d00ff0f00ff1000',
  'ff1200ff1300ff1500ff1600ff1800ff1900ff1b00ff1d00ff1e00ff2000ff2100ff2300ff2400ff2600ff2700ff2900ff2a00ff2c00ff2d00ff2f00',
  'ff3000ff3200ff3400ff3500ff3700ff3800ff3a00ff3b00ff3d00ff3e00ff4000ff4100ff4300ff4400ff4600ff4700ff4900ff4a00ff4c00ff4e00',
  'ff4f00ff5100ff5200ff5400ff5500ff5700ff5800ff5a00ff5b00ff5d00ff5e00ff6000ff6100ff6300ff6400ff6600ff6800ff6900ff6b00ff6c00',
  'ff6e00ff6f00ff7100ff7200ff7400ff7500ff7700ff7800ff7a00ff7b00ff7d00ff7e00ff8000ff8200ff8300ff8500ff8600ff8800ff8900ff8b00',
  'ff8c00ff8e00ff8f00ff9100ff9200ff9400ff9500ff9700ff9800ff9a00ff9c00ff9d00ff9f00ffa000ffa200ffa300ffa500ffa600ffa800ffa900',
  'ffab00ffac00ffae00ffaf00ffb100ffb200ffb400ffb600ffb700ffb900ffba00ffbc00ffbd00ffbf00ffc000ffc200ffc300ffc500ffc600ffc800',
  'ffc900ffcb00ffcd00ffce00ffd000ffd100ffd300ffd400ffd600ffd700ffd900ffda00ffdc00ffdd00ffdf00ffe000ffe200ffe300ffe500ffe700',
  'ffe800ffea00ffeb00ffed00ffee00fff000fff100fff300fff400fff600fff700fff900fffa00fffc00fffd00ffff00fcfc03f9f906f6f609f3f30c',
  'f0f00feded12eaea15e7e718e3e31ce0e01fdddd22dada25d7d728d4d42bd1d12ecece31cbcb34c8c837c5c53ac2c23dbfbf40bcbc43b9b946b6b649',
  'b3b34cafaf50acac53a9a956a6a659a3a35ca0a05f9d9d629a9a6597976894946b91916e8e8e718b8b7488887785857a82827d7e7e817b7b84787887',
  '75758a72728d6f6f906c6c9369699666669963639c60609f5d5da25a5aa55757a85454ab5151ae4e4eb14a4ab54747b84444bb4141be3e3ec13b3bc4',
  '3838c73535ca3232cd2f2fd02c2cd32929d62626d92323dc2020df1d1de21a1ae51616e91313ec1010ef0d0df20a0af50707f80404fb0101fe0200fd',
  '0500fa0800f70b00f40e00f11100ee1400eb1700e81b00e41e00e12100de2400db2700d82a00d52d00d23000cf3300cc3600c93900c63c00c33f00c0',
  '4200bd4500ba4800b74b00b44f00b05200ad5500aa5800a75b00a45e00a161009e64009b6700986a00956d009270008f73008c7600897900867c0083',
  '7f008083007c8600798900768c00738f007092006d95006a9800679b00649e0061a1005ea4005ba70058aa0055ad0052b0004fb4004bb70048ba0045',
  'bd0042c0003fc3003cc60039c90036cc0033cf0030d2002dd5002ad80027db0024de0021e1001ee4001be80017eb0014ee0011f1000ef4000bf70008',
  'fa0005fd0002fe0100fb0400f80700f50a00f20d00ef1000ec1300e91600e61900e21d00df2000dc2300d92600d62900d32c00d02f00cd3200ca3500',
  'c73800c43b00c13e00be4100bb4400b84700b54a00b14e00ae5100ab5400a85700a55a00a25d009f60009c6300996600966900936c00906f008d7200',
  '8a7500877800847b00817e007d82007a8500778800748b00718e006e91006b9400689700659a00629d005fa0005ca30059a60056a90053ac0050af00',
  '4db20049b60046b90043bc0040bf003dc2003ac50037c80034cb0031ce002ed1002bd40028d70025da0022dd001fe0001ce30018e70015ea0012ed00',
  '0ff0000cf30009f60006f90003fc0000ff0003fc0306f90609f6090cf30c0ff00f12ed1215ea1518e7181ce31c1fe01f22dd2225da2528d7282bd42b',
  '2ed12e31ce3134cb3437c8373ac53a3dc23d40bf4043bc4346b94649b6494cb34c50af5053ac5356a95659a6595ca35c5fa05f629d62659a65689768',
  '6b946b6e916e718e71748b747788777a857a7d827d817e81847b848778878a758a8d728d906f90936c939669969966999c639c9f609fa25da2a55aa5',
  'a857a8ab54abae51aeb14eb1b54ab5b847b8bb44bbbe41bec13ec1c43bc4c738c7ca35cacd32cdd02fd0d32cd3d629d6d926d9dc23dcdf20dfe21de2',
  'e51ae5e916e9ec13ecef10eff20df2f50af5f807f8fb04fbfe01fefd02fffa05fff708fff40bfff10effee11ffeb14ffe817ffe41bffe11effde21ff',
  'db24ffd827ffd52affd22dffcf30ffcc33ffc936ffc639ffc33cffc03fffbd42ffba45ffb748ffb44bffb04fffad52ffaa55ffa758ffa45bffa15eff',
  '9e61ff9b64ff9867ff956aff926dff8f70ff8c73ff8976ff8679ff837cff807fff7c83ff7986ff7689ff738cff708fff6d92ff6a95ff6798ff649bff',
  '619eff5ea1ff5ba4ff58a7ff55aaff52adff4fb0ff4bb4ff48b7ff45baff42bdff3fc0ff3cc3ff39c6ff36c9ff33ccff30cfff2dd2ff2ad5ff27d8ff',
  '24dbff21deff1ee1ff1be4ff17e8ff14ebff11eeff0ef1ff0bf4ff08f7ff05faff02fdff01fffe04fffb07fff80afff50dfff210ffef13ffec16ffe9',
  '19ffe61dffe220ffdf23ffdc26ffd929ffd62cffd32fffd032ffcd35ffca38ffc73bffc43effc141ffbe44ffbb47ffb84affb54effb151ffae54ffab',
  '57ffa85affa55dffa260ff9f63ff9c66ff9969ff966cff936fff9072ff8d75ff8a78ff877bff847eff8182ff7d85ff7a88ff778bff748eff7191ff6e',
  '94ff6b97ff689aff659dff62a0ff5fa3ff5ca6ff59a9ff56acff53afff50b2ff4db6ff49b9ff46bcff43bfff40c2ff3dc5ff3ac8ff37cbff34ceff31',
  'd1ff2ed4ff2bd7ff28daff25ddff22e0ff1fe3ff1ce7ff18eaff15edff12f0ff0ff3ff0cf6ff09f9ff06fcff03ffff00fcff00f9ff00f6ff00f3ff00',
  'f0ff00edff00eaff00e7ff00e3ff00e0ff00ddff00daff00d7ff00d4ff00d1ff00ceff00cbff00c8ff00c5ff00c2ff00bfff00bcff00b9ff00b6ff00',
  'b3ff00afff00acff00a9ff00a6ff00a3ff00a0ff009dff009aff0097ff0094ff0091ff008eff008bff0088ff0085ff0082ff007eff007bff0078ff00',
  '75ff0072ff006fff006cff0069ff0066ff0063ff0060ff005dff005aff0057ff0054ff0051ff004eff004aff0047ff0044ff0041ff003eff003bff00',
  '38ff0035ff0032ff002fff002cff0029ff0026ff0023ff0020ff001dff001aff0016ff0013ff0010ff000dff000aff0007ff0004ff0001ff0000fd02',
  '00fa0500f70800f40b00f10e00ee1100eb1400e81700e41b00e11e00de2100db2400d82700d52a00d22d00cf3000cc3300c93600c63900c33c00c03f',
  '00bd4200ba4500b74800b44b00b04f00ad5200aa5500a75800a45b00a15e009e61009b6400986700956a00926d008f70008c7300897600867900837c',
  '00807f007c8300798600768900738c00708f006d92006a9500679800649b00619e005ea1005ba40058a70055aa0052ad004fb0004bb40048b70045ba',
  '0042bd003fc0003cc30039c60036c90033cc0030cf002dd2002ad50027d80024db0021de001ee1001be40017e80014eb0011ee000ef1000bf40008f7',
  '0005fa0002fd0100ff0400ff0700ff0a00ff0d00ff1000ff1300ff1600ff1900ff1d00ff2000ff2300ff2600ff2900ff2c00ff2f00ff3200ff3500ff',
  '3800ff3b00ff3e00ff4100ff4400ff4700ff4a00ff4e00ff5100ff5400ff5700ff5a00ff5d00ff6000ff6300ff6600ff6900ff6c00ff6f00ff7200ff',
  '7500ff7800ff7b00ff7e00ff8200ff8500ff8800ff8b00ff8e00ff9100ff9400ff9700ff9a00ff9d00ffa000ffa300ffa600ffa900ffac00ffaf00ff',
  'b200ffb600ffb900ffbc00ffbf00ffc200ffc500ffc800ffcb00ffce00ffd100ffd400ffd700ffda00ffdd00ffe000ffe300ffe700ffea00ffed00ff',
  'f000fff300fff600fff900fffc00ffff00ffff03fcff06f9ff09f6ff0cf3ff0ff0ff12edff15eaff18e7ff1ce3ff1fe0ff22ddff25daff28d7ff2bd4',
  'ff2ed1ff31ceff34cbff37c8ff3ac5ff3dc2ff40bfff43bcff46b9ff49b6ff4cb3ff50afff53acff56a9ff59a6ff5ca3ff5fa0ff629dff659aff6897',
  'ff6b94ff6e91ff718eff748bff7788ff7a85ff7d82ff817eff847bff8778ff8a75ff8d72ff906fff936cff9669ff9966ff9c63ff9f60ffa25dffa55a',
  'ffa857ffab54ffae51ffb14effb54affb847ffbb44ffbe41ffc13effc43bffc738ffca35ffcd32ffd02fffd32cffd629ffd926ffdc23ffdf20ffe21d',
  'ffe51affe916ffec13ffef10fff20dfff50afff807fffb04fffe01fffd00fffa00fff700fff400fff100ffee00ffeb00ffe800ffe400ffe100ffde00',
  'ffdb00ffd800ffd500ffd200ffcf00ffcc00ffc900ffc600ffc300ffc000ffbd00ffba00ffb700ffb400ffb000ffad00ffaa00ffa700ffa400ffa100',
  'ff9e00ff9b00ff9800ff9500ff9200ff8f00ff8c00ff8900ff8600ff8300ff8000ff7c00ff7900ff7600ff7300ff7000ff6d00ff6a00ff6700ff6400',
  'ff6100ff5e00ff5b00ff5800ff5500ff5200ff4f00ff4b00ff4800ff4500ff4200ff3f00ff3c00ff3900ff3600ff3300ff3000ff2d00ff2a00ff2700',
  'ff2400ff2100ff1e00ff1b00ff1700ff1400ff1100ff0e00ff0b00ff0800ff0500ff0200fe0101fb0404f80707f50a0af20d0def1010ec1313e91616',
  'e61919e21d1ddf2020dc2323d92626d62929d32c2cd02f2fcd3232ca3535c73838c43b3bc13e3ebe4141bb4444b84747b54a4ab14e4eae5151ab5454',
  'a85757a55a5aa25d5d9f60609c6363996666966969936c6c906f6f8d72728a7575877878847b7b817e7e7d82827a8585778888748b8b718e8e6e9191',
  '6b9494689797659a9a629d9d5fa0a05ca3a359a6a656a9a953acac50afaf4db2b249b6b646b9b943bcbc40bfbf3dc2c23ac5c537c8c834cbcb31cece',
  '2ed1d12bd4d428d7d725dada22dddd1fe0e01ce3e318e7e715eaea12eded0ff0f00cf3f309f6f606f9f903fcfcffff00ffff06ffff0cffff12ffff18',
  'ffff1fffff25ffff2bffff31ffff37ffff3dffff43ffff49ffff50ffff56ffff5cffff62ffff68ffff6effff74ffff7affff81ffff87ffff8dffff93',
  'ffff99ffff9fffffa5ffffabffffb1ffffb8ffffbeffffc4ffffcaffffd0ffffd6ffffdcffffe2ffffe9ffffeffffff5fffffbfdfdfff7f7fff1f1ff',
  'ebebffe4e4ffdedeffd8d8ffd2d2ffccccffc6c6ffc0c0ffbabaffb4b4ffadadffa7a7ffa1a1ff9b9bff9595ff8f8fff8989ff8383ff7c7cff7676ff',
  '7070ff6a6aff6464ff5e5eff5858ff5252ff4b4bff4545ff3f3fff3939ff3333ff2d2dff2727ff2121ff1b1bff1414ff0e0eff0808ff0202ff0404ff',
  '0a0aff1010ff1616ff1d1dff2323ff2929ff2f2fff3535ff3b3bff4141ff4747ff4e4eff5454ff5a5aff6060ff6666ff6c6cff7272ff7878ff7e7eff',
  '8585ff8b8bff9191ff9797ff9d9dffa3a3ffa9a9ffafafffb6b6ffbcbcffc2c2ffc8c8ffceceffd4d4ffdadaffe0e0ffe7e7ffededfff3f3fff9f9ff',
  'fffffffff9f9fff3f3ffededffe7e7ffe0e0ffdadaffd4d4ffceceffc8c8ffc2c2ffbcbcffb6b6ffafafffa9a9ffa3a3ff9d9dff9797ff9191ff8b8b',
  'ff8585ff7e7eff7878ff7272ff6c6cff6666ff6060ff5a5aff5454ff4e4eff4747ff4141ff3b3bff3535ff2f2fff2929ff2323ff1d1dff1616ff1010',
  'ff0a0aff0404ff0202ff0808ff0e0eff1414ff1b1bff2121ff2727ff2d2dff3333ff3939ff3f3fff4545ff4b4bff5252ff5858ff5e5eff6464ff6a6a',
  'ff7070ff7676ff7c7cff8383ff8989ff8f8fff9595ff9b9bffa1a1ffa7a7ffadadffb4b4ffbabaffc0c0ffc6c6ffccccffd2d2ffd8d8ffdedeffe4e4',
  'ffebebfff1f1fff7f7fffdfdfbfffbf5fff5efffefe9ffe9e2ffe2dcffdcd6ffd6d0ffd0caffcac4ffc4beffbeb8ffb8b1ffb1abffaba5ffa59fff9f',
  '99ff9993ff938dff8d87ff8781ff817aff7a74ff746eff6e68ff6862ff625cff5c56ff5650ff5049ff4943ff433dff3d37ff3731ff312bff2b25ff25',
  '1fff1f18ff1812ff120cff0c06ff0600ff0006ff060cff0c12ff1218ff181fff1f25ff252bff2b31ff3137ff373dff3d43ff4349ff4950ff5056ff56',
  '5cff5c62ff6268ff686eff6e74ff747aff7a81ff8187ff878dff8d93ff9399ff999fff9fa5ffa5abffabb1ffb1b8ffb8beffbec4ffc4caffcad0ffd0',
  'd6ffd6dcffdce2ffe2e9ffe9efffeff5fff5fbfffbfffdfffff7fffff1ffffebffffe4ffffdeffffd8ffffd2ffffccffffc6ffffc0ffffbaffffb4ff',
  'ffadffffa7ffffa1ffff9bffff95ffff8fffff89ffff83ffff7cffff76ffff70ffff6affff64ffff5effff58ffff52ffff4bffff45ffff3fffff39ff',
  'ff33ffff2dffff27ffff21ffff1bffff14ffff0effff08ffff02ffff04ffff0affff10ffff16ffff1dffff23ffff29ffff2fffff35ffff3bffff41ff',
  'ff47ffff4effff54ffff5affff60ffff66ffff6cffff72ffff78ffff7effff85ffff8bffff91ffff97ffff9dffffa3ffffa9ffffafffffb6ffffbcff',
  'ffc2ffffc8ffffceffffd4ffffdaffffe0ffffe7ffffedfffff3fffff9fffffffff9fffff3ffffedffffe7ffffe0ffffdaffffd4ffffceffffc8ffff',
  'c2ffffbcffffb6ffffafffffa9ffffa3ffff9dffff97ffff91ffff8bffff85ffff7effff78ffff72ffff6cffff66ffff60ffff5affff54ffff4effff',
  '47ffff41ffff3bffff35ffff2fffff29ffff23ffff1dffff16ffff10ffff0affff04ffff02ffff08ffff0effff14ffff1bffff21ffff27ffff2dffff',
  '33ffff39ffff3fffff45ffff4bffff52ffff58ffff5effff64ffff6affff70ffff76ffff7cffff83ffff89ffff8fffff95ffff9bffffa1ffffa7ffff',
  'adffffb4ffffbaffffc0ffffc6ffffccffffd2ffffd8ffffdeffffe4ffffebfffff1fffff7fffffdfffffffffbfffff5ffffefffffe9ffffe2ffffdc',
  'ffffd6ffffd0ffffcaffffc4ffffbeffffb8ffffb1ffffabffffa5ffff9fffff99ffff93ffff8dffff87ffff81ffff7affff74ffff6effff68ffff62',
  'ffff5cffff56ffff50ffff49ffff43ffff3dffff37ffff31ffff2bffff25ffff1fffff18ffff12ffff0cffff06ffff00ffff06ffff0cffff12ffff18',
  'ffff1fffff25ffff2bffff31ffff37ffff3dffff43ffff49ffff50ffff56ffff5cffff62ffff68ffff6effff74ffff7affff81ffff87ffff8dffff93',
  'ffff99ffff9fffffa5ffffabffffb1ffffb8ffffbeffffc4ffffcaffffd0ffffd6ffffdcffffe2ffffe9ffffeffffff5fffffbfdfffdf7fff7f1fff1',
  'ebffebe4ffe4deffded8ffd8d2ffd2ccffccc6ffc6c0ffc0baffbab4ffb4adffada7ffa7a1ffa19bff9b95ff958fff8f89ff8983ff837cff7c76ff76',
  '70ff706aff6a64ff645eff5e58ff5852ff524bff4b45ff453fff3f39ff3933ff332dff2d27ff2721ff211bff1b14ff140eff0e08ff0802ff0204ff04',
  '0aff0a10ff1016ff161dff1d23ff2329ff292fff2f35ff353bff3b41ff4147ff474eff4e54ff545aff5a60ff6066ff666cff6c72ff7278ff787eff7e',
  '85ff858bff8b91ff9197ff979dff9da3ffa3a9ffa9afffafb6ffb6bcffbcc2ffc2c8ffc8ceffced4ffd4daffdae0ffe0e7ffe7edffedf3fff3f9fff9',
  'fffffff9f9fff3f3ffededffe7e7ffe0e0ffdadaffd4d4ffceceffc8c8ffc2c2ffbcbcffb6b6ffafafffa9a9ffa3a3ff9d9dff9797ff9191ff8b8bff',
  '8585ff7e7eff7878ff7272ff6c6cff6666ff6060ff5a5aff5454ff4e4eff4747ff4141ff3b3bff3535ff2f2fff2929ff2323ff1d1dff1616ff1010ff',
  '0a0aff0404ff0202ff0808ff0e0eff1414ff1b1bff2121ff2727ff2d2dff3333ff3939ff3f3fff4545ff4b4bff5252ff5858ff5e5eff6464ff6a6aff',
  '7070ff7676ff7c7cff8383ff8989ff8f8fff9595ff9b9bffa1a1ffa7a7ffadadffb4b4ffbabaffc0c0ffc6c6ffccccffd2d2ffd8d8ffdedeffe4e4ff',
  'ebebfff1f1fff7f7fffdfdfffffbfffff5ffffefffffe9ffffe2ffffdcffffd6ffffd0ffffcaffffc4ffffbeffffb8ffffb1ffffabffffa5ffff9fff',
  'ff99ffff93ffff8dffff87ffff81ffff7affff74ffff6effff68ffff62ffff5cffff56ffff50ffff49ffff43ffff3dffff37ffff31ffff2bffff25ff',
  'ff1fffff18ffff12ffff0cffff06ffff00ffff06ffff0cffff12ffff18ffff1fffff25ffff2bffff31ffff37ffff3dffff43ffff49ffff50ffff56ff',
  'ff5cffff62ffff68ffff6effff74ffff7affff81ffff87ffff8dffff93ffff99ffff9fffffa5ffffabffffb1ffffb8ffffbeffffc4ffffcaffffd0ff',
  'ffd6ffffdcffffe2ffffe9ffffeffffff5fffffbfffffffdfffff7fffff1ffffebffffe4ffffdeffffd8ffffd2ffffccffffc6ffffc0ffffbaffffb4',
  'ffffadffffa7ffffa1ffff9bffff95ffff8fffff89ffff83ffff7cffff76ffff70ffff6affff64ffff5effff58ffff52ffff4bffff45ffff3fffff39',
  'ffff33ffff2dffff27ffff21ffff1bffff14ffff0effff08ffff02ffff04ffff0affff10ffff16ffff1dffff23ffff29ffff2fffff35ffff3bffff41',
  'ffff47ffff4effff54ffff5affff60ffff66ffff6cffff72ffff78ffff7effff85ffff8bffff91ffff97ffff9dffffa3ffffa9ffffafffffb6ffffbc',
  'ffffc2ffffc8ffffceffffd4ffffdaffffe0ffffe7ffffedfffff3fffff9fffffffff9f9fff3f3ffededffe7e7ffe0e0ffdadaffd4d4ffceceffc8c8',
  'ffc2c2ffbcbcffb6b6ffafafffa9a9ffa3a3ff9d9dff9797ff9191ff8b8bff8585ff7e7eff7878ff7272ff6c6cff6666ff6060ff5a5aff5454ff4e4e',
  'ff4747ff4141ff3b3bff3535ff2f2fff2929ff2323ff1d1dff1616ff1010ff0a0aff0404ff0202ff0808ff0e0eff1414ff1b1bff2121ff2727ff2d2d',
  'ff3333ff3939ff3f3fff4545ff4b4bff5252ff5858ff5e5eff6464ff6a6aff7070ff7676ff7c7cff8383ff8989ff8f8fff9595ff9b9bffa1a1ffa7a7',
  'ffadadffb4b4ffbabaffc0c0ffc6c6ffccccffd2d2ffd8d8ffdedeffe4e4ffebebfff1f1fff7f7fffdfdfbfffff5ffffefffffe9ffffe2ffffdcffff',
  'd6ffffd0ffffcaffffc4ffffbeffffb8ffffb1ffffabffffa5ffff9fffff99ffff93ffff8dffff87ffff81ffff7affff74ffff6effff68ffff62ffff',
  '5cffff56ffff50ffff49ffff43ffff3dffff37ffff31ffff2bffff25ffff1fffff18ffff12ffff0cffff06ffff1a1a99000000030303050505080808',
  '0a0a0a0d0d0d0f0f0f1212121515151717171a1a1a1c1c1c1f1f1f2121212424242727272929292c2c2c2e2e2e3131313434343636363939393b3b3b',
  '3e3e3e4040404343434646464848484b4b4b4d4d4d5050505252525555555858585a5a5a5d5d5d5f5f5f6262626464646767676a6a6a6c6c6c6f6f6f',
  '7171717474747676767979797c7c7c7e7e7e8181818383838686868989898b8b8b8e8e8e9090909393939595959898989b9b9b9d9d9da0a0a0a2a2a2',
  'a5a5a5a7a7a7aaaaaaadadadafafafb2b2b2b4b4b4b7b7b7b9b9b9bcbcbcbfbfbfc1c1c1c4c4c4c6c6c6c9c9c9cbcbcbcececed1d1d1d3d3d3d6d6d6',
  'd8d8d8dbdbdbdededee0e0e0e3e3e3e5e5e5e8e8e8eaeaeaedededf0f0f0f2f2f2f5f5f5f7f7f7fafafafcfcfcffffffff00fffe00fffc00fffb00ff',
  'f900fff800fff600fff500fff400fff200fff100ffef00ffee00ffec00ffeb00ffea00ffe800ffe700ffe500ffe400ffe200ffe100ffe000ffde00ff',
  'dd00ffdb00ffda00ffd800ffd700ffd600ffd400ffd300ffd100ffd000ffce00ffcd00ffcb00ffc900ffc700ffc500ffc300ffc100ffbf00ffbc00ff',
  'ba00ffb800ffb600ffb400ffb200ffb000ffad00ffab00ffa900ffa700ffa500ffa300ffa100ff9e00ff9c00ff9a00ff9800ff9600ff9400ff9200ff',
  '8f00ff8d00ff8b00ff8900ff8700ff8500ff8300ff8000ff7d00ff7a00ff7600ff7300ff6f00ff6c00ff6800ff6400ff6100ff5d00ff5a00ff5600ff',
  '5300ff4f00ff4b00ff4800ff4400ff4100ff3d00ff3a00ff3600ff3200ff2f00ff2b00ff2800ff2400ff2100ff1d00ff1a00ff1600ff1200ff0f00ff',
  '0b00ff0800ff0400ff0100ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff',
  '0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff',
  '0002ff0003ff0004ff0006ff0007ff0009ff000aff000cff000dff000eff0010ff0011ff0013ff0014ff0016ff0017ff0018ff001aff001bff001dff',
  '001eff0020ff0021ff0022ff0024ff0025ff0027ff0028ff002aff002bff002cff002eff002fff0031ff0032ff0034ff0036ff0038ff003aff003cff',
  '003fff0041ff0043ff0045ff0047ff0049ff004bff004eff0050ff0052ff0054ff0056ff0058ff005aff005dff005fff0061ff0063ff0065ff0067ff',
  '0069ff006cff006eff0070ff0072ff0074ff0076ff0078ff007bff007dff007fff0081ff0083ff0085ff0087ff008aff008cff008eff0090ff0092ff',
  '0094ff0096ff0099ff009bff009dff009fff00a1ff00a3ff00a5ff00a8ff00aaff00acff00aeff00b0ff00b2ff00b4ff00b7ff00b9ff00bbff00bdff',
  '00bfff00c1ff00c3ff00c6ff00c8ff00caff00ccff00cdff00cfff00d0ff00d2ff00d3ff00d5ff00d6ff00d7ff00d9ff00daff00dcff00ddff00dfff',
  '00e0ff00e1ff00e3ff00e4ff00e6ff00e7ff00e9ff00eaff00ebff00edff00eeff00f0ff00f1ff00f3ff00f4ff00f5ff00f7ff00f8ff00faff00fbff',
  '00fdff00feff00ffff00fffd00fffc00fffa00fff900fff700fff600fff500fff300fff200fff000ffef00ffed00ffec00ffeb00ffe900ffe800ffe6',
  '00ffe500ffe300ffe200ffe100ffdf00ffde00ffdc00ffdb00ffd900ffd800ffd700ffd500ffd400ffd200ffd100ffcf00ffce00ffcd00ffcb00ffc9',
  '00ffc600ffc400ffc200ffc000ffbe00ffbc00ffba00ffb700ffb500ffb300ffb100ffaf00ffad00ffab00ffa900ffa600ffa400ffa200ffa000ff9e',
  '00ff9c00ff9a00ff9700ff9500ff9300ff9100ff8f00ff8d00ff8b00ff8800ff8600ff8400ff8200ff8000ff7e00ff7c00ff7900ff7700ff7500ff73',
  '00ff7100ff6f00ff6d00ff6a00ff6800ff6600ff6400ff6200ff6000ff5e00ff5b00ff5900ff5700ff5500ff5300ff5100ff4f00ff4c00ff4a00ff48',
  '00ff4600ff4400ff4200ff4000ff3d00ff3b00ff3900ff3700ff3500ff3300ff3100ff3000ff2f00ff2d00ff2c00ff2a00ff2900ff2700ff2600ff25',
  '00ff2300ff2200ff2000ff1f00ff1d00ff1c00ff1b00ff1900ff1800ff1600ff1500ff1300ff1200ff1100ff0f00ff0e00ff0c00ff0b00ff0900ff08',
  '00ff0700ff0500ff0400ff0200ff0101ff0002ff0003ff0005ff0006ff0008ff0009ff000bff000cff000dff000fff0010ff0012ff0013ff0015ff00',
  '16ff0017ff0019ff001aff001cff001dff001fff0020ff0021ff0023ff0024ff0026ff0027ff0029ff002aff002bff002dff002eff0030ff0031ff00',
  '33ff0035ff0037ff0039ff003bff003dff003fff0041ff0044ff0046ff0048ff004aff004cff004eff0050ff0053ff0055ff0057ff0059ff005bff00',
  '5dff005fff0062ff0064ff0066ff0068ff006aff006cff006eff0071ff0073ff0075ff0077ff0079ff007bff007dff007fff0082ff0084ff0086ff00',
  '88ff008aff008cff008eff0091ff0093ff0095ff0097ff0099ff009bff009dff00a0ff00a2ff00a4ff00a6ff00a8ff00aaff00acff00afff00b1ff00',
  'b3ff00b5ff00b7ff00b9ff00bbff00beff00c0ff00c2ff00c4ff00c6ff00c8ff00caff00ccff00ceff00cfff00d1ff00d2ff00d4ff00d5ff00d6ff00',
  'd8ff00d9ff00dbff00dcff00deff00dfff00e0ff00e2ff00e3ff00e5ff00e6ff00e8ff00e9ff00eaff00ecff00edff00efff00f0ff00f2ff00f3ff00',
  'f4ff00f6ff00f7ff00f9ff00faff00fcff00fdff00feff00ffff00fffe00fffd00fffc00fffc00fffb00fffa00fffa00fff900fff800fff700fff700',
  'fff600fff500fff500fff400fff300fff200fff200fff100fff000fff000ffef00ffee00ffed00ffed00ffec00ffeb00ffeb00ffea00ffe900ffe800',
  'ffe800ffe700ffe600ffe600ffe500ffe400ffe200ffe100ffe000ffdf00ffde00ffdd00ffdc00ffdb00ffda00ffd900ffd800ffd700ffd600ffd500',
  'ffd300ffd200ffd100ffd000ffcf00ffce00ffcd00ffcc00ffcb00ffca00ffc900ffc800ffc700ffc600ffc400ffc300ffc200ffc100ffc000ffbf00',
  'ffbe00ffbd00ffbc00ffbb00ffba00ffb900ffb800ffb700ffb500ffb400ffb300ffb200ffb100ffb000ffaf00ffae00ffad00ffac00ffab00ffaa00',
  'ffa900ffa800ffa600ffa500ffa400ffa300ffa200ffa100ffa000ff9f00ff9e00ff9d00ff9c00ff9b00ff9a00ff9900ff9800ff9700ff9700ff9600',
  'ff9500ff9400ff9400ff9300ff9200ff9200ff9100ff9000ff8f00ff8f00ff8e00ff8d00ff8d00ff8c00ff8b00ff8a00ff8a00ff8900ff8800ff8800',
  'ff8700ff8600ff8500ff8500ff8400ff8300ff8300ff8200ff8100ff8000ff8000ff7f00ff7e00ff7e00ff7d00ff7c00ff7b00ff7b00ff7a00ff7900',
  'ff7900ff7800ff7700ff7600ff7600ff7500ff7400ff7400ff7300ff7200ff7100ff7100ff7000ff6f00ff6f00ff6e00ff6d00ff6c00ff6c00ff6b00',
  'ff6a00ff6a00ff6900ff6800ff6700ff6700ff6600ff6500ff6500ff6400ff6300ff6200ff6200ff6100ff6000ff6000ff5f00ff5e00ff5d00ff5d00',
  'ff5c00ff5b00ff5b00ff5a00ff5900ff5800ff5800ff5700ff5600ff5600ff5500ff5400ff5300ff5300ff5200ff5100ff5100ff5000ff4f00ff4e00',
  'ff4e00ff4d00ff4c00ff4c00ff4b00ff4a00ff4900ff4900ff4800ff4700ff4700ff4600ff4500ff4400ff4400ff4300ff4200ff4200ff4100ff4000',
  'ff3f00ff3f00ff3e00ff3d00ff3d00ff3c00ff3b00ff3a00ff3a00ff3900ff3800ff3800ff3700ff3600ff3500ff3500ff3400ff3300ff3200ff3100',
  'ff2f00ff2e00ff2c00ff2b00ff2a00ff2800ff2700ff2500ff2400ff2200ff2100ff2000ff1e00ff1d00ff1b00ff1a00ff1800ff1700ff1600ff1400',
  'ff1300ff1100ff1000ff0e00ff0d00ff0c00ff0a00ff0900ff0700ff0600ff0400ff0300ff0200ff0000ff0000ff0000ff0000ff0000ff0000ff0000',
  'ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000',
  'ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0000ff0001ff0004ff0008ff000bff000fff0012ff0016ff0019ff001dff0021ff0024',
  'ff0028ff002bff002fff0032ff0036ff003aff003dff0041ff0044ff0048ff004bff004fff0053ff0056ff005aff005dff0061ff0064ff0068ff006c',
  'ff006fff0073ff0076ff007aff007dff0080ff0083ff0085ff0087ff0089ff008bff008dff008fff0092ff0094ff0096ff0098ff009aff009cff009e',
  'ff00a1ff00a3ff00a5ff00a7ff00a9ff00abff00adff00b0ff00b2ff00b4ff00b6ff00b8ff00baff00bcff00bfff00c1ff00c3ff00c5ff00c7ff00c9',
  'ff00cbff00cdff00ceff00d0ff00d1ff00d3ff00d4ff00d6ff00d7ff00d8ff00daff00dbff00ddff00deff00e0ff00e1ff00e2ff00e4ff00e5ff00e7',
  'ff00e8ff00eaff00ebff00ecff00eeff00efff00f1ff00f2ff00f4ff00f5ff00f6ff00f8ff00f9ff00fbff00fcff00feffff8080ffffff8080a6e5a6',
  '99991a991a991a9999bfbfffffcc80ccffff66b2b285bf00b24d66b88c4d8cb2668c4099b28080ff6b6bffbfde40ffbfbfff403380ccd9d9ffd93380',
  'ba8c85d9ffffcc80ffc2ff00ffb5b5b3ffffb3e3f5ab5cf28aff00bfa6a6f0c8a0ff80001ff01f80d1e38f40d43dff00e6e6e6bfc2c7a6a6ab8a99c7',
  '9c7ac7e06633f090a050d050c880337d80b0c28f8f668f8fbd80e3ffa100a629295cb8d1702eb000ff0094ffff94e0e073c2c954b5b53b9e9e248f8f',
  '0a7d8c006985c0c0c0ffd98fa675736680809e63b5d47a00940094429eb057178f00c90070d4ffffffc7d9ffc7c7ffc7a3ffc78fffc761ffc745ffc7',
  '30ffc71fffc700ff9c00e67500d45200bf3800ab244dc2ff4da6ff2194d6267dab266696175487d0d0e0ffd123b8b8d0a6544d5759619e4fb5ab5c00',
  '754f45428296420066007d0070abfa00baff00a1ff008fff0080ff006bff545cf2785ce38a4fe3a136d4b31fd4b31fbab30da6bd0d87c70066cc0059',
  'd1004fd90045e00038e6002eeb0026e5e5e5808080e5e5e5',
].join('');

const asList = value => Array.isArray(value) ? value : [];
const setting = (list, id) => asList(list).find(entry => Array.isArray(entry) && entry[0] === id)?.[2];
const isVector = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const repTypes = [
  [1 << 5, 'cartoon', 236],
  [1, 'licorice', 376],
  [1 << 7, 'line', 526],
  [(1 << 1) | (1 << 4), 'spacefill', 173],
];
const supportedReps = repTypes.reduce((mask, [flag]) => mask | flag, 0);
const rgb = channels => channels.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255)
  .toString(16).padStart(2, '0')).join('');

function colorReader(session) {
  const custom = new Map();
  for (const entry of asList(session.colors)) {
    if (Array.isArray(entry) && Number.isInteger(entry[1]) && isVector(entry[2], 3)) {
      custom.set(entry[1], rgb(entry[4] && isVector(entry[5], 3) ? entry[5] : entry[2]));
    }
  }
  return value => {
    if (isVector(value, 3)) return rgb(value);
    if (!Number.isInteger(value)) return null;
    if (custom.has(value)) return custom.get(value);
    if ((value & 0xc0000000) === 0x40000000) return (value & 0xffffff).toString(16).padStart(6, '0');
    if (value >= 0 && value < BUILTIN_COLORS.length / 6) return BUILTIN_COLORS.slice(value * 6, value * 6 + 6);
    return null;
  };
}

function cameraView(view, settings) {
  if (!isVector(view, 25) && !isVector(view, 18)) return {};
  // A saved view has a column-major 4×4 matrix. get_view's compact form uses 3×3.
  const saved = view.length === 25;
  const r = saved ? [view[0], view[1], view[2], view[4], view[5], view[6], view[8], view[9], view[10]] : view.slice(0, 9);
  const [x, y, z, ox, oy, oz, , , projection] = view.slice(saved ? 16 : 9);
  if (z >= 0 || [0, 3, 6].some(i => Math.abs(Math.hypot(...r.slice(i, i + 3)) - 1) > 0.02)) return {};
  const orthographic = projection > 0;
  const fov = Math.abs(projection) > 1 ? Math.abs(projection) : setting(settings, 152) || 20;
  // ShikaMol uses a 20° vertical field of view. Match the scale at the rotation origin.
  const distance = -z * Math.tan(Math.min(160, fov) * Math.PI / 360) / Math.tan(Math.PI / 18);
  return {
    cam: orthographic ? 'orthographic' : 'perspective',
    orientation: [
      r[0] * distance, r[1] * distance, r[2] * distance, 0,
      r[3] * distance, r[4] * distance, r[5] * distance, 0,
      r[6] * distance, r[7] * distance, r[8] * distance, 0,
      r[0] * x + r[1] * y - ox, r[3] * x + r[4] * y - oy, r[6] * x + r[7] * y - oz, 1,
    ],
  };
}

function coordArray(value, count, integer) {
  if (Array.isArray(value) && value.length === count) return value;
  if (typeof value === 'string') value = Uint8Array.from(value, c => c.charCodeAt(0));
  if (!(value instanceof Uint8Array) || value.byteLength !== count * 4) throw Error('Unsupported coordinate array');
  const data = new DataView(value.buffer, value.byteOffset, value.byteLength);
  return Array.from({length: count}, (_, i) => integer ? data.getInt32(i * 4, true) : data.getFloat32(i * 4, true));
}

function tttPoint(t, [x, y, z]) {
  const a = x + t[12], b = y + t[13], c = z + t[14];
  return [t[0] * a + t[1] * b + t[2] * c + t[3], t[4] * a + t[5] * b + t[6] * c + t[7],
    t[8] * a + t[9] * b + t[10] * c + t[11]];
}

function statePoint(m, [x, y, z]) {
  return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7],
    m[8] * x + m[9] * y + m[10] * z + m[11]];
}

function cifToken(v, empty = '.') {
  if (typeof v !== 'string' || !v) return empty;
  if (v.length > 80 || /[\u0000-\u001f]/.test(v)) throw Error('Invalid atom identifier');
  if (/^[a-z0-9][a-z0-9_+*'’-]*$/i.test(v) && !/^(data_|save_|loop_|stop_|global_)/i.test(v)) return v;
  if (!v.includes('"')) return '"' + v + '"';
  if (!v.includes("'")) return "'" + v + "'";
  throw Error('Unsupported atom identifier');
}

const atomFields = [
  'group_PDB', 'id', 'type_symbol', 'label_atom_id', 'label_alt_id', 'label_comp_id',
  'label_asym_id', 'auth_asym_id', 'label_entity_id', 'label_seq_id', 'auth_seq_id', 'pdbx_PDB_ins_code',
  'Cartn_x', 'Cartn_y', 'Cartn_z', 'occupancy', 'B_iso_or_equiv', 'pdbx_PDB_model_num',
];
const atomHeader = 'loop_\n' + atomFields.map(field => '_atom_site.' + field).join('\n') + '\n';

function convertMolecule(entry, session, groups, color, limits) {
  const data = asList(entry[5]), object = asList(data[0]), states = asList(data[4]), atoms = asList(data[7]);
  if (Number.isInteger(atoms[0])) throw Error('Packed atom data. In PyMOL, run set pse_binary_dump, off and save a new .pse');
  if (!Number.isInteger(data[3]) || !data[3] || atoms.length !== data[3]) throw Error('Invalid molecule atom table');
  const stateNumber = setting(object[8], 193) || setting(session.settings, 193) || 1;
  const selected = states[Math.max(0, Math.trunc(stateNumber) - 1)];
  // Static objects remain visible when the global frame changes.
  const state = selected || (states.length === 1 ? states[0] : states.find(Array.isArray));
  if (!Array.isArray(state) || !Number.isSafeInteger(state[0]) || state[0] < 1) throw Error('Invalid coordinate state');
  const count = state[0];
  limits.atoms += count;
  if (limits.atoms > MAX_ATOMS) throw Error('Session exceeds the 250,000 atom limit');
  const coords = coordArray(state[2], count * 3, false);
  const indices = coordArray(state[3], count, true);
  const matrix = state[6]?.[0], ttt = object[7] ? object[11] : null;
  if ((matrix && !isVector(matrix, 16)) || (ttt && !isVector(ttt, 16))) throw Error('Invalid object transform');
  const settings = state[7], overrides = repTypes.map(([, , id]) =>
    color(setting(settings, id) ?? setting(object[8], id) ?? setting(session.settings, id)));
  const rows = [], atomColors = [], repAtoms = repTypes.map(() => []);
  const residueTypes = new Map(), chainIDs = new Map(), entityTypes = new Map();
  let unsupported = false;
  const used = new Set();
  // PyMOL coordinate order may differ from the atom table. Emit the original atom order.
  for (let i = 0; i < count; i++) {
    const atomIndex = indices[i];
    if (!Number.isInteger(atomIndex) || atomIndex < 0 || atomIndex >= atoms.length || used.has(atomIndex)) {
      throw Error('Invalid atom index');
    }
    used.add(atomIndex);
  }
  const ordered = Array.from(indices.keys()).sort((a, b) => indices[a] - indices[b]);
  for (const i of ordered) {
    const atom = atoms[indices[i]];
    if (!Array.isArray(atom) || atom.length < 22 || !Number.isInteger(atom[0])) throw Error('Invalid atom data');
    let pos = [coords[3 * i], coords[3 * i + 1], coords[3 * i + 2]];
    if (!pos.every(Number.isFinite)) throw Error('Invalid atom coordinates');
    if (matrix) pos = statePoint(matrix, pos);
    if (ttt) pos = tttPoint(ttt, pos);
    if (!pos.every(Number.isFinite)) throw Error('Invalid transformed coordinates');
    const serial = rows.length, chain = cifToken(atom[1], '?');
    const resname = cifToken(atom[5], 'UNK'), flags = atom[24] | 0;
    const chemicalType = flags & 0x40 ? 'L-PEPTIDE LINKING'
      : flags & 0x80 ? (/^D[A-Z]/.test(atom[5]) ? 'DNA LINKING' : 'RNA LINKING') : 'NON-POLYMER';
    if (!residueTypes.has(resname) || chemicalType !== 'NON-POLYMER') residueTypes.set(resname, chemicalType);
    const entityType = flags & 0xc0 ? 'polymer' : flags & 0x10000000 ? 'water' : 'non-polymer';
    if (!entityTypes.has(entityType)) entityTypes.set(entityType, entityTypes.size + 1);
    const chainKey = JSON.stringify([atom[4], chain, entityType]);
    if (!chainIDs.has(chainKey)) chainIDs.set(chainKey, 'C' + (chainIDs.size + 1));
    const resi = typeof atom[3] === 'string' ? atom[3].replace(/^-?\d+/, '') : '';
    rows.push([
      atom[19] ? 'HETATM' : 'ATOM', serial + 1, cifToken(atom[7], 'X'), cifToken(atom[6], 'X'),
      cifToken(atom[2]), resname, chainIDs.get(chainKey), chain, entityTypes.get(entityType), atom[0], atom[0], cifToken(resi, '?'),
      ...pos.map(v => v.toFixed(5)), Number.isFinite(atom[15]) ? atom[15] : 1, Number.isFinite(atom[14]) ? atom[14] : 0, 1,
    ].join(' '));
    atomColors.push(color(atom[21]) || color(object[2]) || 'ffffff');
    const mask = Array.isArray(atom[20])
      ? atom[20].reduce((bits, on, bit) => on ? bits | (1 << bit) : bits, 0) : atom[20] | 0;
    if (mask & ~supportedReps) unsupported = true;
    repTypes.forEach(([flag], j) => { if (mask & flag) repAtoms[j].push(serial); });
  }
  const baseColors = atomColors.join('');
  const extras = [];
  repTypes.forEach(([, t], j) => {
    const ids = repAtoms[j];
    if (!ids.length) return;
    extras.push({
      s: ids.length === rows.length ? 'all' : '@' + ids.join(','),
      t, col: '#' + (overrides[j] || atomColors[ids[0]]), elem: false,
      atomColors: overrides[j] ? overrides[j].repeat(rows.length) : baseColors,
    });
  });
  let visible = Boolean(entry[2]);
  const seen = new Set();
  for (let parent = groups.get(entry[6]); visible && parent && !seen.has(parent); parent = groups.get(parent[6])) {
    seen.add(parent);
    visible = Boolean(parent[2]);
  }
  const name = typeof entry[0] === 'string' ? entry[0].slice(0, 255) : 'PyMOL';
  const chemicals = 'loop_\n_chem_comp.id\n_chem_comp.type\n'
    + [...residueTypes].map(([name, type]) => name + ' "' + type + '"').join('\n');
  const entities = 'loop_\n_entity.id\n_entity.type\n_entity.pdbx_description\n'
    + [...entityTypes].map(([type, id]) => id + ' ' + type + ' ?').join('\n');
  return {
    name, text: 'data_pymol\n#\n' + chemicals + '\n#\n' + entities + '\n#\n' + atomHeader + rows.join('\n') + '\n#\n', visible,
    extras, unsupported: unsupported || states.length > 1,
  };
}

async function convertFile(file) {
  if (file.size > MAX_SESSION_BYTES) throw Error('Session exceeds the 48 MiB limit');
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await decompress(bytes, 'gzip');
  let session = readPickle(bytes);
  if (typeof session === 'string') session = Uint8Array.from(session, c => c.charCodeAt(0));
  if (session instanceof Uint8Array) session = readPickle(await decompress(session, 'deflate'));
  if (!session || !Array.isArray(session.names)) throw Error('No PyMOL session object table');
  const names = session.names.filter(e => Array.isArray(e) && e[1] === 0);
  const molecules = names.filter(e => e[4] === 1);
  if (!molecules.length) throw Error('No molecular structures in the session');
  const groups = new Map(names.filter(e => e[4] === 12).map(e => [e[0], e]));
  const readColor = colorReader(session);
  const limits = {atoms: 0};
  const structures = molecules.map(e => convertMolecule(e, session, groups, readColor, limits));
  const view = cameraView(session.view, session.settings);
  const background = readColor(setting(session.settings, 6));
  if (background) view.bg = '#' + background;
  return {structures, view, partial: names.some(e => e[4] !== 1 && e[4] !== 12) || structures.some(e => e.unsupported)};
}

self.onmessage = async ({data}) => {
  try { self.postMessage({result: await convertFile(data)}); }
  catch (error) { self.postMessage({error: error.message}); }
};
