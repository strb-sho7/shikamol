const { chromium } = require('playwright');
// panels/ is not kept in git: make it on first use
require('fs').mkdirSync(require('path').join(__dirname,'..','panels'), {recursive:true});
exports.open = async (w=1600,h=1000,dpr=1) => {
  const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const ctx = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:dpr, acceptDownloads:true });
  await ctx.addInitScript(() => { try { localStorage.setItem('pdv_lang','en'); } catch(e){} });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(2500);
  return {b,p};
};
exports.idle = async (p, ms=90000) => { const t0=Date.now(); await p.waitForTimeout(800);
  while (Date.now()-t0<ms) { const busy = await p.evaluate(()=>{const d=document.querySelector('#deerRun'); return d && getComputedStyle(d).display!=='none' && d.offsetParent!==null;}); if(!busy) break; await p.waitForTimeout(500);} await p.waitForTimeout(1500); };
exports.loadId = async (p,id) => { await p.fill('#pdbId', id); await p.click('#loadPdb'); await p.waitForFunction(()=>__ev('!!comp'), null,{timeout:90000}); await exports.idle(p); };
exports.png = async (p, out, wmm=60, aspect='1') => {
  await p.evaluate(([w,a])=>{ document.querySelector('#imgUnit').value='mm'; const q=s=>document.querySelector(s); q('#imgW').value=w; q('#imgDpi').value=600; q('#imgAspect').value=a; }, [wmm,aspect]);
  const [d] = await Promise.all([p.waitForEvent('download',{timeout:120000}), p.evaluate(()=>document.querySelector('#snap').click())]);
  await d.saveAs(out); console.log('saved', out);
};
