const { chromium } = require('playwright'); const fs=require('fs'); const {execFileSync}=require('child_process');
// Work folder (debug copy of the app, structure file, screenshots, crops): outside the repository.
const S=process.env.TUT_WORK||require('os').tmpdir()+'/shikamol-tutorial'; const PORT=process.env.TUT_PORT||8765;
exports.OUT=require('path').join(__dirname,'..')+'/';
const cache={};
exports.S=S;
exports.open=async(opts={})=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:opts.w||1440,height:opts.h||810},deviceScaleFactor:opts.dpr||2,locale:'ja-JP'});
 await ctx.route(u=>!u.hostname.includes('localhost'), r=>{const u=r.request().url();
   if(/7da2\.cif/i.test(u)) return r.fulfill({body:fs.readFileSync(S+'/data/'+(opts.pdb||'7DA2').toLowerCase()+'.cif'),contentType:'text/plain',headers:{'access-control-allow-origin':'*'}});
   if(/data\.rcsb\.org/.test(u)) return r.fulfill({body:'{}',contentType:'application/json',headers:{'access-control-allow-origin':'*'}});
   if(/rcsb\.org/.test(u)&&r.request().method()==='GET'){ try{ if(!cache[u]) cache[u]=execFileSync('curl',['-sS','-m','30','-L',u],{maxBuffer:1e8});
       return r.fulfill({body:cache[u],contentType:/rest|graphql/.test(u)?'application/json':'text/plain',headers:{'access-control-allow-origin':'*'}});}catch(e){console.log('curl fail',u);} }
   console.log('blocked',u); r.abort();});
 if(opts.lang) await ctx.addInitScript(l=>{try{localStorage.setItem('pdv_lang',l);}catch(e){}},opts.lang);
 const p=await ctx.newPage(); const OUTD=S+'/shots/'+(opts.out||''); p.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').split('\n').slice(1,5).join(' <- ')));
 await p.goto('http://localhost:'+PORT+'/shikamol/?pdb='+(opts.pdb||'7DA2')); await p.waitForTimeout(opts.wait||10000);
 p.ev=s=>p.evaluate(x=>window.__ev(x),s);
 // CSS-pixel position of an atom on the page
 p.atomXY=(sele)=>p.evaluate(sele=>{const st=window.__stage;const c=st.compList.find(c=>c.structure);let v=null;
   c.structure.eachAtom(a=>{if(!v)v=a.positionToVector3();},new NGL.Selection(sele)); if(!v)return null;
   v.applyMatrix4(c.matrix);
   const q=st.viewerControls.getPositionOnCanvas(v);const cv=st.viewer.renderer.domElement;const r=cv.getBoundingClientRect();
   const k=st.viewer.width/r.width;return {x:r.left+q.x/k,y:r.top+r.height-q.y/k,k,cw:cv.width,vw:st.viewer.width};},sele);
 p.pickAt=(sele)=>p.evaluate(sele=>{const st=window.__stage;const c=st.compList.find(c=>c.structure);let v=null;
   c.structure.eachAtom(a=>{if(!v)v=a.positionToVector3();},new NGL.Selection(sele)); v.applyMatrix4(c.matrix);
   const q=st.viewerControls.getPositionOnCanvas(v);const pk=st.pickingControls.pick(q.x,q.y);const a=pk&&(pk.atom||pk.closestBondAtom);return a?a.chainname+':'+a.resno+'.'+a.atomname:null;},sele);
 // a point near the atom where a click really picks it
 p.findPick=(sele,want,nth=0)=>p.evaluate(([sele,want,nth])=>{const st=window.__stage;const c=st.compList.find(c=>c.structure);let v=null;
   c.structure.eachAtom(a=>{if(!v)v=a.positionToVector3();},new NGL.Selection(sele)); v.applyMatrix4(c.matrix);
   const q=st.viewerControls.getPositionOnCanvas(v);const r=st.viewer.renderer.domElement.getBoundingClientRect();
   const offs=[];for(let d=0;d<=16;d+=1)for(let dx=-d;dx<=d;dx+=1)for(let dy=-d;dy<=d;dy+=1)if(Math.max(Math.abs(dx),Math.abs(dy))===d)offs.push([dx,dy]);
   for(const [dx,dy] of offs){const pk=st.pickingControls.pick(q.x+dx,q.y+dy);const a=pk&&pk.atom; if(a&&a.chainname+':'+a.resno+'.'+a.atomname===want){const X=r.left+q.x+dx,Y=r.top+r.height-q.y-dy; const el=document.elementFromPoint(X,Y); if(el&&el.tagName==='CANVAS'&&(nth--)<=0) return {x:X,y:Y};}}
   return null;},[sele,want,nth]);
 p.rects=(map)=>p.evaluate(map=>{const o={};for(const k in map){const e=document.querySelector(map[k]);if(e){const r=e.getBoundingClientRect();o[k]=[r.left,r.top,r.width,r.height];}}return o;},map);
 p.shot=async(name,map,clip)=>{await p.waitForTimeout(400);await p.screenshot({path:OUTD+name+'.png',clip});
   if(map)fs.writeFileSync(OUTD+name+'.json',JSON.stringify(await p.rects(map)));};
 return {b,p};
};
