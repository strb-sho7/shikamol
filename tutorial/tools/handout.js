// Handout (A4 PDF): quick reference, reverse lookup and exercise sheet; plus the answer key.
const LANG=process.argv[2]||'ja'; const EN=LANG==='en'; const T=(j,e)=>EN?e:j;
const fs=require('fs'); const {chromium}=require('playwright');
const LIB=require('./lib.js'); const S=LIB.S+'/'; const OUT=LIB.OUT+'files/';
// The answer key is for instructors: it is written to the work folder, not to the published one.
const ANS=S+'answers/'; fs.mkdirSync(ANS,{recursive:true});
const R=n=>JSON.parse(fs.readFileSync(S+'shots/7da2_'+LANG+'/'+n+'.json','utf8'));
const b64=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
// figure: crop of a 1200x675 shot with frames and numbered marks (css px of the shot)
const fig=(img,crop,o={})=>{const [cx,cy,cw,ch]=crop; const pc=(v,t)=>(v/t*100).toFixed(3)+'%';
 const boxes=(o.boxes||[]).map(b=>`<i class="fr c${b[4]||1}" style="left:${pc(b[0]-cx-3,cw)};top:${pc(b[1]-cy-3,ch)};width:${pc(b[2]+6,cw)};height:${pc(b[3]+6,ch)}"></i>`).join('');
 const marks=(o.marks||[]).map(m=>`<b class="mk c${m[3]||1}" style="left:${pc(m[1]-cx,cw)};top:${pc(m[2]-cy,ch)}">${m[0]}</b>`).join('');
 return `<div class="fig" style="width:${o.w||'100%'};aspect-ratio:${cw}/${ch}"><div class="im" style="background-image:url(${b64(S+'shots/7da2_'+LANG+'/'+img+'.png')});background-size:${pc(1200,cw)} ${pc(675,ch)};background-position:${(cw===1200?0:cx/(1200-cw)*100).toFixed(3)}% ${(ch===675?0:cy/(675-ch)*100).toFixed(3)}%"></div>${boxes}${marks}</div>`;};
const n=(i,c=1)=>`<b class="mk in c${c}">${i}</b>`;
const css=`@page{size:A4;margin:14mm 14mm 14mm 14mm}*{box-sizing:border-box}body{font-family:${EN?"'Carlito','Calibri','Arial',sans-serif":"'IPAPGothic','Yu Gothic','Hiragino Kaku Gothic ProN',sans-serif"};font-size:9.5pt;line-height:1.45;color:#1B262C;margin:0}
h1{font-size:19pt;margin:0 0 1mm;color:#14323A}h2{font-size:12pt;margin:3.5mm 0 1.5mm;color:#14323A;background:#EEF3F2;padding:1.2mm 3mm;border-radius:1.5mm}
.sub{color:#5B6C73;font-size:9.5pt;margin:0 0 3mm}.page{page-break-after:always}.page:last-child{page-break-after:auto}
table{border-collapse:collapse;width:100%}td,th{border:0.3mm solid #D5E8E5;padding:0.8mm 2mm;vertical-align:top;text-align:left}th{background:#14323A;color:#fff;font-weight:bold}td:first-child{font-weight:bold;white-space:nowrap}
.fig{position:relative;border-radius:1.5mm;overflow:hidden}.im{position:absolute;inset:0;background-repeat:no-repeat}
.fr{position:absolute;border:0.6mm solid #E8872B;border-radius:1mm}.mk{position:absolute;transform:translate(-50%,-50%);width:5.4mm;height:5.4mm;border-radius:50%;background:#E8872B;color:#fff;font-size:9pt;line-height:5.4mm;text-align:center;border:0.3mm solid #fff;font-style:normal}
.mk.in{position:static;display:inline-block;transform:none;vertical-align:middle;margin-right:1.5mm;width:5mm;height:5mm;line-height:5mm}
.c2{border-color:#1F7A74}.mk.c2{background:#1F7A74;border-color:#fff}.c3{border-color:#C7457A}.mk.c3{background:#C7457A;border-color:#fff}
.cols{display:flex;gap:5mm}.cols>div{flex:1}.note{background:#EEF3F2;border-radius:1.5mm;padding:2mm 3mm;font-size:9.5pt;margin-top:3mm}
.ex{border:0.3mm solid #B9C9C6;border-radius:2mm;padding:1.8mm 3.5mm;margin:0 0 2mm;break-inside:avoid}.ex h3{font-size:11.5pt;margin:0 0 1mm;color:#14323A}.ex h3 .box{display:inline-block;width:4mm;height:4mm;border:0.4mm solid #14323A;border-radius:0.6mm;vertical-align:-0.6mm;margin-right:2mm}
.ex ol{margin:0 0 1.5mm;padding-left:5.5mm}.q{background:#FBF1E4;border-radius:1.2mm;padding:1.5mm 2.5mm;margin-top:1.5mm}.q b{color:#B4601A}.ans{border-bottom:0.3mm solid #5B6C73;height:6.5mm;margin-top:1mm}.a{color:#B4601A;font-weight:bold;margin-top:1mm}
.name{display:flex;gap:6mm;font-size:10pt;margin:1mm 0 3mm}.name span{flex:1;border-bottom:0.3mm solid #5B6C73;padding-bottom:1mm}
.foot{color:#5B6C73;font-size:8.5pt;margin-top:3mm}kbd{border:0.25mm solid #8a9aa0;border-radius:0.8mm;padding:0 1.2mm;font-family:inherit;font-size:9pt;background:#fff}code{font-family:inherit;background:#EEF3F2;padding:0 1mm;border-radius:0.8mm}`;

const ov=R('ov'), ck=R('click2'), ms=R('meas'), TX=R('txt');
const K=(...k)=>k.map(x=>`<kbd>${x}</kbd>`).join('＋'.replace('＋',EN?'+':'＋'));
const CM='<kbd>Ctrl</kbd>/<kbd>⌘</kbd>';
const tb=rows=>rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
const URL='https://strb-sho7.github.io/shikamol/';
const p1=`<div class="page"><h1>${T('ShikaMol 早見表（基礎編）','ShikaMol quick reference (basics)')}</h1><p class="sub">${T(`開く：<code>${URL}</code>　今日の構造：末尾に <code>?pdb=7DA2</code> を付ける。インストール不要（Chrome・Edge・Safari・Firefox の最新版）。`,`Open: <code>${URL}</code>  Today's structure: add <code>?pdb=7DA2</code> at the end. Nothing to install (current Chrome, Edge, Safari, Firefox).`)}</p>
<h2>${T('画面の 3 つの部分','The three parts of the screen')}</h2>
${fig('ov',[0,0,1200,675],{w:'84%',boxes:[[...ov.side,1],[387,0,813,469,2],[387,477,813,198,3]],marks:[[1,190,560,1],[2,640,60,2],[3,1150,640,3]]})}
<table style="margin-top:2.5mm"><tr><td>${n(1)}${T('操作パネル','Control panel')}</td><td>${T('タブは「構造」「解析」「電子密度」「表示・出力」。読み込みと設定。','Tabs: Structures, Analysis, Density, Display &amp; export. Loading and settings.')}</td></tr><tr><td>${n(2,2)}${T('分子表示画面','Molecule window')}</td><td>${T('分子を回す・クリックする。右上に PNG・セッション・戻す・測定・全画面のボタン。','Rotate and click the molecule. Top right: PNG, Session, Undo, Measure, Full screen.')}</td></tr><tr><td>${n(3,3)}${T('結果パネル','Results panel')}</td><td>${T('配列，相互作用，選択の履歴と保存，測定，図の説明文，操作の記録。','Sequence, Interactions, Selection history &amp; saved, Measurements, Figure text, Log.')}</td></tr></table>
<div class="cols"><div><h2>${T('マウス（ShikaMol 標準）','Mouse (ShikaMol standard)')}</h2><table>${tb(EN?[
['Left drag','Rotate'],['Right drag','Move (pan)'],['Wheel','Zoom'],['Click the wheel','Centre on that atom'],['Click a residue','Select (shows residues within 5 Å and interactions)'],[CM+' + click','Add to the selection'],['<kbd>Shift</kbd> + click','Add from the previous residue up to this one'],['Right-click','Menu (style, colour, labels …)'],['Click the background','Remove the light-blue outline only'],['Double-click the background','Clear the selection and fit all']]:[
['左ドラッグ','回転'],['右ドラッグ','平行移動'],['ホイール','ズーム'],['ホイールをクリック','その原子を中心に'],['残基をクリック','選択（周囲 5 Å と相互作用を表示）'],[CM+'＋クリック','選択に追加'],['<kbd>Shift</kbd>＋クリック','前の残基からそこまでを追加'],['右クリック','メニュー（表示・色・ラベルなど）'],['背景をクリック','水色の印だけ消す'],['背景をダブルクリック','選択を消して全体表示']])}</table></div>
<div><h2>${T('キーボード','Keyboard')}</h2><table>${tb(EN?[[CM+' + <kbd>Z</kbd>','Undo (with <kbd>Shift</kbd>: redo)'],['<kbd>F</kbd>','Full screen (<kbd>Esc</kbd> to go back)'],[CM+' + <kbd>F</kbd>','Search in the sequences'],['<kbd>Esc</kbd>','Turn off measuring / box select']]:[[CM+'＋<kbd>Z</kbd>','1 つ前に戻す（<kbd>Shift</kbd> も押すとやり直し）'],['<kbd>F</kbd>','全画面（<kbd>Esc</kbd> で戻る）'],[CM+'＋<kbd>F</kbd>','配列を検索'],['<kbd>Esc</kbd>','測定・範囲選択をオフ']])}</table>
<h2>${T('タブレット','Tablet')}</h2><table>${tb(EN?[['One finger','Rotate'],['Two fingers','Zoom and move'],['Long press','Same menu as right-click'],['Double tap (background)','Fit all']]:[['1 本指','回転'],['2 本指','ズームと移動'],['長押し','右クリックと同じメニュー'],['ダブルタップ（背景）','全体表示']])}</table>
<div class="note">${T('PyMOL と同じマウス操作にもできます：「表示・出力」タブ →「操作方法」→「PyMOL 互換」。','PyMOL-style mouse controls are available: Display &amp; export tab → "Controls".')}</div></div></div></div>`;
const rows=EN?[
['Open a structure','Structures tab → type a PDB ID → "Load". Drop a local .pdb / .cif anywhere on the page'],
['Open an AlphaFold model','Type a UniProt ID (e.g. P04637) in the PDB ID field'],
['Fit the whole molecule','Double-click the background'],
['Set the colour of a chain','"Open colours &amp; style" → the colour swatch in the chain\'s row → pick a colour, or type a code after "Other:" and press "Apply"'],
['Change the colour scheme','Structures tab, "Colour of all structures" (per structure: "Colour of this structure" inside "Open colours &amp; style")'],
['Change the style (sticks …)','"Open colours &amp; style" → "Style" in the chain table. Or the right-click menu'],
['Add a molecular surface','Tick "Surface" in the chain table'],
['Hide a chain','Untick the box at the left of the chain table'],
['See what is around a residue','Click the residue → Interactions tab in the results panel'],
['Do not draw the neighbours','"Within 5 Å: ON / OFF" at the bottom left of the molecule window'],
['Select a range','Drag along the sequence in the results panel. Click a chain name for the whole chain'],
['Find residues or a motif (e.g. every Cys)',CM+' + <kbd>F</kbd> → type one-letter codes (C) → <kbd>Enter</kbd> → "Select all"'],
['Keep a selection','"★ Save selection" in the info bar → "Selection history &amp; saved" tab'],
['Label a residue','Right-click → "Add labels"'],
['Measure a distance or angle','"📏 Measure" at the top right → click the atoms in turn → Measurements tab'],
['Export a figure','Display &amp; export tab → "④ Image export" (width in mm, dpi). Or "⬇ PNG" at the top right'],
['Save your work','"⬇ Session" at the top right (.json). To open it, drop the .json on the page'],
['Show the current view to someone','Display &amp; export tab → "⑤ Save &amp; share" → "Share this view as a link"']]:[
['構造を開く','「構造」タブ → PDB ID を入力 →「読込」。手元の .pdb / .cif は画面にドラッグ＆ドロップ'],
['AlphaFold の予測構造を開く','PDB ID の欄に UniProt ID（例 P04637）を入力'],
['全体表示に戻す','背景をダブルクリック'],
['Chain の色を決める','「色・表示形式を開く」→ Chain の行の色の四角 → 色を選ぶ。「その他:」に色コードを入れて「適用」でも可'],
['色分けを変える','「構造」タブの「すべての構造の色」（構造ごとは「色・表示形式を開く」の中の「この構造の色」）'],
['表示形式を変える（スティックなど）','「色・表示形式を開く」→ Chain の表の「表示形式」。または右クリックメニュー'],
['分子表面を出す','Chain の表の「表面」にチェック'],
['Chain を隠す','Chain の表の左端のチェックを外す'],
['残基の周りと相互作用を見る','残基をクリック → 結果パネルの「相互作用」タブ'],
['周りの残基を出さない','分子表示画面左下の「周囲 5 Å 表示 ON／OFF」'],
['範囲をまとめて選ぶ','結果パネルの配列をドラッグ。Chain 名をクリックで Chain 全体'],
['残基やモチーフを探す（例：Cys を全部）',CM+'＋<kbd>F</kbd> → 1 文字表記で入力（C）→ <kbd>Enter</kbd> →「すべて選択」'],
['選択を残す','情報欄の「★ 選択を保存」→「選択の履歴と保存」タブ'],
['残基にラベルを付ける','右クリック →「ラベルを付ける」'],
['距離・角度を測る','右上の「📏 測定」→ 原子を順にクリック →「測定」タブ'],
['図を書き出す','「表示・出力」タブ →「④ 画像の書き出し」（幅 mm・dpi）。右上の「⬇ PNG」でも可'],
['作業を保存する','右上の「⬇ セッション」（.json）。開くときは .json をドラッグ＆ドロップ'],
['今の表示を人に見せる','「表示・出力」タブ →「⑤ 保存と共有」→「🔗 今の表示をリンクで共有」']];
const tr=EN?[
['I want to undo','"↶ Undo" at the top right, or '+CM+' + <kbd>Z</kbd>'],
['The molecule left the screen','Double-click the background'],
['The look is still wrong','Display &amp; export tab, bottom: "If the view goes wrong" → "Reset the display settings" (structures and selections are kept)'],
['I want to continue from last time','"Restore the last session" shown on opening, or open a saved .json'],
['What did I do?','The Log tab in the results panel (errors are counted on the tab)'],
['The structure does not load','Check the PDB ID and the network (public data are fetched from RCSB PDB and others)']]:[
['操作をやり直したい','右上の「↶ 戻す」，または '+CM+'＋<kbd>Z</kbd>'],['分子が画面から消えた','背景をダブルクリック'],['見た目がおかしいまま','「表示・出力」タブの一番下「表示がおかしいとき」→「表示の設定を初期状態に戻す」（構造と選択は残る）'],['前回の続きをしたい','開いたときに出る「前回の作業を復元」，または保存した .json を開く'],['何をしたか確かめたい','結果パネルの「操作の記録」タブ（エラーがあると ⚠ と数が付く）'],['構造が読み込めない','PDB ID の打ち間違いと，ネットワークを確かめる（RCSB PDB などの公開データを取りに行きます）']];
const p2=`<div class="page"><h1>${T('やりたいこと → どこを押すか','What I want to do → where to press')}</h1><p class="sub">${T('「タブ」は操作パネルのタブ，「右上」は分子表示画面の右上のボタンです。','"Tab" means a tab of the control panel; "top right" means the buttons at the top right of the molecule window.')}</p>
<table><tr><th style="width:38%">${T('やりたいこと','What I want to do')}</th><th>${T('操作','How')}</th></tr>${rows.map(r=>`<tr><td style="white-space:normal">${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>
<h2>${T('困ったとき','When something goes wrong')}</h2><table><tr><th style="width:38%">${T('こんなとき','Situation')}</th><th>${T('すること','What to do')}</th></tr>${tr.map(r=>`<tr><td style="white-space:normal">${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>
<div class="note">${T('自動保存はブラウザの中だけです。履歴やサイトデータを消すと消え，プライベートブラウズでは残りません。残したい作業はセッション（.json）に保存してください。手元から読み込んだファイルはブラウザの外に送られません。','Automatic saving stays inside the browser: it is lost when the history or site data are cleared, and it is not kept in private browsing. Save a session (.json) for work you want to keep. Files loaded from your computer are not sent out of the browser.')}</div></div>`;
const EX=EN?[
 ['Open',[`Open <code>${URL}?pdb=7DA2</code>.`,'Press "Open colours &amp; style" in the Structures tab and look at the chain table.'],'How many chains are there? What is each molecule called?','5 chains. A and C: Centromere protein S (CENP-S); B and D: Centromere protein X (CENP-X); E: Fanconi anemia group M protein (FANCM, 132 residues in the model). No DNA or ligands; waters only.'],
 ['Move',['Left drag to rotate, wheel to zoom, right drag to move.','Double-click the background to fit the whole molecule.','Turn it with the turn pad at the top right.'],'Which key shows only the molecule window, filling the screen?','F (Esc to go back).'],
 ['Set the chain colours',['In the chain table, press the colour swatch of chain A and pick magenta. Do the same for chain C.','Make chains B and D cyan.','For chain E, type <code>#4d4d4d</code> after "Other:" and press "Apply" (dark grey).'],'How many copies of CENP-S, CENP-X and FANCM are in this model?','CENP-S 2 (A, C), CENP-X 2 (B, D), FANCM 1 (E): one MHF tetramer with one FANCM fragment.'],
 ['Find the cysteines',['Press '+CM+' + <kbd>F</kbd>, type <code>C</code> and press <kbd>Enter</kbd>.','Press "Select all", then "★ Save selection". In the "Selection history &amp; saved" tab, name it "Cys" with ✎.'],'How many cysteines are there? In which chain, and which residue numbers?','3, all in FANCM (chain E): Cys679, Cys759, Cys779. CENP-S and CENP-X have no cysteine in this model.'],
 ['Click a residue and read its interactions',['Clear the search field and double-click the background.','In the sequence of the results panel, click residue 18 (R) of chain C.','Open the Interactions tab.'],'How many interactions are listed? Which residues form salt bridges with C:Arg18?','22 (9 shown; 13 between backbone atoms are hidden). E:Asp793 (C:ARG18 NH2 ⇄ E:ASP793 OD1, 3.08 Å, also a hydrogen bond) and E:Glu792 (NH1 ⇄ OE2, 4.59 Å): CENP-S Arg18 holds acidic residues of FANCM.'],
 ['Measure a distance',['Rotate until the tip of the C:Arg18 side chain and the tip of E:Asp793 are both visible.','Press "📏 Measure" at the top right, then click NH2 of C:Arg18 and OD1 of E:Asp793 (pointing at an atom shows its name).','Press <kbd>Esc</kbd> to stop measuring.'],'What is the distance in Å? Does it agree with the Interactions tab?','3.08 Å, the same as the salt-bridge row of the list.'],
 ['Select a range and save it',['In the sequence, drag from residue 690 to 702 of chain E.','Press "★ Save selection" and open the "Selection history &amp; saved" tab.','Name it with ✎ and try another colour.'],'How many residues did you select?','13 residues (E:690–702).'],
 ['Export a figure',['Double-click the background and choose the orientation you want to show.','Display &amp; export tab → "④ Image export": width 85 mm, 600 dpi.','Press "Export PNG".'],'How many pixels wide is the image in the "Output:" line?','2,008 px (85 mm × 600 dpi ÷ 25.4). The height depends on the shape of the window.'],
 ['Keep your work',['Save a .json with "⬇ Session" at the top right.','Reload the page and drop the saved .json on it.'],'Did the colours, selections and view come back? Write down anything that did not.','Structure, chain colours, styles, saved selections and view come back (measurements too).'],
]:[
 ['開く',[`<code>${URL}?pdb=7DA2</code> を開く。`,'「構造」タブの「色・表示形式を開く」を押して，Chain の表を見る。'],'Chain は何本ありますか。それぞれの分子名は？','5 本。A・C は Centromere protein S（CENP-S），B・D は Centromere protein X（CENP-X），E は Fanconi anemia group M protein（FANCM，モデルは 132 残基）。DNA やリガンドはなく，水だけ。'],
 ['動かす',['左ドラッグで回す。ホイールで寄る。右ドラッグで動かす。','背景をダブルクリックして全体表示に戻す。','右上の十字キーで回してみる。'],'分子表示画面だけを画面いっぱいにするキーは？','F（Esc で戻る）。'],
 ['Chain の色を決める',['Chain の表で A 鎖の色の四角を押し，マゼンタを選ぶ。C 鎖も同じにする。','B 鎖と D 鎖をシアンにする。','E 鎖は「その他:」に <code>#4d4d4d</code> と入れて「適用」を押す（濃いグレー）。'],'このモデルに CENP-S，CENP-X，FANCM はそれぞれ何分子ありますか。','CENP-S 2（A・C），CENP-X 2（B・D），FANCM 1（E）。MHF の四量体 1 つに FANCM の断片が 1 本。'],
 ['システインを探す',[CM+'＋<kbd>F</kbd> を押し，<code>C</code> と入力して <kbd>Enter</kbd>。','「すべて選択」→「★ 選択を保存」を押す。「選択の履歴と保存」タブで ✎ を押し，名前を「Cys」にする。'],'システインは何個ありますか。どの Chain の何番ですか。','3 個。すべて FANCM（E 鎖）の Cys679，Cys759，Cys779。このモデルの CENP-S と CENP-X にシステインはない。'],
 ['残基をクリックして相互作用を見る',['検索欄を消し，背景をダブルクリックして全体表示に戻す。','結果パネルの配列で，C 鎖の 18 番（R）をクリックする。','「相互作用」タブを開く。'],'相互作用は何件ですか。C 鎖 Arg18 と塩橋を作っている残基は？','22 件（主鎖どうしの 13 件を除いて 9 件を表示）。E 鎖の Asp793（C:ARG18 NH2 ⇄ E:ASP793 OD1，3.08 Å，水素結合でもある）と Glu792（NH1 ⇄ OE2，4.59 Å）。CENP-S の Arg18 が FANCM の酸性残基をつかんでいる。'],
 ['距離を測る',['分子を回して，C 鎖 Arg18 の側鎖の先と E 鎖 Asp793 の側鎖の先が見える向きにする。','右上の「📏 測定」を押し，C:Arg18 の NH2 と E:Asp793 の OD1 を順にクリックする（原子にカーソルを合わせると名前が出ます）。','<kbd>Esc</kbd> で測定をオフにする。'],'距離は何 Å ですか。「相互作用」タブの値と合いますか。','3.08 Å。一覧の塩橋の行（3.08 Å）と一致する。'],
 ['範囲を選んで保存する',['結果パネルの配列で，E 鎖の 690 番から 702 番までをドラッグする。','情報欄の「★ 選択を保存」を押し，「選択の履歴と保存」タブを開く。','✎ で名前を付け，色を変えてみる。'],'選んだ残基は何残基ですか。','13 残基（E:690–702）。'],
 ['図を書き出す',['背景をダブルクリックして全体表示に戻し，見せたい向きにする。','「表示・出力」タブ →「④ 画像の書き出し」で，幅 85 mm・600 dpi にする。','「PNGを書き出す」を押す。'],'「出力:」の行に出る画像の横幅は何 px ですか。','2,008 px（85 mm × 600 dpi ÷ 25.4）。高さは画面の縦横比で変わる。'],
 ['作業を残す',['右上の「⬇ セッション」で .json を保存する。','ページを読み込み直し，保存した .json を画面にドラッグ＆ドロップする。'],'色・選択・視点は元に戻りましたか。戻らなかったものがあれば書いてください。','構造・Chain の色・表示形式・保存した選択・視点が戻る（測定も戻る）。'],
];
const exs=(ans,from,to)=>EX.slice(from,to).map((e,i)=>`<div class="ex"><h3><span class="box"></span>${from+i+1}${T('．','. ')}${e[0]}</h3><ol>${e[1].map(s=>`<li>${s}</li>`).join('')}</ol><div class="q"><b>${T('問い','Question')}</b>　${e[2]}${ans?`<div class="a">${T('答え：','Answer: ')}${e[3]}</div>`:'<div class="ans"></div>'}</div></div>`).join('');
const cx=TX.clickXY, mx=TX.measXY[1];
const sheet=ans=>`<div class="page"><h1>${T('演習シート：7DA2 で一通りやってみる','Exercise sheet: the whole way through with 7DA2')}${ans?T('（解答例）',' (answers)'):''}</h1><p class="sub">${T('題材：PDB 7DA2（ニワトリ FANCM–MHF 複合体，X 線，2.79 Å）。できたら □ に印を付け，問いの答えを書き込みます。','Example: PDB 7DA2 (chicken FANCM–MHF complex, X-ray, 2.79 Å). Tick the box when done and write your answer.')}</p>${ans?'':`<div class="name"><span>${T('学籍番号','Student ID')}</span><span>${T('氏名','Name')}</span><span>${T('日付','Date')}</span></div>`}
<div class="cols" style="margin:0 ${ans?16:14}% 2mm"><div>${fig('click2',[387,0,813,469],{boxes:[ck.info],marks:[[5,cx.x-34,cx.y+30]]})}</div><div>${fig('meas',[387,0,813,469],{boxes:[ms.measBtn],marks:[[6,mx.x+40,mx.y+34]]})}</div></div>
${exs(ans,0,SPLIT)}</div><div class="page">${exs(ans,SPLIT,9)}
<div class="note"><b>${T('うまくいかないとき','If it does not work')}</b>　${T('右上の「↶ 戻す」（'+CM+'＋<kbd>Z</kbd>）で 1 つずつ戻せます。分子が見えなくなったら背景をダブルクリック。','"↶ Undo" at the top right ('+CM+' + <kbd>Z</kbd>) goes back one step at a time. If the molecule is gone, double-click the background.')}${ans?'':'<br><b>'+T('発展','Next')+'</b>　'+T('自分の研究テーマのタンパク質の PDB ID で，3〜8 をもう一度やってみましょう。','Do 3 to 8 again with the PDB ID of a protein from your own project.')}</div>
${ans?`<p class="foot">${T('解答の数値は，2026 年 12 月時点の ShikaMol で 7DA2 を初期設定のまま操作して確かめたものです。判定条件（「解析」タブ）を変えると件数は変わります。','The numbers were checked with ShikaMol as of December 2026, 7DA2 and the default settings. Changing the criteria (Analysis tab) changes the counts.')}</p>`:''}</div>`;
const SPLIT=+(process.argv[3]||4);
const html=body=>`<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`;
(async()=>{const b=await chromium.launch();
 for(const [name,body] of [['shikamol-basics-handout-'+LANG+'.pdf',p1+p2+sheet(false)],['shikamol-basics-answers-'+LANG+'.pdf',sheet(true)]]){
  const p=await b.newPage(); await p.setContent(html(body),{waitUntil:'load'}); await p.pdf({path:(/answers/.test(name)?ANS:OUT)+name,format:'A4',printBackground:true,preferCSSPageSize:true}); await p.close(); }
 await b.close(); console.log('pdf ok');})();
