const L=require('./lib.js'); const fs=require('fs');
(async()=>{const LANG=process.argv[2]||'ja'; const OUT='7da2_'+LANG+'/'; fs.mkdirSync(L.S+'/shots/'+OUT,{recursive:true});
 const {b,p}=await L.open({dpr:2,w:1200,h:675,pdb:'7DA2',lang:LANG,out:OUT});
 p.on('dialog',d=>d.accept());
 const tab=t=>p.evaluate(t=>document.querySelector('#tabs [data-tab='+t+']').click(),t);
 const btab=t=>p.evaluate(t=>document.querySelector('#btabs button[data-b='+t+']').click(),t);
 const away=()=>p.mouse.move(90,26);
 const reset=async()=>{await p.mouse.dblclick(392,420); await p.waitForTimeout(2500); await p.evaluate(()=>{const x=document.querySelector('#undoX'); if(x) x.click();});};  // the undo offer of the double-click is not part of the lesson
 const top=()=>p.evaluate(()=>{let e=document.querySelector('#colorBy');while(e){if(e.scrollTop>0)e.scrollTop=0;e=e.parentElement;}});
 const txt={};
 await p.evaluate(()=>{document.querySelector('#sideHead').parentElement.id||(document.querySelector('#sideHead').parentElement.id='__side');});
 const side='#'+await p.evaluate(()=>document.querySelector('#sideHead').parentElement.id);
 txt.ui=await p.evaluate(()=>{const g=q=>[...document.querySelectorAll(q)].map(e=>(e.innerText||e.value||'').trim()).join(' | ');return {tabs:g('#tabs button'),btabs:g('#btabs button'),vtools:g('#vtools button'),load:g('#loadPdb,#structBtn,#openSes,#closeAll'),colorBy:g('#colorBy option'),exp:g('#structs .expbar'),drop:g('#dropHint')};});
 console.log('STEP 0');
 // ---- chain colours: CENP-S magenta, CENP-X cyan, FANCM dark grey
 await p.evaluate(()=>document.querySelector('#structs .expbar').click()); await p.waitForTimeout(600);
 const openPal=async i=>{await p.evaluate(i=>{const e=document.querySelectorAll('#chainPanel button.sw[data-k=col]')[i]; e.scrollIntoView({block:'center'}); e.id='__sw'; e.click();},i); await p.waitForTimeout(500);
   await p.evaluate(()=>{const bs=[...document.querySelectorAll('#pop button')]; bs[bs.length-1].id='__apply';});};
 const pick=async(i,k)=>{await openPal(i); await p.evaluate(k=>{const bs=[...document.querySelectorAll('#pop button')]; bs[k].id='__pick'; },k);};
 for(const [i,k] of [[0,41],[1,41],[2,28],[3,28]]){ await pick(i,k); await p.click('#__pick'); await p.waitForTimeout(700); await p.keyboard.press('Escape'); await p.evaluate(()=>{for(const q of ['__sw','__apply','__pick']){const e=document.getElementById(q);if(e)e.removeAttribute('id');}}); }
 await pick(4,47); await away(); await p.waitForTimeout(300);
 await p.shot('pal',{sw:'#__sw',pal:'#pop',hex:'#popHex',apply:'#__apply',pick:'#__pick',chainPanel:'#chainPanel'});
 txt.pal=await p.evaluate(()=>document.querySelector('#pop').innerText);
 await p.click('#__pick'); await p.waitForTimeout(700); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
 txt.cols=await p.evaluate(()=>[...document.querySelectorAll('#chainPanel button.sw[data-k=col]')].map(e=>getComputedStyle(e).backgroundColor).join(' ; '));
 txt.palOpen=await p.evaluate(()=>!!document.querySelector('#pop')?.offsetParent);
 await p.evaluate(()=>document.querySelector('#structs .expbar').click()); await p.waitForTimeout(400); await top(); await away();
 await p.shot('ov',{side,vwrap:'#vwrap',btabs:'#btabs',bpane:'#bpane',vtools:'#vtools',pdbId:'#pdbId',loadPdb:'#loadPdb',structBtn:'#structBtn',openSes:'#openSes',colorBy:'#colorBy',tabs:'#tabs',structs:'#structs',undo:'#undoBtn',full:'#fullBtn',turn:'#turnPad'});
 console.log('STEP 1');
 // ---- click
 let xy=await p.atomXY(':C and 18 and .CA'); await p.mouse.click(xy.x,xy.y); await p.waitForTimeout(3500); await btab('ix'); await p.waitForTimeout(800); await away();
 txt.info=await p.evaluate(()=>document.querySelector('#infoT').innerText);
 txt.ix=await p.evaluate(()=>document.querySelector('#flist').innerText);
 await p.evaluate(()=>{const d=document.querySelector('#turnDeg');for(let i=0;i<6&&!/30/.test(d.textContent);i++)d.click();});
 const turn=async t=>{await p.evaluate(t=>document.querySelector('#turnPad [data-t='+t+']').click(),t);await p.waitForTimeout(700);};
 let ok=false;
 outer: for(let j=0;j<6;j++){ for(let i=0;i<12;i++){ const a1=await p.pickAt(':C and 18 and .NH2'),a2=await p.pickAt(':E and 793 and .OD1');
     if(a1==='C:18.NH2'&&a2==='E:793.OD1'){ok=true;console.log('found',j,i);break outer;} await turn('r'); } await turn('u'); }
 console.log('orientation ok',ok);
 await away(); await p.waitForTimeout(1500);
 txt.clickXY=await p.atomXY(':C and 18 and .CZ');
 await p.shot('click2',{info:'#info',ixOpen:'#ixOpen',scBtn:'#scBtn',ixTab:'#btabs button[data-b=ix]',flist:'#flist',selSave:'#selSave'});
 await p.evaluate(()=>{const tr=[...document.querySelectorAll('#flist tr')].find(r=>/C:ARG18 NH2/.test(r.innerText)&&/E:ASP793 OD1/.test(r.innerText)); tr.scrollIntoView({block:'center'}); const t=tr.children; t[0].id='__c1'; t[1].id='__c2a'; t[t.length-2].id='__c2b'; t[t.length-1].id='__c3'; const f=document.querySelector('#flist details.fdet'); if(f)f.id='__flt';});
 await p.waitForTimeout(400); await p.shot('list',{c1:'#__c1',c2a:'#__c2a',c2b:'#__c2b',c3:'#__c3',flt:'#__flt'});
 txt.row=await p.evaluate(()=>document.querySelector('#__c1').parentElement.innerText+' ## '+document.querySelector('#__c1').parentElement.children.length);
 xy=await p.atomXY(':C and 18 and .NH2'); await p.mouse.click(xy.x,xy.y,{button:'right'}); await p.waitForTimeout(700);
 await p.shot('menu',{menu:'#ctxMenu'});
 txt.menu=await p.evaluate(()=>document.querySelector('#ctxMenu')?.innerText);
 txt.menuY=await p.evaluate(()=>[...document.querySelectorAll('#ctxMenu *')].filter(e=>e.children.length===0&&e.offsetParent&&(e.innerText||'').trim()).map(e=>(e.innerText||'').trim().slice(0,30)+'@'+Math.round(e.getBoundingClientRect().top+e.getBoundingClientRect().height/2)).join(' | '));
 await p.keyboard.press('Escape'); await p.waitForTimeout(3500);
 await p.click('#measBtn'); await p.waitForTimeout(1500);
 const mstat=()=>p.evaluate(()=>[...document.querySelectorAll('#vwrap *')].filter(e=>e.children.length===0&&/Å|原子|atom/.test(e.innerText||'')&&/距離|Distance/.test(e.innerText||'')).map(e=>e.innerText).join(' | '));
 const clickAtom=async(q,w,word)=>{ for(let nth=0;nth<40;nth+=4){ await p.waitForTimeout(2500); xy=await p.findPick(q,w,nth); if(!xy){console.log('no point',w,nth);return false;}
   await p.mouse.move(xy.x,xy.y); await p.waitForTimeout(300); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(1500);
   const st=await mstat(); console.log('mstat',nth,st); if(st.includes(word)&&!/Ala22|Leu19/.test(st)) return true;
   await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.evaluate(()=>{const t=[...document.querySelectorAll('#bpane button')].find(e=>e.offsetParent&&/すべて消す|Clear all/.test(e.innerText)); if(t)t.click();}); await p.click('#measBtn'); await p.waitForTimeout(800); if(word==='OD1') return false; } return false; };
 let mok=false; for(let t=0;t<3&&!mok;t++){ if(await clickAtom(':C and 18 and .NH2','C:18.NH2','NH2')) mok=await clickAtom(':E and 793 and .OD1','E:793.OD1','OD1'); }
 console.log('measure ok',mok);
 await away(); console.log('measN',await p.evaluate(()=>document.querySelector('#btabs button[data-b=meas]').innerText+'|'+!!document.querySelector('#btabs button[data-b=meas]').offsetParent));
 await p.evaluate(()=>{const t=[...document.querySelectorAll('#btabs button')].find(e=>e.dataset.b==='meas'); if(t){t.id='__mt';t.click();}}); await p.waitForTimeout(500);
 txt.measXY=[await p.atomXY(':C and 18 and .NH2'),await p.atomXY(':E and 793 and .OD1')];
 await p.shot('meas',{measBtn:'#measBtn',mt:'#__mt',bpane:'#bpane',measKind:'#measKind'});
 txt.meas=await p.evaluate(()=>document.querySelector('#bpane').innerText.slice(0,500)); console.log('MEAS',txt.meas.replace(/\n/g,' ').slice(-70));
 await p.keyboard.press('Escape');
 await p.evaluate(()=>{const t=[...document.querySelectorAll('#bpane button')].find(e=>e.offsetParent&&/すべて消す|Clear all/.test(e.innerText)); if(t)t.click();}); await p.waitForTimeout(500);
 console.log('STEP 2');
 // ---- colourings and surface
 await reset(); await tab('struct');
 if(await p.evaluate(()=>document.querySelector('#structs .expbar').getAttribute('aria-expanded')!=='true')) await p.evaluate(()=>document.querySelector('#structs .expbar').click());
 await p.selectOption('#colorBy','ss'); await p.waitForTimeout(2500); await top(); await away();
 await p.shot('color',{colorBy:'#colorBy',stColor:'#stColor',chainPanel:'#chainPanel'});
 await p.selectOption('#colorBy','chain'); await p.waitForTimeout(1500);
 txt.colsAfter=await p.evaluate(()=>[...document.querySelectorAll('#chainPanel button.sw[data-k=col]')].map(e=>getComputedStyle(e).backgroundColor).join(' ; '));
 const allRow=()=>p.evaluate(()=>{const row=[...document.querySelectorAll('#chainPanel *')].filter(e=>/^\s*(一括|All)/.test(e.innerText||'')&&e.querySelectorAll('input[type=checkbox]').length===2).pop(); row.id='__all'; const cb=row.querySelectorAll('input[type=checkbox]')[1]; cb.id='__surf'; const sel=row.querySelector('select'); if(sel)sel.id='__rep'; return cb.checked;});
 await allRow(); await p.evaluate(()=>{const cb=document.querySelector('#__surf'); cb.scrollIntoView({block:'center'}); cb.click();}); await p.waitForTimeout(7000); await allRow(); await away();
 await p.shot('surf',{all:'#__all',surf:'#__surf',rep:'#__rep',chainPanel:'#chainPanel'});
 txt.surfTop=await p.evaluate(()=>[...document.querySelectorAll('#chainPanel .row, #chainPanel > div')].filter(e=>e.offsetParent).slice(0,8).map(e=>(e.innerText||'').replace(/\s+/g,' ').slice(0,40)+'@'+Math.round(e.getBoundingClientRect().top)+'+'+Math.round(e.getBoundingClientRect().height)).join(' | '));
 if(await allRow()) await p.evaluate(()=>document.querySelector('#__surf').click()); await p.waitForTimeout(2500);
 console.log('STEP 3');
 // ---- sequence
 await btab('seq'); await p.waitForTimeout(300);
 await p.evaluate(()=>document.querySelector('#seq i[data-k="1|E|690|"]').scrollIntoView({block:'center'})); await p.waitForTimeout(300);
 const cell=k=>p.evaluate(k=>{const e=document.querySelector('#seq i[data-k="'+k+'"]');const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};},k);
 const a=await cell('1|E|690|'), z=await cell('1|E|702|');
 await p.mouse.move(a.x,a.y); await p.mouse.down(); await p.mouse.move((a.x+z.x)/2,a.y,{steps:5}); await p.mouse.move(z.x,z.y,{steps:5}); await p.mouse.up(); await p.waitForTimeout(3000); await away();
 await p.evaluate(()=>{document.querySelector('#seq i[data-k="1|E|690|"]').id='__sa';document.querySelector('#seq i[data-k="1|E|702|"]').id='__sz'; const c=[...document.querySelectorAll('#seq .sqk')].pop(); if(c)c.id='__ck';});
 await p.shot('seq',{sa:'#__sa',sz:'#__sz',ck:'#__ck',info:'#info',selSave:'#selSave',seqTab:'#btabs button[data-b=seq]',seqFind:'#seqFind'});
 txt.seqInfo=await p.evaluate(()=>document.querySelector('#infoT').innerText);
 console.log('STEP 4');
 // ---- find cysteines
 await reset(); await p.fill('#sfQ','C'); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
 txt.find=await p.evaluate(()=>document.querySelector('#seqFind').innerText.replace(/\n/g,' '));
 await p.evaluate(()=>{const bs=[...document.querySelectorAll('#seqFind button')]; document.querySelector('#sfAll').click();}); await p.waitForTimeout(3500); await away();
 await p.evaluate(()=>{const e=document.querySelector('#seq i.fd, #seq i.fc'); if(e)e.scrollIntoView({block:'center'});}); await p.waitForTimeout(300);
 await p.evaluate(()=>{[...document.querySelectorAll('#seq i.fd, #seq i.fc')].forEach((e,i)=>e.id='__hit'+i);});
 txt.hits=await p.evaluate(()=>[...document.querySelectorAll('#seq i.fd, #seq i.fc')].map(e=>e.dataset.k).join(' '));
 await p.evaluate(()=>document.querySelector('#sfAll').scrollIntoView({inline:'end',block:'nearest'})); await p.waitForTimeout(300);
 await p.shot('cys',{fin:'#sfQ',fall:'#sfAll',seqFind:'#seqFind',info:'#info',selSave:'#selSave',hit0:'#__hit0',hit1:'#__hit1',hit2:'#__hit2'});
 txt.cysInfo=await p.evaluate(()=>document.querySelector('#infoT').innerText);
 await p.click('#selSave'); await p.waitForTimeout(1200); await btab('grp'); await p.waitForTimeout(500); await away();
 await p.shot('grp',{grpTab:'#btabs button[data-b=grp]',bpane:'#bpane',selSave:'#selSave'});
 txt.grp=await p.evaluate(()=>document.querySelector('#bpane').innerText.slice(0,400));
 await btab('seq'); await p.fill('#sfQ',''); await p.keyboard.press('Escape');
 console.log('STEP 5');
 // ---- output
 await reset(); await tab('view');
 const sec=s=>p.evaluate(s=>{document.querySelectorAll('details.sec').forEach(d=>d.open=(d.dataset.sec===s)); const d=document.querySelector('details.sec[data-sec='+s+']'); d.scrollIntoView({block:'start'}); let e=d.parentElement; while(e){ if(e.scrollTop>0){e.scrollTop=Math.max(0,e.scrollTop-100);break;} e=e.parentElement; }},s);
 await sec('img'); await away(); await p.shot('png',{imgW:'#imgW',imgDpi:'#imgDpi',snap:'#snap',qPng:'#qPng',sec:'details.sec[data-sec=img]',imgInfo:'#imgInfo'});
 txt.imgInfo=await p.evaluate(()=>document.querySelector('#imgInfo').innerText);
 await sec('ses'); await p.click('#shareBtn'); await p.waitForTimeout(800); txt.share=await p.evaluate(()=>{const e=document.querySelector('#shareUrl');const v=e.value;e.value=v.replace(location.origin+'/','https://strb-sho7.github.io/');return v;}); await away(); await p.shot('ses',{saveSes:'#saveSes',shareBtn:'#shareBtn',shareUrl:'#shareUrl',qSes:'#qSes',sec:'details.sec[data-sec=ses]'});
 await sec('fix'); await p.evaluate(()=>document.querySelector('#lookReset').scrollIntoView({block:'center'})); await p.waitForTimeout(300); await away(); await p.shot('fix',{lookReset:'#lookReset',undo:'#undoBtn',redo:'#redoBtn',sec:'details.sec[data-sec=fix]'});
 txt.view=await p.evaluate(()=>[...document.querySelectorAll('details.sec > summary')].map(e=>e.innerText.replace(/\n/g,' — ')).join(' | ')+' || '+['#snap','#saveSes','#shareBtn','#lookReset','#selSave','#scBtn'].map(q=>document.querySelector(q)?.innerText).join(' | '));
 txt.log=await p.evaluate(()=>document.querySelector('#btLgN')?.textContent);
 fs.writeFileSync(L.S+'/shots/'+OUT+'txt.json',JSON.stringify(txt,null,1));
 await b.close();})();
