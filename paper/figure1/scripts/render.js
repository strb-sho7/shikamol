// SVG -> PDF (vector text) and a 600 dpi PNG, through Chromium
const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{ const svg=fs.readFileSync(process.argv[2],'utf8');
  const W=+svg.match(/width="([\d.]+)mm"/)[1], H=+svg.match(/height="([\d.]+)mm"/)[1];
  const b=await chromium.launch(); const pxmm=96/25.4;
  const p=await b.newPage({viewport:{width:Math.ceil(W*pxmm),height:Math.ceil(H*pxmm)}, deviceScaleFactor: +(process.argv[4]||600)/96});
  await p.setContent(`<html><body style="margin:0">${svg}</body></html>`); await p.waitForTimeout(500);
  await p.pdf({path:process.argv[3]+'.pdf', width:W+'mm', height:H+'mm', printBackground:true, pageRanges:'1'});
  await p.screenshot({path:process.argv[3]+'.png', clip:{x:0,y:0,width:W*pxmm,height:H*pxmm}});
  await b.close(); })();
