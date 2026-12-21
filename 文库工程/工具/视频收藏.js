
// 视频收藏独立于书架标记。位置以原始段号及 UTF-16 字符偏移保存，与 DOM Range 一致。
const videoStore='shijuan.video.1';
const videos=new Map();
const videoId=v=>v.side?[v.key,v.side,v.start,v.from,v.end,v.to].join('|'):v.key;
const clipSide=v=>v.side==='original'?'原文':v.side==='modern'&&hasStudy(itemMap.get(v.key))?'疏读':'白话';
const scopeOf=v=>!v.side?'整篇':clipSide(v)+' · 第 '+v.start+(v.start===v.end?'':'–'+v.end)+' 段';
const videoUrl=v=>{
 const c=itemMap.get(v.key);
 return v.side?readUrl(c,v.start,{side:v.side,clip:[v.from,v.end,v.to].join('-')}):readUrl(c);
};
function restoreVideos(items){
 if(!Array.isArray(items))throw Error('视频收藏格式错误');
 return items.map(v=>{
  if(!itemMap.get(v?.key)?.book||!Number.isFinite(v.at)||typeof v.note!=='string')throw Error('选题信息无效');
  const data={key:v.key,at:v.at,updated:Number(v.updated)||v.at,note:v.note};
  if(!v.side)return data;
  const {start,end,from,to,side,text}=v;
  if(!['original','modern','plain'].includes(side)||typeof text!=='string'||!text.trim()||
    ![start,end,from,to].every(Number.isSafeInteger)||start<1||end<start||from<0||to<0||
    (start===end&&from>=to))throw Error('选段位置无效');
  return {...data,start,end,from,to,side,text};
 });
}
let videoStorageOK=true;
function readVideoStore(raw){
 const data=restoreVideos(JSON.parse(raw||'[]'));
 videos.clear();
 for(const v of data)videos.set(videoId(v),v);
}
try{readVideoStore(localStorage.getItem(videoStore))}catch{videoStorageOK=false}
function persistVideos(){
 try{
  if(!videoStorageOK)throw Error();
  localStorage.setItem(videoStore,JSON.stringify([...videos.values()]));
  return true;
 }catch{
  toast('视频收藏仅在当前页面有效，请先导出书架备份。');
  return false;
 }
}
function mergeVideos(items){
 for(const v of restoreVideos(items)){
  const id=videoId(v);
  if(!videos.has(id)||videos.get(id).updated<v.updated)videos.set(id,v);
 }
 persistVideos();
}
function videoButton(c,compact=false){
 const saved=videos.has(c.key);
 const label=saved?'已收藏整篇':'收藏整篇';
 return button('videoChapter',icon(saved?'check':'film',17)+(compact?'':label),c.key,
  (compact?'symbol':'btn small')+' videoBtn'+(saved?' saved':''),saved?'编辑整篇视频收藏':'收藏整篇做视频');
}
function chapterActions(c){
 return `<div class="chapterActions">${videoButton(c,true)}${fav(c,true)}</div>`;
}
function readActions(c){
 return videoButton(c)+fav(c,true)+note(c)+a('#videos','视频收藏','plain')+a('#shelf','书架','plain');
}
function passageHead(c,p,side,label,text){
 const id=videoId({key:c.key,side,start:p,end:p,from:0,to:text.length});
 const saved=videos.has(id);
 return `<small class="passageHead"><span>${label}　${p}</span>${button('videoParagraph',icon(saved?'check':'film',15)+(saved?'已收藏此段':'收藏此段'),id,'plain'+(saved?' saved':''),label+'第 '+p+' 段 · 视频收藏')}</small>`;
}
function syncVideoButtons(){
 for(const el of $$('[data-act="videoChapter"]')){
  el.outerHTML=videoButton(itemMap.get(el.dataset.value),el.classList.contains('symbol'));
 }
 for(const el of $$('[data-act="videoParagraph"]')){
  const saved=videos.has(el.dataset.value);
  el.classList.toggle('saved',saved);
  el.innerHTML=icon(saved?'check':'film',15)+(saved?'已收藏此段':'收藏此段');
 }
}
window.addEventListener('storage',e=>{
 if(e.key!==videoStore)return;
 try{readVideoStore(e.newValue)}catch{return}
 if(page==='videos'||page==='shelf'){if(!dialog.open)refresh()}
 else syncVideoButtons();
});

// 只从同一侧的正文取字。对照排版下浏览器框选范围中还可能夹有另一侧和控件。
function extractClip(ps,v){
 const {start,end,from,to}=v,side=v.side==='original'?0:v.side==='plain'?2:1;
 if(side===2&&!itemMap.get(v.key)?.dualReading)return '';
 if(![start,end,from,to].every(Number.isSafeInteger)||start<1||end>ps.length||end<start||
    from<0||to<0||from>ps[start-1][side].length||to>ps[end-1][side].length)return '';
 return ps.slice(start-1,end).map((pair,i)=>pair[side].slice(i===0?from:0,start+i===end?to:undefined)).join('\n');
}
function readClip(c,ps){
 if(!P.clip||!['original','modern','plain'].includes(P.side))return null;
 const [from,end,to]=P.clip.split('-').map(Number);
 const v={key:c.key,side:P.side,start:Number(P.p),from,end,to};
 const text=extractClip(ps,v),saved=videos.get(videoId(v));
 return text&&(!saved||saved.text===text)?v:null;
}
function passageText(text,v,p,side){
 if(!v||p<v.start||p>v.end||side!==v.side)return styleText(text);
 const start=p===v.start?v.from:0,end=p===v.end?v.to:text.length;
 return esc(text.slice(0,start))+'<mark class="clipHit">'+esc(text.slice(start,end))+'</mark>'+esc(text.slice(end));
}
const selectionTool=document.createElement('button');
selectionTool.className='btn primary';
selectionTool.id='selectionTool';
selectionTool.innerHTML=icon('film')+'收藏选段';
selectionTool.hidden=true;
document.body.append(selectionTool);
let pendingClip=null;
function clearSelectionTool(){
 pendingClip=null;
 selectionTool.hidden=true;
}
function endpoint(node,offset){
 const el=node.nodeType===Node.TEXT_NODE?node.parentElement:node;
 const p=el?.closest('.passage > .original > p,.passage > .modern > p,.passage > .vernacular > p');
 if(!p)return null;
 const r=document.createRange();
 r.selectNodeContents(p);r.setEnd(node,offset);
 return {p:Number(p.closest('.passage').dataset.p),side:p.parentElement.className==='vernacular'?'plain':p.parentElement.className,offset:r.toString().length};
}
function followSelection(){
 if(!activeRead||dialog.open)return clearSelectionTool();
 const sel=window.getSelection();
 if(!sel?.rangeCount||sel.isCollapsed)return clearSelectionTool();
 const r=sel.getRangeAt(0);
 const left=endpoint(r.startContainer,r.startOffset),right=endpoint(r.endContainer,r.endOffset);
 if(!left||!right||left.side!==right.side)return clearSelectionTool();
 const v={key:activeRead.key,side:left.side,start:left.p,end:right.p,from:left.offset,to:right.offset};
 v.text=extractClip(cache.get(v.key),v);
 if(!v.text.trim())return clearSelectionTool();
 const rect=r.getBoundingClientRect(),bar=$('.readBar').getBoundingClientRect();
 if(rect.bottom<bar.bottom||rect.top>innerHeight)return clearSelectionTool();
 pendingClip=v;$("#notice").hidden=true;
 selectionTool.hidden=false;
 const width=selectionTool.offsetWidth,height=selectionTool.offsetHeight;
 const top=rect.top-height-10>bar.bottom?rect.top-height-10:rect.bottom+10;
 selectionTool.style.top=Math.min(top,innerHeight-height-16)+'px';
 selectionTool.style.left=Math.max(10,Math.min(innerWidth-width-10,(rect.left+rect.right-width)/2))+'px';
}
document.addEventListener('selectionchange',followSelection);
window.addEventListener('scroll',()=>{if(pendingClip)followSelection()},{passive:true});
window.addEventListener('resize',()=>{if(pendingClip)followSelection()});
selectionTool.addEventListener('pointerdown',e=>e.preventDefault());
selectionTool.onclick=()=>{
 if(!pendingClip)return;
 const v=pendingClip;
 window.getSelection().removeAllRanges();clearSelectionTool();
 addVideo(v);
};
function addVideo(v){
 const id=videoId(v);
 if(videos.has(id)){editVideo(id);return}
 const at=Date.now();
 videos.set(id,{...v,at,updated:at,note:''});
 syncVideoButtons();
 if(!persistVideos())return;
 toast(v.side?'选段已收藏':'整篇已收藏');
 $('#notice').insertAdjacentHTML('beforeend',button('videoEdit','写想法',id,'toastLink')+a('#videos','查看收藏','toastLink'));
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#notice').hidden=true,5500);
}
function editVideo(id){
 const v=videos.get(id);
 if(!v)return;
 $('#notice').hidden=true;
 const c=itemMap.get(v.key);
 popup(`<small>视频收藏　/　${esc(c.book.name)}　/　${scopeOf(v)}</small>
 <h2>${esc(c.title)}</h2>
 <blockquote class="excerpt">${esc(v.text||c.summary?.join('\n')||c.location)}</blockquote>
 <form id="idea"><label for="ideaNote">拍摄想法</label>
 <textarea id="ideaNote" rows="4" placeholder="想拍哪一个画面？用什么镜头、声音或转场？">${esc(v.note)}</textarea>
 <div class="actions"><button class="btn primary">保存想法</button>${button('close','取消')}${button('videoRemove','移出视频收藏',id,'more')}</div></form>`);
 $('#idea').onsubmit=e=>{
  e.preventDefault();
  videos.set(id,{...v,note:$('#ideaNote').value.trim(),updated:Date.now()});
  dialog.close();
  if(page==='videos')refresh();
  if(persistVideos())toast('拍摄想法已保存');
 };
 $('#ideaNote').focus({preventScroll:true});
}
function videoList(){
 const tokens=words();
 return [...videos.values()].filter(v=>{
  const c=itemMap.get(v.key);
  const haystack=field(c.book.name,c.title,c.location,c.themes,v.text,v.note,!v.side&&c.summary);
  return (!P.book||P.book===c.book.id)&&(!P.kind||(P.kind==='clip')===!!v.side)&&tokens.every(t=>haystack.includes(t));
 }).sort((a,b)=>b.at-a.at);
}
function videoRow(v){
 const c=itemMap.get(v.key),id=videoId(v),href=videoUrl(v);
 const text=v.text||c.summary?.join('\n')||'暂无篇章简介，打开查看原文。';
 return `<article class="videoRow">
 ${a(bookUrl(c.book),cover(c.book),'thumb')}
 <div class="videoBody"><small>${esc(c.book.name)}　/　${esc(c.location)}　·　${new Date(v.at).toLocaleDateString('zh-CN')}</small>
 <h3>${a(href,highlight(c.title))} ${badge(scopeOf(v),v.side?'green':'warn')}</h3>
 <div class="excerpt">${highlight(text)}</div>
 ${v.note?`<p class="ideaText"><b>拍摄想法</b>　${highlight(v.note)}</p>`:''}
 <div class="actions">${a(href,icon('book',16)+(v.side?'回看选段':'阅读整篇'),'btn small')+button('videoEdit',icon('note',16)+(v.note?'编辑想法':'写想法'),id,'btn small')+button('videoRemove','移除',id,'more')}</div>
 </div></article>`;
}
function videoPage(){
 const entries=videoList(),clips=count([...videos.values()],v=>v.side);
 const ids=new Set([...videos.values()].map(v=>itemMap.get(v.key).book.id));
 const head=title('视频收藏','为下一条视频留住想拍的场面。选中文本可以摘录几句话，也可以收藏整篇。',
  entries.length?button('videoExport','导出当前选题 · '+entries.length,'','btn primary'):'');
 if(!videos.size)return head+`<section class="paper empty videoEmpty">${icon('film',42)}<h3>从一个画面开始</h3>
 <p>在阅读页选中文字后点「收藏选段」，或直接点段首的「收藏此段」。</p>
 <p>整篇都想拍时，点「收藏整篇」。每条收藏都能单独记下拍摄想法。</p>
 <div class="actions">${a('#chapters','去挑一篇','btn primary')+a('#rank?type=short','浏览两分钟短片榜','btn')}</div></section>`;
 return head+pills('kind',[['chapter','整篇 '+(videos.size-clips)],['clip','选段 '+clips]],'全部 '+videos.size)+
 toolbar(select('book','全部作品',localBooks.filter(b=>ids.has(b.id)).map(b=>[b.id,b.name])),'书名、篇名、选段或拍摄想法')+
 `<div class="count">共 ${entries.length} 条　·　按收藏时间倒序　·　导出包含当前筛选的所有页</div>`+
 (entries.length?pages(entries,videoRow,10):empty('没有符合条件的视频收藏','#videos','清空筛选'));
}
function exportVideos(){
 const entries=videoList().map(v=>{
  const c=itemMap.get(v.key),b=c.book;
  return {
   作品:b.name,篇章:c.title,卷篇:c.location,作者:b.local.author,底本:b.local.edition,篇目标识:c.key,
   收藏范围:scopeOf(v),摘录:v.text,拍摄想法:v.note,简介:c.summary,题材:c.themes,译读状态:status(c),
   收藏时间:new Date(v.at).toISOString(),来源:c.sourceUrl,文库位置:'index.html'+videoUrl(v),
   独立卷页:c.readerHref+(v.side?'-p'+v.start:''),
  };
 });
 download('拾卷文库视频选题',{名称:'视频收藏',条目:entries});
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-act]');
 if(!btn)return;
 const {act,value:id}=btn.dataset;
 switch(act){
 case 'videoChapter':addVideo({key:id});break;
 case 'videoParagraph':{
  const [,side,p]=id.split('|'),start=Number(p),key=activeRead.key;
  const text=cache.get(key)[start-1][side==='original'?0:side==='plain'?2:1];
  addVideo({key,side,start,end:start,from:0,to:text.length,text});break;
 }
 case 'videoEdit':editVideo(id);break;
 case 'videoRemove':{
  const v=videos.get(id);
  if(!v||!confirm('移除《'+itemMap.get(v.key).title+'》的这条视频收藏和拍摄想法？'))return;
  videos.delete(id);dialog.close();$('#notice').hidden=true;
  if(page==='videos')refresh();else syncVideoButtons();
  if(persistVideos())toast('已移出视频收藏');
  break;
 }
 case 'videoExport':exportVideos();break;
 }
});
