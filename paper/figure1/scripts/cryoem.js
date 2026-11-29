const L=require('./lib.js'), U=require('./lib2.js'); const S=require('os').tmpdir(), P=require('path').join(__dirname,'..','panels');
(async()=>{ const {b,p}=await L.open(1190,1010);
  await L.loadId(p,'6RO4');
  await U.set(p,'#palette','okabe'); await L.idle(p);
  await U.set(p,'#bgR',0,'input'); await U.set(p,'#cam','orthographic'); await U.set(p,'#olW',1.0,'input'); await U.set(p,'#scaleOn',true);
  await U.set(p,'#emdbId','4970','input');
  await U.click(p,'#emFileBtn'); await L.idle(p, 300000);
  for (let i=0;i<120;i++){ const n=await p.evaluate(()=>__ev('maps.length && maps[0].mc ? 1 : 0')); if(n) break; await p.waitForTimeout(1000); }
  await L.idle(p, 120000);
  console.log(await p.evaluate(()=>__ev(`JSON.stringify(maps.map(m=>({n:m.name,l:m.level,abs:m.recAbs,s:m.style,box:m.box})))`)));
  await p.evaluate(()=>__ev(`{ const m=maps[0]; m.style='surf'; m.cmode='chain'; m.zoneD=4; mapReps(m); renderMaps(); }`));
  await p.evaluate(()=>__ev(`{ const C={A:'#0072B2',B:'#009E73',C:'#56B4E9',D:'#CC79A7',E:'#F0E442',F:'#882255',G:'#D55E00',J:'#E69F00',K:'#F5C26B'};
    chains.forEach(c=>{ if(C[c.name]){ c.color=C[c.name]; chainReps(c);} }); mapZoneRefresh(); }`)); await p.waitForTimeout(1500);
  await p.evaluate(()=>__ev(`comp.autoView(0)`)); await p.waitForTimeout(3000);
  console.log(await p.$eval('#info',e=>e.textContent.slice(0,200)));
  const arg=process.argv[2]||'270,0';   // 'grid' renders six candidate directions instead
  if (arg==='grid') { for (const a of [0,90,180,270]) { if (a) await p.evaluate(()=>__ev(`stage.viewerControls.spin([0,1,0], Math.PI/2)`)); await p.waitForTimeout(2500); await p.locator('#vwrap').screenshot({path:S+'/shikamol-D_r'+a+'.png'}); }
    for (const a of [90,-90]) { await p.evaluate(x=>__ev(`stage.viewerControls.spin([1,0,0], ${x}*Math.PI/180)`), a); await p.waitForTimeout(2500); await p.locator('#vwrap').screenshot({path:S+'/shikamol-D_x'+a+'.png'}); await p.evaluate(x=>__ev(`stage.viewerControls.spin([1,0,0], ${-x}*Math.PI/180)`), a); } }
  else { const [ay,ax]=arg.split(',').map(Number); await p.evaluate(([y,x])=>__ev(`stage.viewerControls.spin([0,1,0], ${y}*Math.PI/180); stage.viewerControls.spin([1,0,0], ${x||0}*Math.PI/180)`), [ay,ax]); await p.waitForTimeout(2500);
    await L.png(p, P+'/cryoem.png', 60, '1'); }
  await b.close(); })();
