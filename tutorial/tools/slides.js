// Slides of the tutorial (PowerPoint), and with 'page' as the second argument the same content as data for page.js.
const fs=require('fs'); const {execFileSync}=require('child_process'); const LIB=require('./lib.js');
const LANG=process.argv[2]||'ja'; const EN=LANG==='en'; const T=(ja,en)=>EN?en:ja;
const PAGE=process.argv[3]==='page'; const S=LIB.S+'/'; const SH=S+'shots/7da2_'+LANG+'/';
const OUT=LIB.OUT+'files/'+'shikamol-basics-slides-'+LANG+'.pptx';
const R=n=>JSON.parse(fs.readFileSync(SH+n+'.json','utf8')); const TX=R('txt');
const FONT=EN?'Calibri':'Yu Gothic';
// Colours are written out (no theme file), so the deck needs nothing but pptxgenjs.
const C={text1:'1B262C',background1:'FFFFFF',text2:'14323A',background2:'EEF3F2',accent1:'E8872B',accent2:'1F7A74',accent3:'C7457A',accent4:'5B6C73',accent5:'F6D9B8',accent6:'D5E8E5'};
// In page mode a stand-in records what each slide holds instead of writing a file.
const recorder=()=>{const slides=[]; return {slides,ShapeType:new Proxy({},{get:(_,k)=>k}),defineSlideMaster(){},addSection(){},
  addSlide(o){const s={master:o.masterName,section:o.sectionTitle,items:[]}; ['addText','addShape','addImage','addTable','addNotes'].forEach(f=>s[f]=(a,b)=>{s.items.push({f,a,b});return s;}); slides.push(s); return s;}};};
const pres=PAGE?recorder():new (require('pptxgenjs'))(); pres.layout='LAYOUT_WIDE'; pres.theme={headFontFace:FONT,bodyFontFace:FONT};
pres.title=T('ShikaMol 入門 基礎編','ShikaMol basics'); 
const FOOT=T('ShikaMol 入門　基礎編','ShikaMol basics');
pres.defineSlideMaster({title:'DARK',background:{color:C.text2},objects:[
 {placeholder:{options:{name:'title',type:'title',x:0.7,y:1.6,w:6.2,h:1.6,fontSize:40,bold:true,color:C.background1,valign:'top',align:'left',margin:0},text:''}}]});
pres.defineSlideMaster({title:'CONTENT',background:{color:C.background1},slideNumber:{x:12.3,y:7.0,w:0.6,h:0.3,fontSize:10,color:C.accent4,align:'right'},objects:[
 {text:{text:FOOT,options:{x:0.6,y:7.0,w:5,h:0.3,fontSize:10,color:C.accent4,margin:0}}},
 {placeholder:{options:{name:'title',type:'title',x:0.6,y:0.4,w:12.1,h:0.8,fontSize:30,bold:true,color:C.text2,valign:'middle',align:'left',margin:0},text:''}}]});
const crops=[]; const jobs=[]; let sec='';
const section=t=>{sec=t;pres.addSection({title:t});};
const content=t=>{const s=pres.addSlide({masterName:'CONTENT',sectionTitle:sec}); s.addText(t,{placeholder:'title'}); return s;};
const num=(s,n,x,y,d=0.36,col=C.accent1)=>{ s.addShape(pres.ShapeType.ellipse,{x:x-d/2,y:y-d/2,w:d,h:d,fill:{color:col},line:{color:C.background1,width:1.5},objectName:'mark-'+n});
  s.addText(String(n),{x:x-d/2,y:y-d/2,w:d,h:d,align:'center',valign:'middle',fontSize:d>0.4?16:13,bold:true,color:C.background1,margin:0,isTextBox:true,objectName:'mark-text-'+n}); };
const shot=(s,o)=>{ const [cx,cy,cw,ch]=o.crop; const k=Math.min(o.w/cw,o.h/ch); const w=cw*k,h=ch*k; const x=o.x, y=o.y;
  const name=LANG+'_'+o.img+'_'+crops.length; crops.push({img:'7da2_'+LANG+'/'+o.img,crop:o.crop,name});
  jobs.push(()=>s.addImage({path:S+'crops/'+name+'.jpg',crop:name,cropW:cw,x,y,w,h,objectName:'screenshot-'+o.img,altText:o.alt||T('ShikaMol の画面：','ShikaMol screen: ')+o.img}));
  const rects=o.rects||{}; const P=(px,py)=>[x+(px-cx)*k,y+(py-cy)*k];
  jobs.push(()=>{ for(const b of o.boxes||[]){const r=b.rect||rects[b.key]; if(!r)throw new Error('no rect '+b.key+' in '+o.img); const [bx,by]=P(r[0]-3,r[1]-3); s.addShape(pres.ShapeType.roundRect,{x:bx,y:by,w:(r[2]+6)*k,h:(r[3]+6)*k,rectRadius:0.04,fill:{type:'none'},line:{color:b.col||C.accent1,width:2.25},objectName:'frame-'+(b.key||b.n)});}
   for(const m of o.marks||[]){ let px,py; if(m.at){[px,py]=m.at;} else {const r=rects[m.key]; if(!r)throw new Error('no rect '+m.key+' in '+o.img); const sd=m.side||'l'; px=sd==='l'?r[0]-17:sd==='r'?r[0]+r[2]+17:r[0]+r[2]/2; py=sd==='t'?r[1]-17:sd==='b'?r[1]+r[3]+17:r[1]+r[3]/2;}
     const [mx,my]=P(px,py); num(s,m.n,mx,my,0.36,m.col); } }); };
const steps=(s,items,x,y,w,gap=0.2)=>{ let yy=y; for(const it of items){ const hh=it.h||1.0; if(it.n!=null) num(s,it.n,x+0.2,yy+0.2,0.4,it.col);
   const tx=it.n!=null?x+0.55:x; const runs=[{text:it.t,options:{bold:true,fontSize:16,color:C.text2,breakLine:!!it.d}}]; if(it.d) runs.push({text:it.d,options:{fontSize:14,color:C.text1}});
   s.addText(runs,{x:tx,y:yy,w:w-(tx-x),h:hh,valign:'top',margin:0,isTextBox:true,paraSpaceAfter:3,objectName:'step-'+(it.n??'x')}); yy+=hh+gap; } return yy; };
const note=(s,t,x,y,w,h=0.7)=>{ s.addShape(pres.ShapeType.roundRect,{x,y,w,h,rectRadius:0.06,fill:{color:C.accent6},line:{type:'none'},objectName:'note-bg'});
  s.addText(t,{x:x+0.15,y,w:w-0.3,h,fontSize:12,color:C.text2,valign:'middle',margin:0,isTextBox:true,objectName:'note'}); };
const IX=0.6, IY=1.45, FULL=[0,0,1200,675];
const st3=(a,hs)=>a.map((x,i)=>({n:i+1,t:x[0],d:x[1],h:hs[i]}));

// 1
section(T('はじめに','Introduction'));
{ const s=pres.addSlide({masterName:'DARK',sectionTitle:sec}); s.addText(T('ShikaMol 入門\n基礎編','ShikaMol\nbasics'),{placeholder:'title'});
  s.addText(T('ブラウザで構造を見る・選ぶ・図にする','View, select and make figures of structures in the browser'),{x:0.7,y:3.5,w:6.2,h:0.7,fontSize:20,color:C.accent5,margin:0,isTextBox:true,valign:'top'});
  s.addText([{text:T('題材：PDB 7DA2','Example: PDB 7DA2'),options:{bold:true,breakLine:true}},{text:T('ニワトリ FANCM–MHF 複合体','Chicken FANCM–MHF complex'),options:{breakLine:true}},{text:T('X 線結晶構造，分解能 2.79 Å','X-ray crystal structure, 2.79 Å resolution')}],{x:0.7,y:4.5,w:6.2,h:1.2,fontSize:16,color:C.background1,margin:0,isTextBox:true,valign:'top'});
  s.addText('https://strb-sho7.github.io/shikamol/',{x:0.7,y:6.4,w:6.2,h:0.4,fontSize:14,color:C.accent5,margin:0,isTextBox:true});
  shot(s,{img:'ov',crop:[420,0,580,469],x:7.3,y:1.5,w:5.4,h:4.4,alt:T('7DA2 を読み込んだ分子表示画面','Molecule window with 7DA2 loaded')}); }
// 2
{ const s=content(T('この資料でできるようになること','What you will be able to do'));
  const g=EN?[['Load','Open a structure from a PDB ID or a local file'],['Move','Rotate, zoom and fit the whole molecule'],['Inspect residues','Click a residue to see its neighbours and interactions'],['Colour and style','Chain colours, colour schemes, styles, surfaces'],['Select and measure','Select in the sequence, find residues, save selections, measure distances'],['Export and keep','PNG export, sessions, share links']]
   :[['読み込む','PDB ID や手元のファイルから構造を開く'],['動かす','回す・寄る・全体表示に戻す'],['残基を調べる','クリックして周りの残基と相互作用を見る'],['色と形を変える','Chain の色・色分け・表示形式・分子表面'],['選ぶ・測る','配列から選ぶ，残基を探す，選択を保存する，距離を測る'],['図にして残す','PNG の書き出し，セッション，共有リンク']];
  g.forEach((it,i)=>{ const x=0.6+(i%3)*4.1, y=1.6+Math.floor(i/3)*2.55; s.addShape(pres.ShapeType.roundRect,{x,y,w:3.8,h:2.25,rectRadius:0.08,fill:{color:C.background2},line:{type:'none'},objectName:'card-'+(i+1)});
    num(s,i+1,x+0.5,y+0.55,0.56); s.addText(it[0],{x:x+0.95,y:y+0.25,w:2.7,h:0.6,fontSize:EN?20:22,bold:true,color:C.text2,valign:'middle',margin:0,isTextBox:true});
    s.addText(it[1],{x:x+0.3,y:y+1.05,w:3.2,h:0.95,fontSize:15,color:C.text1,valign:'top',margin:0,isTextBox:true}); });
  s.addText(T('スライドの番号つきの丸は，画面の同じ番号の場所を指します。手元の画面で同じ操作をしながら進めてください。','A numbered circle on a slide marks the place with the same number in the text. Follow along on your own screen.'),{x:0.6,y:6.5,w:12.1,h:0.4,fontSize:13,color:C.accent4,margin:0,isTextBox:true}); }
// 3
{ const s=content(T('始める前に：ブラウザで開くだけ','Before you start: just open it in a browser'));
  s.addShape(pres.ShapeType.roundRect,{x:0.6,y:1.6,w:7.6,h:1.5,rectRadius:0.08,fill:{color:C.text2},line:{type:'none'},objectName:'url-card'});
  s.addText([{text:T('今日の構造を開くアドレス','Address that opens today\'s structure'),options:{fontSize:13,color:C.accent5,breakLine:true}},{text:'https://strb-sho7.github.io/shikamol/?pdb=7DA2',options:{fontSize:20,bold:true,color:C.background1}}],{x:0.9,y:1.6,w:7.1,h:1.5,valign:'middle',margin:0,isTextBox:true});
  steps(s,st3(EN?[['Nothing to install','Runs in current Chrome, Edge, Safari and Firefox.'],['Local files stay on your computer','Structures and maps you load are processed inside the browser only, so unpublished structures are safe.'],['Your work is saved automatically','Next time you can "restore the last session". Save a session (.json) for work you want to keep.']]
   :[['インストールは要りません','Chrome・Edge・Safari・Firefox の最新版で動きます。'],['手元のファイルは外に出ません','読み込んだ構造やマップはブラウザの中だけで処理されます。未発表の構造にも使えます。'],['作業は自動で保存されます','次に開くと「前回の作業を復元」できます。残したい作業はセッション（.json）に保存します。']],[0.75,1.0,1.0]),0.6,3.5,7.6,0.15);
  jobs.push(()=>s.addImage({path:LIB.OUT+'img/qr-7da2.png',x:9.3,y:1.6,w:3.0,h:3.0,altText:'QR: https://strb-sho7.github.io/shikamol/?pdb=7DA2',objectName:'qr'}));
  s.addText(T('スマートフォン・タブレットでも開けます','Also opens on phones and tablets'),{x:8.8,y:4.7,w:4.0,h:0.4,fontSize:13,color:C.accent4,align:'center',margin:0,isTextBox:true});
  note(s,T('アドレスの末尾の ?pdb=7DA2 を別の PDB ID に変えると，その構造から始まります。','Change ?pdb=7DA2 at the end of the address to another PDB ID to start from that structure.'),8.6,5.4,4.1,0.9); }
// 4
section(T('見る','Viewing'));
{ const s=content(T('画面は 3 つの部分でできている','The screen has three parts')); const r=R('ov');
  shot(s,{img:'ov',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'side',col:C.accent1},{rect:[387,0,813,469],col:C.accent2,n:'v'},{rect:[387,477,813,198],col:C.accent3,n:'b'}],
   marks:[{n:1,at:[190,560],col:C.accent1},{n:2,at:[640,60],col:C.accent2},{n:3,at:[1150,640],col:C.accent3}]});
  const a=EN?[['Control panel','Tabs: Structures, Analysis, Density, Display & export. Loading and settings live here.'],['Molecule window','Rotate and click the molecule here. Buttons sit at the top right.'],['Results panel','Sequence, interaction list, selection history & saved selections, log.']]
   :[['操作パネル','タブは「構造」「解析」「電子密度」「表示・出力」。読み込みや設定はここ。'],['分子表示画面','分子を回す・クリックする場所。右上にボタンが並びます。'],['結果パネル','配列，相互作用の一覧，選択の履歴と保存，操作の記録。']];
  steps(s,a.map((x,i)=>({n:i+1,t:x[0],d:x[1],h:[1.3,1.05,1.05][i],col:[C.accent1,C.accent2,C.accent3][i]})),9.3,IY,3.4,0.25);
  note(s,T('パネルの境目はドラッグで動かせます。','Drag the borders between the panels to resize them.'),9.3,6.15,3.4,0.7); }
// 5
{ const s=content(T('構造を読み込む','Load a structure')); const r=R('ov');
  shot(s,{img:'ov',crop:[0,84,380,370],x:IX,y:IY,w:5.4,h:5.26,rects:r,boxes:[{key:'pdbId'},{key:'loadPdb'},{key:'structBtn'}],marks:[{n:1,key:'pdbId',side:'b'},{n:2,key:'loadPdb',side:'b'},{n:3,key:'structBtn',side:'b'}]});
  steps(s,st3(EN?[['Type a PDB ID','For example 7DA2. Separate several IDs with spaces or commas to load them together.'],['Press "Load"','The structure appears and a row is added to the list below.'],['Open a local file','.pdb / .cif through "Local structure file…", or drop the file anywhere on the page.']]
   :[['PDB ID を入力する','例：7DA2。スペースかカンマで区切ると，いくつかまとめて読み込めます。'],['「読込」を押す','構造が表示され，下の一覧に 1 行加わります。'],['手元のファイルを開く','.pdb / .cif は「手元の構造ファイル…」から。画面のどこかにドラッグ＆ドロップしても開けます。']],[1.0,0.8,1.3]),6.5,IY,6.2,0.2);
  note(s,T('UniProt ID（例 P04637）を入れると，AlphaFold Database の予測構造を読み込みます。','Type a UniProt ID (e.g. P04637) to load the predicted structure from the AlphaFold Database.'),6.5,5.75,6.2,0.9); }
// 6
{ const s=content(T('分子を動かす','Move the molecule')); const r=R('ov');
  shot(s,{img:'ov',crop:[387,0,813,469],x:IX,y:IY,w:7.6,h:4.4,rects:r,boxes:[{key:'turn'},{key:'full'}],marks:[{n:1,key:'turn',side:'l'},{n:2,key:'full',side:'l'}]});
  const rows=EN?[['Left drag','Rotate'],['Right drag','Move (pan)'],['Wheel','Zoom'],['Double-click background','Fit the whole molecule'],['Click the wheel','Centre on that atom']]:[['左ドラッグ','回転'],['右ドラッグ','平行移動'],['ホイール','ズーム'],['背景をダブルクリック','全体表示に戻す'],['ホイールをクリック','その原子を画面の中心に']];
  const hd=t=>({text:t,options:{bold:true,color:C.background1,fill:{color:C.text2}}});
  s.addTable([[hd(T('操作','Action')),hd(T('動き','Result'))],...rows.map(a=>a.map((t,i)=>({text:t,options:{bold:i===0,color:C.text1}})))],{x:8.5,y:IY,w:4.2,colW:[2.3,1.9],fontSize:14,border:{type:'solid',color:C.background2,pt:1},rowH:0.42,margin:[0.04,0.1,0.04,0.1],valign:'middle',objectName:'mouse-table'});
  steps(s,EN?[{n:1,t:'Turn pad',d:'Turns by a fixed angle (30°, 45°, 90°, 180°).',h:0.8},{n:2,t:'Full screen (F key)',d:'Shows only the molecule window. Esc to go back.',h:0.8}]:[{n:1,t:'十字キー',d:'決まった角度（30°・45°・90°・180°）だけ回します。',h:0.8},{n:2,t:'全画面（F キー）',d:'分子表示画面だけを広げます。Esc で戻ります。',h:0.8}],8.5,4.35,4.2,0.12);
  note(s,T('タブレット：1 本指で回転，2 本指でズームと移動。PyMOL と同じマウス操作にもできます（「表示・出力」タブ →「操作方法」）。','Tablet: one finger rotates, two fingers zoom and move. PyMOL-style mouse controls are available (Display & export tab → Controls).'),IX,6.05,7.6,0.75); }
// 7 chain colours
{ const s=content(T('Chain の色を決める','Choose the chain colours')); const r=R('pal');
  shot(s,{img:'pal',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'sw'},{key:'pick'},{rect:[r.hex[0],r.hex[1],r.apply[0]+r.apply[2]-r.hex[0],r.hex[3]],n:'hex'}],marks:[{n:1,key:'sw',side:'l'},{n:2,key:'pick',side:'r'},{n:3,key:'apply',side:'r'}]});
  steps(s,st3(EN?[['Press the colour swatch','Open "Open colours & style" in the Structures tab, then press the swatch in the chain\'s row.'],['Pick a colour from the palette','The chain, and its letters in the sequence, change at once.'],['Or type a colour code','Enter a code such as #4d4d4d and press "Apply".']]
   :[['色見本を押す','「構造」タブの「色・表示形式を開く」の中，Chain の行の色見本を押します。'],['パレットから色を選ぶ','その Chain と，配列の文字の色がすぐ変わります。'],['色コードで決める','#4d4d4d のようなコードを入れて「適用」。']],[1.3,1.05,0.8]),9.3,IY,3.4,0.12);
  s.addShape(pres.ShapeType.roundRect,{x:9.3,y:5.15,w:3.4,h:1.7,rectRadius:0.06,fill:{color:C.background2},line:{type:'none'},objectName:'colour-card'});
  const cl=[['FF00FF',T('CENP-S（A・C）：マゼンタ','CENP-S (A, C): magenta')],['00FFFF',T('CENP-X（B・D）：シアン','CENP-X (B, D): cyan')],['4D4D4D',T('FANCM（E）：濃いグレー','FANCM (E): dark grey')]];
  s.addText(T('この資料の色','Colours used here'),{x:9.45,y:5.2,w:3.1,h:0.35,fontSize:12,bold:true,color:C.text2,margin:0,isTextBox:true,valign:'middle'});
  cl.forEach((c,i)=>{ s.addShape(pres.ShapeType.roundRect,{x:9.45,y:5.62+i*0.39,w:0.3,h:0.28,rectRadius:0.03,fill:{color:c[0]},line:{color:C.accent4,width:0.5},objectName:'swatch-'+i}); s.addText(c[1],{x:9.85,y:5.58+i*0.39,w:2.8,h:0.36,fontSize:12.5,color:C.text1,margin:0,isTextBox:true,valign:'middle'}); }); }
// 8 click
{ const s=content(T('残基をクリックして周りを見る','Click a residue to see what is around it')); const r=R('click2'); const c=TX.clickXY;
  shot(s,{img:'click2',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'info'},{key:'ixTab'}],marks:[{n:1,at:[c.x-30,c.y+28]},{n:2,key:'info',side:'r'},{n:3,key:'ixTab',side:'t'}]});
  steps(s,st3(EN?[['Click a residue','The view zooms in; residues within 5 Å are drawn as sticks and interactions as dashed lines.'],['Read the info bar','Chain, residue name and number, atom name, B-factor. The "Within 5 Å" ON/OFF button is here too.'],['Open the Interactions tab','It lists the interactions that were found.']]
   :[['残基をクリックする','その残基に寄り，周囲 5 Å の残基がスティックで，相互作用が点線で出ます。'],['情報欄を見る','Chain・残基名・番号・原子名・B 因子。「周囲 5 Å 表示」の ON／OFF もここ。'],['「相互作用」タブを開く','見つかった相互作用の一覧が出ます。']],[1.3,1.3,0.8]),9.3,IY,3.4,0.12);
  note(s,T('背景をクリック：水色の印だけ消える。背景をダブルクリック：選択を消して全体表示へ。','Click the background: only the light-blue outline goes. Double-click it: the selection is cleared and the whole molecule is shown.'),9.3,5.75,3.4,1.1);
  s.addNotes(T('例は CENP-S（C 鎖）の Arg18。FANCM（E 鎖）の Asp793 と塩橋を作っている。図は塩橋が見えるように向きを回してある。','The example is Arg18 of CENP-S (chain C), which forms a salt bridge with Asp793 of FANCM (chain E). The view was turned so that the salt bridge is visible.')); }
// 9 list
{ const s=content(T('相互作用の一覧を読む','Read the interaction list')); const r=R('list');
  const pair=[r.c2a[0],r.c2a[1],r.c2b[0]+r.c2b[2]-r.c2a[0],r.c2a[3]];
  shot(s,{img:'list',crop:[387,477,813,198],x:IX,y:IY,w:12.1,h:2.95,rects:r,boxes:[{key:'c1'},{rect:pair,n:'c2'},{key:'c3'}],marks:[{n:1,at:[r.c1[0]+r.c1[2]/2,r.c1[1]-16]},{n:2,at:[pair[0]+pair[2]/2,pair[1]-16]},{n:3,at:[r.c3[0]+r.c3[2]/2,r.c3[1]-16]}]});
  const it=EN?[[1,'Type','H-bond, salt bridge, water bridge, hydrophobic, π-stacking and others'],[2,'Atom pair','Chain:residue atom ⇄ chain:residue atom. Here: C:ARG18 NH2 ⇄ E:ASP793 OD1'],[3,'Distance','Distance between the two atoms (Å). Here 3.08 Å'],[4,'Filter','Tick the types above the list to show or hide them. Faint rows are not drawn in the molecule window now']]
   :[[1,'種類','水素結合，塩橋，水を介した水素結合，疎水性相互作用，π スタッキングなど'],[2,'原子の組','Chain:残基 原子名 ⇄ Chain:残基 原子名。図は C:ARG18 NH2 ⇄ E:ASP793 OD1'],[3,'距離','2 つの原子の間の距離（Å）。図は 3.08 Å'],[4,'絞り込み','一覧の上のチェックで種類ごとに表示を切り替え。薄い字の行は，いま分子表示画面に描いていないもの']];
  it.forEach((a,i)=>{ const x=0.6+i*3.05; s.addShape(pres.ShapeType.roundRect,{x,y:4.7,w:2.9,h:1.55,rectRadius:0.06,fill:{color:C.background2},line:{type:'none'},objectName:'col-card-'+a[0]}); num(s,a[0],x+0.35,4.7+0.35,0.4);
    s.addText(a[1],{x:x+0.7,y:4.8,w:2.1,h:0.5,fontSize:16,bold:true,color:C.text2,valign:'middle',margin:0,isTextBox:true}); s.addText(a[2],{x:x+0.15,y:5.3,w:2.6,h:0.9,fontSize:12,color:C.text1,valign:'top',margin:0,isTextBox:true}); });
  s.addText(T('判定は原子の座標からの幾何学的な基準（距離・角度）です。距離の基準は「解析」タブで変えられます。','Interactions are assigned from the coordinates by geometric criteria (distances and angles). The distance criteria can be changed in the Analysis tab.'),{x:0.6,y:6.45,w:12.1,h:0.4,fontSize:13,color:C.accent4,margin:0,isTextBox:true}); }
// 10 menu
{ const s=content(T('右クリックでメニューを出す','Right-click for the menu')); const r=R('menu'); const ys=TX.menuY.split(' | ').map(a=>+a.slice(a.lastIndexOf('@')+1));
  const cx=Math.max(0,Math.min(420,r.menu[0]-330)), mx=r.menu[0]-17;
  shot(s,{img:'menu',crop:[cx,0,780,675],x:IX,y:IY,w:6.3,h:5.4,rects:r,marks:[{n:1,at:[mx,ys[2]]},{n:2,at:[mx,ys[13]]},{n:3,at:[mx,(ys[15]+ys[16])/2]},{n:4,at:[mx,ys[17]+6]},{n:5,at:[mx,ys[19]+6]},{n:6,at:[mx,ys[24]]}]});
  const Lm=EN?[[1,'Always show','Sticks, ball & stick, CPK, surface'],[2,'Colour / Add labels','Applies to the selected residues only'],[3,'Centre here / Zoom here','Set the view'],[4,'Add the residues within 5 Å','Select the neighbours too'],[5,'Save selection','Name it and recall it later'],[6,'Chain: style, colour, hide','Applies to the whole chain of that residue']]
   :[[1,'常に表示','スティック・ボール＆スティック・CPK・表面'],[2,'色を変える／ラベルを付ける','選んだ残基だけに効きます'],[3,'ここを中心に／ここにズーム','視点を合わせる'],[4,'周囲 5 Å も選択に加える','周りの残基ごと選ぶ'],[5,'選択を保存','名前を付けてあとで呼び出す'],[6,'Chain の表示形式・色・隠す','その残基がある Chain 全体に効きます']];
  steps(s,Lm.map(a=>({n:a[0],t:a[1],d:a[2],h:0.68})),7.4,IY,5.3,0.1);
  note(s,T('タブレットでは長押しで同じメニューが出ます。','On a tablet, a long press opens the same menu.'),7.4,6.3,5.3,0.55); }
// 11 colour by
{ const s=content(T('色分けを変える','Change the colour scheme')); const r=R('color');
  shot(s,{img:'color',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'colorBy'},{key:'stColor'}],marks:[{n:1,key:'colorBy',side:'r'},{n:2,key:'stColor',side:'l'}]});
  steps(s,EN?[{n:1,t:'"Colour of all structures"',d:'Applies to every open structure. Shown: secondary structure (helix red, β strand sky blue).',h:1.3},{n:2,t:'"Colour of this structure"',d:'Inside "Open colours & style". Changes that structure only.',h:1.05}]
   :[{n:1,t:'「すべての構造の色」',d:'開いている構造すべてに効きます。図は「二次構造」（ヘリックス赤・β ストランド水色）。',h:1.3},{n:2,t:'「この構造の色」',d:'「色・表示形式を開く」の中。その構造だけを変えます。',h:1.05}],9.3,IY,3.4,0.15);
  s.addText([{text:T('選べる色分け','Schemes'),options:{bold:true,fontSize:14,color:C.text2,breakLine:true}},{text:T('Chain ごと ／ N 末→C 末 ／ 二次構造 ／ アミノ酸の種類 ／ 電荷 ／ 極性','by chain / N→C / secondary structure / amino-acid type / charge / polarity'),options:{fontSize:13,color:C.text1}}],{x:9.3,y:4.2,w:3.4,h:1.2,valign:'top',margin:0,isTextBox:true,paraSpaceAfter:4});
  note(s,T('ほかの色分けのあいだ，Chain の色見本は薄くなり，下に今の色分けの帯が出ます。「Chain ごと」に戻すと，その色に戻ります。','While another scheme is on, the chain swatches are faded with a band of that scheme below; "by chain" brings their colours back.'),9.3,5.55,3.4,1.4); }
// 12 style / surface
{ const s=content(T('表示形式と分子表面','Styles and molecular surfaces')); const r=R('surf');
  shot(s,{img:'surf',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'rep'},{key:'surf'},{rect:[23,130,335,103],n:'sc'}],marks:[{n:1,key:'rep',side:'b'},{n:2,key:'surf',side:'r'},{n:3,at:[372,181]}]});
  steps(s,st3(EN?[['Choose a style','Cartoon, sticks, ball & stick, spheres (CPK) and more.'],['Tick "Surface"','Adds a molecular surface over the current style.'],['Surface type, detail, opacity','The surface follows the structure\'s colouring at first; it can also take one colour per chain, or be coloured by charge or hydrophobicity.']]
   :[['表示形式を選ぶ','カートゥーン，スティック，ボール＆スティック，球（CPK）など。'],['「表面」にチェック','今の表示に分子表面を重ねます。'],['表面の種類・細かさ・不透明度','色は初めは「この構造の色」に合わせます。Chain の単色，電荷，疎水性でも塗れます。']],[1.05,0.8,1.05]),9.3,IY,3.4,0.15);
  note(s,T('「一括」の行は全部の Chain，その下は Chain ごと。左端のチェックを外すとその Chain を隠します。','The "All" row sets every chain; the rows below set one chain each. Untick the box at the left to hide a chain.'),9.3,5.55,3.4,1.3); }
// 13 sequence
section(T('選ぶ・測る','Selecting and measuring'));
{ const s=content(T('配列から選ぶ','Select in the sequence')); const r=R('seq'); const dr=[r.sa[0],r.sa[1],r.sz[0]+r.sz[2]-r.sa[0],r.sa[3]];
  shot(s,{img:'seq',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{rect:dr,n:'drag'},{key:'ck'}],marks:[{n:1,at:[dr[0]+dr[2]/2,dr[1]-18]},{n:2,at:[r.ck[0]+r.ck[2]/2,r.ck[1]-18]}]});
  steps(s,EN?[{n:1,t:'Drag along the sequence',d:'Selects that range of residues (shown: chain E 690–702). Click one letter for one residue.',h:1.3},{n:2,t:'Click a chain name',d:'Selects every residue of that chain.',h:0.8}]
   :[{n:1,t:'配列をドラッグする',d:'その範囲の残基をまとめて選びます（図は E 鎖 690–702）。1 文字をクリックすれば 1 残基。',h:1.3},{n:2,t:'Chain 名をクリックする',d:'その Chain の残基をすべて選びます。',h:0.8}],9.3,IY,3.4,0.12);
  note(s,T('Ctrl／⌘ を押しながら選ぶと，今の選択に追加されます。配列の文字は Chain と同じ色です。','Hold Ctrl/⌘ while selecting to add to the current selection. The letters have the colour of their chain.'),9.3,5.55,3.4,1.3); }
// 14 cysteines
{ const s=content(T('システインを探す','Find the cysteines')); const r=R('cys');
  shot(s,{img:'cys',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'fin'},{key:'fall'},...['hit0','hit1','hit2'].filter(k=>r[k]&&r[k][0]>400&&r[k][0]<1185).map(k=>({key:k})),{key:'selSave'}],marks:[{n:1,key:'fin',side:'l'},{n:2,key:'fall',side:'t'},{n:3,at:[r.hit1[0]+4,r.hit1[1]-18]},{n:4,key:'selSave',side:'t'}]});
  steps(s,EN?[{n:1,t:'Search for C (Ctrl/⌘+F)',d:'Type the one-letter code and press Enter. The count appears (1 / 3).',h:1.05},{n:2,t:'Press "Select all"',d:'All matches are selected and drawn as sticks.',h:0.8},{n:3,t:'Look at the marks',d:'Matches are marked in the sequence. All three are in FANCM (chain E).',h:1.05},{n:4,t:'"★ Save selection"',d:'Keep them, for example as "Cys".',h:0.8}]
   :[{n:1,t:'C を検索する（Ctrl／⌘＋F）',d:'1 文字表記で入力して Enter。一致の数が出ます（1 / 3）。',h:1.05},{n:2,t:'「すべて選択」を押す',d:'一致した残基がまとめて選ばれ，スティックで出ます。',h:0.8},{n:3,t:'印を見る',d:'配列の上に印が付きます。3 つとも FANCM（E 鎖）にあります。',h:1.05},{n:4,t:'「★ 選択を保存」',d:'「Cys」などの名前で残せます。',h:0.8}],9.3,IY,3.4,0.1);
  note(s,T('モチーフも探せます。例：N[^P][ST]（N-グリコシル化の候補）。X は任意の 1 残基。','Motifs work too, e.g. N[^P][ST] (N-glycosylation sequon). X is any residue.'),9.3,5.75,3.4,1.1); }
// 15 saved selection
{ const s=content(T('選択に名前を付けて残す','Name and keep a selection')); const r=R('grp');
  shot(s,{img:'grp',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'selSave'},{key:'grpTab'}],marks:[{n:1,key:'selSave',side:'t'},{n:2,key:'grpTab',side:'t'},{n:3,at:[420,r.bpane[1]+40]}]});
  steps(s,st3(EN?[['Press "★ Save selection"','With residues selected, press the button in the info bar.'],['"Selection history & saved" tab','Saved selections and recent selections (automatic) are listed.'],['Use a row','Press the name to select and zoom to those residues. ✎ renames; colour, style and thickness are here too.']]
   :[['「★ 選択を保存」を押す','残基を選んだ状態で，情報欄のボタンを押します。'],['「選択の履歴と保存」タブ','保存した選択と，最近の選択（自動）が並びます。'],['行を使う','名前を押すとその残基を選んで寄ります。✎ で名前，ほかに色・表示形式・太さ。']],[1.05,1.05,1.3]),9.3,IY,3.4,0.12);
  note(s,T('システインや界面の残基を保存しておくと，あとで 1 回押すだけで呼び出せます。','Save the cysteines or the interface residues once, and recall them later with one press.'),9.3,5.75,3.4,1.1); }
// 16 measure
{ const s=content(T('距離を測る','Measure a distance')); const r=R('meas'); const m=TX.measXY;
  shot(s,{img:'meas',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'measBtn'},{key:'mt'}],marks:[{n:1,key:'measBtn',side:'b'},{n:2,at:[(m[0].x+m[1].x)/2+34,(m[0].y+m[1].y)/2-22]},{n:3,key:'mt',side:'t'}]});
  steps(s,st3(EN?[['Press "📏 Measure"','While it is on, clicks measure. The list beside it switches between distance, angle and dihedral.'],['Click the atoms in turn','Two atoms for a distance. Shown: C:Arg18 NH2 and E:Asp793 OD1, 3.08 Å.'],['Check the Measurements tab','The values are listed. You can hide, clear or copy them.']]
   :[['「📏 測定」を押す','オンの間は，クリックが測定になります。左の欄で距離・角度・二面角を切り替え。'],['原子を順にクリックする','距離は 2 個。図は C:Arg18 NH2 と E:Asp793 OD1 で 3.08 Å。'],['「測定」タブで確かめる','測った値が並びます。隠す・消す・一覧のコピーができます。']],[1.3,1.05,1.05]),9.3,IY,3.4,0.12);
  note(s,T('Esc で測定をオフにします。測った値は画像にも入ります。','Esc turns measuring off. Measured values are included in exported images.'),9.3,5.75,3.4,1.1); }
// 17 png
section(T('図にする・残す','Figures and saving'));
{ const s=content(T('論文用の図を書き出す','Export a figure for a paper')); const r=R('png');
  shot(s,{img:'png',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'imgW'},{key:'imgDpi'},{key:'snap'},{key:'qPng'}],marks:[{n:1,key:'imgW',side:'l'},{n:2,key:'imgDpi',side:'l'},{n:3,key:'snap',side:'r'},{n:4,key:'qPng',side:'b'}]});
  steps(s,EN?[{n:1,t:'Final width',d:'85 mm (one column), 114 mm, 174 mm (two columns).',h:0.78},{n:2,t:'Resolution',d:'300, 600 or 900 dpi. The pixel size is shown below.',h:0.78},{n:3,t:'"Export PNG"',d:'Labels and measurements are included.',h:0.78},{n:4,t:'"⬇ PNG" at the top right',d:'Exports at once with the current settings.',h:0.78}]
   :[{n:1,t:'仕上がりの幅',d:'85 mm（1 段）・114 mm・174 mm（2 段）。',h:0.78},{n:2,t:'解像度',d:'300・600・900 dpi。下に画素数が出ます。',h:0.78},{n:3,t:'「PNG を書き出す」',d:'ラベルや測定値も画像に入ります。',h:0.78},{n:4,t:'右上の「⬇ PNG」',d:'今の設定のまま，すぐ書き出します。',h:0.78}],9.3,IY,3.4,0.1);
  note(s,T('場所：「表示・出力」タブ →「④ 画像の書き出し」。正確な幅は投稿先の規定を確かめます。','Where: Display & export tab → "④ Image export". Check the journal\'s guidelines for the exact width.'),9.3,5.55,3.4,1.3); }
// 18 session
{ const s=content(T('作業を残す・人に渡す','Keep your work and pass it on')); const r=R('ses');
  shot(s,{img:'ses',crop:FULL,x:IX,y:IY,w:8.4,h:5.4,rects:r,boxes:[{key:'saveSes'},{key:'shareBtn'},{key:'qSes'}],marks:[{n:1,key:'saveSes',side:'r'},{n:2,key:'shareBtn',side:'r'},{n:3,key:'qSes',side:'b'}]});
  steps(s,EN?[{n:1,t:'Save session (.json)',d:'Structures, colours, selections and the view in one file. Open it with "Open session…" in the Structures tab, or drop it on the page.',h:1.55},{n:2,t:'Share as a link',d:'A link that reproduces the current view. For structures opened by PDB ID.',h:1.05},{n:3,t:'"⬇ Session" at the top right',d:'Saves without opening the tab.',h:0.8}]
   :[{n:1,t:'セッションを保存（.json）',d:'構造・色・選択・視点をまとめて保存。開くときは「構造」タブの「セッションを開く…」か，ドラッグ＆ドロップ。',h:1.55},{n:2,t:'リンクで共有',d:'今の表示を再現するリンク。PDB ID で開いた構造が対象です。',h:1.05},{n:3,t:'右上の「⬇ セッション」',d:'タブを開かずに保存できます。',h:0.8}],9.3,IY,3.4,0.1);
  note(s,T('手元のファイルはリンクに入りません。そのときは .json を渡します。','Local files are not in the link. Pass the .json instead.'),9.3,5.75,3.4,1.1); }
// 19 trouble
{ const s=content(T('困ったとき','When something goes wrong')); const r=R('fix');
  shot(s,{img:'fix',crop:FULL,x:IX,y:IY,w:6.4,h:3.6,rects:r,boxes:[{key:'undo'},{key:'lookReset'}],marks:[{n:1,key:'undo',side:'b'},{n:2,key:'lookReset',side:'r'}]});
  const rows=EN?[['I want to undo','"↶ Undo" at the top right, or Ctrl/⌘+Z'],['The molecule left the screen','Double-click the background to fit everything'],['The look is still wrong','Display & export tab, bottom: "If the view goes wrong" → "Reset the display settings"'],['I want to continue from last time','"Restore the last session" shown on opening, or open a saved .json'],['What did I do?','The Log tab in the results panel']]
   :[['操作をやり直したい','右上の「↶ 戻す」，または Ctrl／⌘＋Z'],['分子が画面から消えた','背景をダブルクリックして全体表示に戻す'],['見た目がおかしいまま','「表示・出力」タブの一番下「表示がおかしいとき」→「表示の設定を初期状態に戻す」'],['前回の続きをしたい','開いたときの「前回の作業を復元」，または保存した .json を開く'],['何をしたか確かめたい','結果パネルの「操作の記録」タブ']];
  const hd=t=>({text:t,options:{bold:true,color:C.background1,fill:{color:C.text2}}});
  s.addTable([[hd(T('こんなとき','Situation')),hd(T('すること','What to do'))],...rows.map(a=>a.map((t,i)=>({text:t,options:{bold:i===0,color:C.text1}})))],{x:7.3,y:IY,w:5.4,colW:[1.9,3.5],fontSize:13,border:{type:'solid',color:C.background2,pt:1},margin:[0.05,0.1,0.05,0.1],valign:'middle',objectName:'trouble-table'});
  steps(s,EN?[{n:1,t:'Undo and redo',h:0.45},{n:2,t:'Reset the display settings',d:'Loaded structures and selections are kept.',h:0.8}]:[{n:1,t:'戻す・やり直す',h:0.45},{n:2,t:'表示の設定を初期状態に戻す',d:'読み込んだ構造や選択は消えません。',h:0.8}],IX,5.3,6.4,0.1); }
// 20 summary
{ const s=pres.addSlide({masterName:'DARK',sectionTitle:sec}); s.addText(T('まとめ','Summary'),{placeholder:'title'});
  const it=EN?[['Click to inspect','Clicking a residue shows its neighbours and interactions'],['Select by sequence, search and right-click','Save selections and recall them later'],['Keep the figure and the work','PNG (mm and dpi) and a session (.json)']]:[['クリックで調べる','残基をクリックすると，周りの残基と相互作用が出る'],['配列・検索・右クリックで選ぶ','選んだものは保存して，あとで呼び出す'],['図と作業を残す','PNG（mm・dpi 指定）とセッション（.json）']];
  it.forEach((a,i)=>{ const y=2.7+i*1.3; num(s,i+1,1.0,y+0.3,0.56); s.addText([{text:a[0],options:{bold:true,fontSize:20,color:C.background1,breakLine:true}},{text:a[1],options:{fontSize:15,color:C.accent5}}],{x:1.5,y,w:5.8,h:1.1,valign:'top',margin:0,isTextBox:true}); });
  s.addShape(pres.ShapeType.roundRect,{x:7.7,y:1.6,w:5.0,h:4.6,rectRadius:0.08,fill:{color:C.text1},line:{type:'none'},objectName:'next-card'});
  const nx=EN?['Overlaying electron density maps','Chain interfaces and buried surface area','2D interaction diagrams (ShikaPlot)','Superposition and per-residue deviation','Symmetry mates, mutations, scenes and movies']:['電子密度マップを重ねる','Chain 間の界面と埋没表面積','2D 相互作用図（ShikaPlot）','構造の重ね合わせと残基ごとのずれ','対称分子，変異，シーンと動画'];
  s.addText([{text:T('次は解析編','Next: analysis'),options:{bold:true,fontSize:20,color:C.accent1,breakLine:true}},...nx.map((t,i)=>({text:t,options:{bullet:true,breakLine:i<nx.length-1}}))],{x:8.0,y:1.9,w:4.4,h:4.0,fontSize:16,color:C.background1,valign:'top',margin:0,isTextBox:true,paraSpaceAfter:8});
  s.addText(T('ハンドアウトの演習シートで，今日の操作をもう一度やってみてください。','Try today\'s steps again with the exercise sheet in the handout.'),{x:0.7,y:6.6,w:12,h:0.4,fontSize:14,color:C.accent5,margin:0,isTextBox:true}); }

fs.mkdirSync(S+'crops',{recursive:true}); fs.writeFileSync(S+'crops.json',JSON.stringify(crops)); execFileSync('python3',[__dirname+'/crop.py',S,LIB.OUT+'img/']);
jobs.forEach(j=>j());
if(PAGE){ fs.writeFileSync(S+'page_'+LANG+'.json',JSON.stringify(pres.slides)); console.log('page data',LANG); }
else (async()=>{ fs.mkdirSync(LIB.OUT+'files',{recursive:true}); await pres.writeFile({fileName:OUT}); console.log('written',OUT); })();
