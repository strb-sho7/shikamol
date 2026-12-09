// The tutorial page (../index.html), written from what slides.js recorded in page mode,
// so the page and the slides always say the same thing.
const fs = require('fs'); const LIB = require('./lib.js');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const APP = 'https://strb-sho7.github.io/shikamol/';
const TXT = {
  ja: { title: 'ShikaMol 入門　基礎編', lead: 'ブラウザで構造を見る・選ぶ・図にする', ex: '題材：PDB 7DA2（ニワトリ FANCM–MHF 複合体，X 線結晶構造，分解能 2.79 Å）',
    open: 'ShikaMol で 7DA2 を開く', how: '番号つきの丸は，画面の同じ番号の場所を指します。ShikaMol を別のタブで開き，同じ操作をしながら読み進めてください。',
    toc: '目次', dl: '配布資料', dlLead: '授業や復習で使えるファイルです。', slides: 'スライド（PowerPoint）', hand: 'ハンドアウト（PDF，A4 4 ページ）',
    handNote: '早見表，やりたいこと → どこを押すか，演習シート', slidesNote: '20 枚。このページと同じ内容', other: 'English',
    foot: 'この資料は ShikaMol の画面を自動で撮影して作っています。画面が変わったときは <code>tutorial/tools/</code> のスクリプトで作り直せます。', top: '先頭へ', fig: '画面：' },
  en: { title: 'ShikaMol basics', lead: 'View, select and make figures of structures in the browser', ex: 'Example: PDB 7DA2 (chicken FANCM–MHF complex, X-ray crystal structure, 2.79 Å resolution)',
    open: 'Open 7DA2 in ShikaMol', how: 'A numbered circle marks the place with the same number in the text. Open ShikaMol in another tab and follow along.',
    toc: 'Contents', dl: 'Files to hand out', dlLead: 'For classes and for going over it again.', slides: 'Slides (PowerPoint)', hand: 'Handout (PDF, 4 pages A4)',
    handNote: 'Quick reference, what I want to do → where to press, exercise sheet', slidesNote: '20 slides, the same content as this page', other: '日本語',
    foot: 'These materials are made from screenshots of ShikaMol taken automatically. When the screen changes, the scripts in <code>tutorial/tools/</code> make them again.', top: 'Top', fig: 'Screen: ' }
};
const runs = a => typeof a === 'string' ? [{ text: a, options: {} }] : a;
const num = (m, cls = '') => `<b class="mk ${cls}" style="background:#${m.color}">${m.n}</b>`;

function slideHtml(s, id, L) {
  let title = '', img = null, pend = null, sw = null; const frames = [], marks = [], blocks = [];
  for (const it of s.items) {
    const o = it.f === 'addImage' ? it.a : (it.b || {}); const name = o.objectName || '';
    if (it.f === 'addImage') { if (o.crop) img = o; continue; }
    if (it.f === 'addNotes') continue;
    if (it.f === 'addTable') { blocks.push({ k: 'table', rows: it.a }); continue; }
    if (it.f === 'addShape') {
      if (name.startsWith('frame-')) frames.push(o);
      else if (name.startsWith('mark-')) { const m = { n: name.slice(5), color: o.fill.color, x: o.x + o.w / 2, y: o.y + o.h / 2 }; if (o.w === 0.36) marks.push(m); else pend = m; }
      else if (name.startsWith('swatch-')) sw = o.fill.color;
      continue;
    }
    if (o.placeholder === 'title') { title = it.a; continue; }
    if (name.startsWith('mark-text')) continue;
    const r = runs(it.a), bold = !!(r[0].options && r[0].options.bold) || !!o.bold;
    if (name === 'note') blocks.push({ k: 'note', t: r.map(x => x.text).join('') });
    else if (sw) { blocks.push({ k: 'sw', c: sw, t: r[0].text }); sw = null; }
    else if (name.startsWith('step-') || bold) { blocks.push({ k: 'step', m: pend, t: r[0].text, d: r.slice(1).map(x => x.text).join(' ') }); pend = null; }
    else { const last = blocks[blocks.length - 1]; if (last && last.k === 'step' && !last.d && last.m) last.d = r[0].text; else blocks.push({ k: 'p', t: r.map(x => x.text).join(' ') }); }
  }
  const pc = v => (v * 100).toFixed(2) + '%';
  let fig = '';
  if (img) {
    const ov = frames.map(f => `<i class="fr" style="left:${pc((f.x - img.x) / img.w)};top:${pc((f.y - img.y) / img.h)};width:${pc(f.w / img.w)};height:${pc(f.h / img.h)};border-color:#${f.line.color}"></i>`).join('') +
      marks.map(m => `<b class="mk on" style="left:${pc((m.x - img.x) / img.w)};top:${pc((m.y - img.y) / img.h)};background:#${m.color}">${m.n}</b>`).join('');
    fig = `<figure style="max-width:${Math.round(img.cropW * 1.5)}px"><div class="shot" style="aspect-ratio:${img.w.toFixed(3)}/${img.h.toFixed(3)}"><img src="img/${img.crop}.webp" alt="${esc(L.fig + title)}" loading="lazy">${ov}</div></figure>`;
  }
  let body = '', open = false; const close = () => { if (open) { body += '</ol>'; open = false; } };
  for (const b of blocks) {
    if (b.k === 'step') { if (!open) { body += '<ol class="steps">'; open = true; } body += `<li>${b.m ? num(b.m) : '<b class="mk none"></b>'}<div><strong>${esc(b.t)}</strong>${b.d ? `<span>${esc(b.d)}</span>` : ''}</div></li>`; continue; }
    close();
    if (b.k === 'note') body += `<p class="note">${esc(b.t)}</p>`;
    else if (b.k === 'sw') body += `<p class="sw"><i style="background:#${b.c}"></i>${esc(b.t)}</p>`;
    else if (b.k === 'p') body += `<p>${esc(b.t)}</p>`;
    else if (b.k === 'table') body += '<table>' + b.rows.map((r, i) => '<tr>' + r.map((c, j) => i === 0 ? `<th>${esc(c.text)}</th>` : `<td>${esc(c.text)}</td>`).join('') + '</tr>').join('') + '</table>';
  }
  close();
  const wide = img && img.w / img.h > 3;
  return { title, html: `<article id="${id}" class="${wide ? 'stack' : ''}"><h3>${esc(title)}</h3><div class="row">${fig}<div class="body">${body}</div></div></article>` };
}

function langHtml(lang) {
  const L = TXT[lang], slides = JSON.parse(fs.readFileSync(LIB.S + '/page_' + lang + '.json', 'utf8'));
  // The title, goals, "before you start" and summary slides are replaced by the page's own header and file list.
  const use = slides.slice(3, slides.length - 1); let sec = '', out = '', toc = '';
  use.forEach((s, i) => {
    const r = slideHtml(s, lang + '-' + (i + 1), L);
    if (s.section !== sec) { sec = s.section; out += `<h2>${esc(sec)}</h2>`; toc += `${toc ? '</ol>' : ''}<p>${esc(sec)}</p><ol>`; }
    out += r.html; toc += `<li><a href="#${lang}-${i + 1}">${esc(r.title)}</a></li>`;
  });
  toc += '</ol>';
  const f = (name, label, note) => `<a class="file" href="files/${name}" download><strong>${label}</strong><span>${note}</span></a>`;
  return `<div class="lang" lang="${lang}" data-l="${lang}">
<header><div class="hd"><p class="kicker">ShikaMol tutorial</p><h1>${L.title}</h1><p class="lead">${L.lead}</p><p class="ex">${L.ex}</p>
<p class="acts"><a class="btn" href="${APP}?pdb=7DA2" target="_blank" rel="noopener">${L.open} ↗</a><button class="btn ghost" data-set="${lang === 'ja' ? 'en' : 'ja'}">${L.other}</button></p></div>
<img class="hero" src="img/${lang}_ov_0.webp" alt="7DA2"></header>
<main><p class="how">${L.how}</p>
<nav><h2>${L.toc}</h2><div class="toc">${toc}</div></nav>
${out}
<h2 id="${lang}-files">${L.dl}</h2><p>${L.dlLead}</p>
<div class="files">${f('shikamol-basics-handout-' + lang + '.pdf', L.hand, L.handNote)}${f('shikamol-basics-slides-' + lang + '.pptx', L.slides, L.slidesNote)}</div>
<p class="foot">${L.foot}　<a href="#top">${L.top} ↑</a></p></main></div>`;
}

const css = `:root{--ink:#1B262C;--deep:#14323A;--soft:#EEF3F2;--mint:#D5E8E5;--or:#E8872B;--mute:#5B6C73;color-scheme:light}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI","Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans JP",sans-serif;color:var(--ink);background:#fff;line-height:1.7;font-size:16px}
.lang{display:none}html[data-l=ja] .lang[data-l=ja],html[data-l=en] .lang[data-l=en]{display:block}
header{background:var(--deep);color:#fff;display:flex;gap:32px;align-items:center;justify-content:center;padding:40px 24px;flex-wrap:wrap}
.hd{max-width:560px}.kicker{margin:0;color:#F6D9B8;font-size:14px;letter-spacing:.08em}h1{margin:4px 0 8px;font-size:40px;line-height:1.2}.lead{margin:0 0 12px;font-size:19px;color:#F6D9B8}.ex{margin:0 0 20px;font-size:15px}
.hero{width:300px;max-width:80vw;border-radius:10px}.acts{display:flex;gap:10px;flex-wrap:wrap;margin:0}
.btn{display:inline-block;background:var(--or);color:#fff;font:inherit;font-weight:700;text-decoration:none;border:2px solid var(--or);border-radius:8px;padding:8px 16px;cursor:pointer}.btn.ghost{background:none;border-color:#F6D9B8;color:#F6D9B8;font-weight:400}
main{max-width:1120px;margin:0 auto;padding:24px 20px 60px}.how{background:var(--soft);border-radius:8px;padding:12px 16px;margin:0 0 24px}
nav h2{margin-top:0}.toc{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:4px 28px}.toc p{margin:8px 0 0;font-weight:700;color:var(--deep);grid-column:1/-1}.toc ol{margin:0;padding-left:22px;grid-column:1/-1;columns:3 220px;column-gap:28px}.toc a{color:#1F7A74}
h2{font-size:24px;color:var(--deep);border-bottom:3px solid var(--mint);padding-bottom:4px;margin:48px 0 8px}
article{padding:20px 0 28px;border-bottom:1px solid var(--mint);scroll-margin-top:12px}h3{font-size:21px;color:var(--deep);margin:0 0 12px}
.row{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);gap:24px;align-items:start}.stack .row{grid-template-columns:1fr}
.stack .steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px 20px}
figure{margin:0}.shot{position:relative;width:100%;border-radius:8px;background:#000}.shot img{position:absolute;inset:0;width:100%;height:100%;border-radius:8px;display:block}
.fr{position:absolute;border:2.5px solid var(--or);border-radius:5px;pointer-events:none}
.mk{display:inline-flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;border-radius:50%;color:#fff;font-size:14px;font-weight:700;line-height:1;border:1.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.15)}
.mk.on{position:absolute;transform:translate(-50%,-50%);width:clamp(16px,2.6vw,26px);height:clamp(16px,2.6vw,26px);font-size:clamp(10px,1.5vw,14px)}.mk.none{visibility:hidden}
.steps{list-style:none;margin:0 0 12px;padding:0}.steps li{display:flex;gap:10px;margin:0 0 12px}.steps strong{display:block;color:var(--deep)}.steps span{display:block;font-size:15px}
.body p{margin:0 0 10px;font-size:15px}.note{background:var(--mint);border-radius:8px;padding:10px 14px}.sw{display:flex;align-items:center;gap:8px;margin:0 0 4px!important}.sw i{width:18px;height:18px;border-radius:4px;border:1px solid var(--mute);flex:none}
table{border-collapse:collapse;width:100%;font-size:15px;margin:0 0 12px}th,td{border:1px solid var(--mint);padding:5px 9px;text-align:left;vertical-align:top}th{background:var(--deep);color:#fff}td:first-child{font-weight:700}
.files{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin:12px 0 28px}.file{display:block;border:2px solid var(--mint);border-radius:10px;padding:14px 16px;text-decoration:none;color:var(--ink)}.file:hover{border-color:var(--or)}.file strong{display:block;color:var(--deep)}.file strong::before{content:"⬇ ";color:var(--or)}.file span{font-size:14px;color:var(--mute)}
.foot{color:var(--mute);font-size:14px}.foot a{color:#1F7A74}code{background:var(--soft);padding:0 4px;border-radius:4px}
@media(max-width:820px){.row{grid-template-columns:1fr}h1{font-size:32px}.toc ol{columns:1}}
@media print{.btn,nav{display:none}article{break-inside:avoid}}`;
const js = `(function(){var q=new URLSearchParams(location.search).get('lang');var l=q==='en'||q==='ja'?q:null;
if(!l){try{l=localStorage.getItem('pdv_lang');}catch(e){} if(l!=='en'&&l!=='ja')l=/^ja/i.test(navigator.language||'')?'ja':'en';}
function set(x,keep){document.documentElement.dataset.l=x;document.documentElement.lang=x;document.title=x==='ja'?'ShikaMol 入門 基礎編':'ShikaMol basics';if(!keep)history.replaceState(null,'','?lang='+x);}
set(l,true);document.addEventListener('click',function(e){var b=e.target.closest('[data-set]');if(b){set(b.dataset.set);scrollTo(0,0);}});})();`;
const html = `<!DOCTYPE html>
<!-- Made by tools/page.js: edit the scripts in tools/, not this file. -->
<html lang="ja" data-l="ja" id="top"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ShikaMol 入門 基礎編</title><meta name="description" content="ShikaMol tutorial (basics): view, select and make figures of structures in the browser. 日本語 / English.">
<link rel="icon" href="../icon-192.png"><style>${css}</style></head><body>
${langHtml('ja')}
${langHtml('en')}
<script>${js}</script></body></html>
`;
fs.writeFileSync(LIB.OUT + 'index.html', html); console.log('written', LIB.OUT + 'index.html', (html.length / 1024).toFixed(0) + ' kB');
