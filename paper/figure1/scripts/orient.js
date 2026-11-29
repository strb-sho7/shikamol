// In-page helper: rotate so that the DNA axis lies along screen x and `tipSel` points to screen +y, centred on `ctrSel`.
module.exports = (dnaSel, tipSel, ctrSel, zoomPad) => `{
  const st = comp.structure;
  const pts = []; st.eachAtom(a => pts.push([a.x,a.y,a.z]), new NGL.Selection(${JSON.stringify(dnaSel)}));
  const mean = P => P.reduce((s,p)=>[s[0]+p[0],s[1]+p[1],s[2]+p[2]],[0,0,0]).map(v=>v/P.length);
  const c = mean(pts); let C=[[0,0,0],[0,0,0],[0,0,0]];
  pts.forEach(p=>{const d=[p[0]-c[0],p[1]-c[1],p[2]-c[2]]; for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i][j]+=d[i]*d[j];});
  let v=[1,0.3,0.2]; for(let k=0;k<100;k++){ v=[0,1,2].map(i=>C[i][0]*v[0]+C[i][1]*v[1]+C[i][2]*v[2]); const n=Math.hypot(...v); v=v.map(x=>x/n); }
  const tp=[]; st.eachAtom(a=>tp.push([a.x,a.y,a.z]), new NGL.Selection(${JSON.stringify(tipSel)}));
  const t=mean(tp); let h=[t[0]-c[0],t[1]-c[1],t[2]-c[2]]; const dd=h[0]*v[0]+h[1]*v[1]+h[2]*v[2]; h=h.map((x,i)=>x-dd*v[i]); const hn=Math.hypot(...h); h=h.map(x=>-x/hn);
  const z=[v[1]*h[2]-v[2]*h[1], v[2]*h[0]-v[0]*h[2], v[0]*h[1]-v[1]*h[0]];
  const R=[v,h,z], tr=R[0][0]+R[1][1]+R[2][2]; let q;
  if (tr>0){const s=0.5/Math.sqrt(tr+1); q=[(R[2][1]-R[1][2])*s,(R[0][2]-R[2][0])*s,(R[1][0]-R[0][1])*s,0.25/s];}
  else if (R[0][0]>R[1][1]&&R[0][0]>R[2][2]){const s=2*Math.sqrt(1+R[0][0]-R[1][1]-R[2][2]); q=[0.25*s,(R[0][1]+R[1][0])/s,(R[0][2]+R[2][0])/s,(R[2][1]-R[1][2])/s];}
  else if (R[1][1]>R[2][2]){const s=2*Math.sqrt(1+R[1][1]-R[0][0]-R[2][2]); q=[(R[0][1]+R[1][0])/s,0.25*s,(R[1][2]+R[2][1])/s,(R[0][2]-R[2][0])/s];}
  else {const s=2*Math.sqrt(1+R[2][2]-R[0][0]-R[1][1]); q=[(R[0][2]+R[2][0])/s,(R[1][2]+R[2][1])/s,0.25*s,(R[1][0]-R[0][1])/s];}
  stage.viewer.rotationGroup.quaternion.set(q[0],q[1],q[2],q[3]);
  stage.viewer.rotationGroup.updateMatrix();
  comp.autoView(${JSON.stringify(ctrSel)}, 0);
  stage.viewerControls.distance(stage.viewerControls.getCameraDistance()*${zoomPad||1});
}`;
