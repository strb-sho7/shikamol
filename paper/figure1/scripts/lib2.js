// small UI setters shared by the panel scripts
exports.set = (p, sel, val, ev='change') => p.evaluate(([s,v,e])=>{ const el=document.querySelector(s); if(el.type==='checkbox') el.checked=v; else el.value=v; el.dispatchEvent(new Event(e,{bubbles:true})); }, [sel,val,ev]);
exports.click = (p, sel) => p.evaluate(s=>document.querySelector(s).click(), sel);
