'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const {books,categories,local,ratings,rankings,revision}=JSON.parse($('#data').textContent);
const fmt=n=>n.toLocaleString('zh-CN');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 film:'M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 8l-1-4 18-3 1 4L3 8Zm3-4 4 3m3-5 4 3M10 12l5 2.5-5 2.5Z',
 search:'M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0',
 bookmark:'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z',
 book:'M12 6C9 4 6 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15',
 left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
 back:'M20 12H4m6-6-6 6 6 6',check:'m4 12 5 5L20 6',plus:'M12 5v14M5 12h14',
 menu:'M4 6h16M4 12h16M4 18h16', close:'M6 6l12 12M6 18 18 6',external:'M14 3h7v7M21 3 10 14m1-9H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7',
 grid:'M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z',
 note:'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M15 6l3 3M9 12 18 3l3 3-9 9-4 1Z',
 down:'m6 9 6 6 6-6',shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
 };
const icon=(k,n=18)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
$$('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon,20));
const links={home:'发现',books:'书库',chapters:'篇章',rank:'排行榜',videos:'视频收藏',progress:'整理进度'};
$('#mainNav').innerHTML=Object.entries(links).map(([k,v])=>`<a href="#${k}">${v}</a>`).join('');
$('#source').href='https://zh.wikisource.org/wiki/Special:PermanentLink/'+revision;
const site=$('#view'),dialog=$('#modal'),query=$('#keyword');
const byId=new Map(books.map(b=>[b.id,b])),itemMap=new Map(byId),named=name=>books.find(b=>b.name===name);
const themeCount=new Map(),chapters=[],localBooks=[];
const covers=['聊斋志异','子不语','搜神记','醒世恒言','夷坚志','剪灯新话','新民公案','连城璧','益智录','枕中记'];
const authors=['清 · 蒲松龄','清 · 袁枚','东晋 · 干宝','明 · 冯梦龙','南宋 · 洪迈','明 · 瞿佑','明 · 公案集','清 · 李渔','清 · 解鉴','唐 · 沈既济'];
const normalize=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s《》〈〉·]/g,'');
const field=(...args)=>args.flat(2).filter(Boolean).map(normalize).join(' ');
const count=(a,f)=>a.reduce((s,x)=>s+(f(x)?1:0),0);
for(const r of ratings)byId.get(r.id).rating=r;
for(const b of books){
 b.art=covers.indexOf(b.name);
 b.by=authors[b.art]||b.cats[0];
 b.names=field(b.name,b.original,b.target,b.aliases,b.mentions.map(m=>m.label));
 b.words=field(b.names,b.by,b.guide.intro,b.guide.start,b.background.author,b.background.era,b.cats,b.analysis?.focus);
}
for(const l of local){
 const b=byId.get(l.bookId);
 b.local=l;localBooks.push(b);
 if(b.art<0)b.by=l.byline||l.author;
 b.names+=' '+field(l.aliases);
 b.words+=' '+field(l.aliases,l.author,l.intro,l.edition);
 const volumes=new Map(l.volumes?.map(v=>[v.volume,v]));
 let inVolume=0;
 l.chapters.forEach((c,i)=>{
   if(!i||c.volume!==l.chapters[i-1].volume)inVolume=0;
   c.ordinal=++inVolume;c.volumeInfo=volumes.get(c.volume);
   c.book=b;c.pos=i;c.key=b.id+'/'+c.id;c.names=field(c.title,c.originalTitle,c.searchTitles,c.indexTitles);
   c.words=field(c.names,c.themes,c.summary,c.location,c.reason,c.volumeInfo?.sourceHeading,b.name,b.by);
   itemMap.set(c.key,c);chapters.push(c);
   for(const t of c.themes||[])themeCount.set(t,(themeCount.get(t)||0)+1);
 });
}
localBooks.sort((a,b)=>(a.rating?.rank||Infinity)-(b.rating?.rank||Infinity));
const unitName=l=>l?.unit||'卷';
const unitMenu=l=>l?.unit?l.unit==='类'?'门类':l.unit==='则'?'篇目':l.unit:'卷次';
const themes=[...themeCount.keys()].sort((a,b)=>themeCount.get(b)-themeCount.get(a));
const stored='shijuan.library.1';
let db={marks:{},history:{},plan:{},prefs:{}},storageOK=true;
function restore(x){
 if(!x||!['marks','history','plan','prefs'].every(k=>x[k]&&typeof x[k]==='object'&&!Array.isArray(x[k])))throw Error();
 const out={marks:{},history:{},plan:{},prefs:{}};
 for(const [k,m] of Object.entries(x.marks))if(itemMap.has(k)&&m)out.marks[k]={fav:!!m.fav,deep:!!m.deep,note:String(m.note||''),at:+m.at||0};
 for(const [k,h] of Object.entries(x.history))if(h&&itemMap.get(h.key)?.book?.id===k)out.history[k]={key:h.key,p:+h.p||1,at:+h.at||0};
 for(const [k,v] of Object.entries(x.plan))if(byId.has(k)&&+v)out.plan[k]=+v;
 for(const [k,v] of Object.entries(x.prefs))if(({mode:['both','original','modern','study','parallelStudy'],size:[16,18,20,22,24,26,28],paper:['rice','white','night']})[k]?.includes(v))out.prefs[k]=v;
 return out;
}
try{const saved=localStorage.getItem(stored);if(saved)db=restore(JSON.parse(saved))}catch{storageOK=false}
// 阅读器和站点菜单共用设置，备份沿用 prefs.paper。
db.prefs.paper=siteTheme.current;
window.addEventListener('themechange',e=>{
 db.prefs.paper=e.detail;
 if($('#reader'))applyPrefs();
});
let toastTimer;
function toast(t){$('#notice').textContent=t;$('#notice').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#notice').hidden=true,2600)}
function save(){
 try{if(!storageOK)throw Error();localStorage.setItem(stored,JSON.stringify(db))}
 catch{storageOK=false;toast('浏览器无法保存，请在书架导出本次记录。')}
}
const recent=()=>Object.values(db.history).sort((a,b)=>b.at-a.at);
const mark=x=>db.marks[x.key||x.id]||{};
let page,P={},renderId=0,slide=0;
function url(path,params={}){
 const q=new URLSearchParams();
 for(const [k,v] of Object.entries(params))if(v!=null&&v!=='')q.set(k,v);
 return '#'+path+(q.size?'?'+q:'');
}
const amend=changes=>url(page,{...P,n:null,...changes});
const bookUrl=b=>url('book',{book:b.id});
const readUrl=(c,p,extra={})=>url('read',{book:c.book.id,chapter:c.id,p,...extra});
const target=x=>x.book?readUrl(x):bookUrl(x);
const resume=b=>{const h=db.history[b.id];return h?readUrl(itemMap.get(h.key),h.p):readUrl(b.local.chapters.find(c=>c.volume!==0&&c.hasOriginal)||b.local.chapters[0])};
const a=(href,label,cls='')=>`<a class="${cls}" href="${esc(href)}">${label}</a>`;
const ext=(href,label)=>href?`<a class="outside" target="_blank" rel="noopener noreferrer" href="${esc(href)}">${esc(label)} ${icon('external',14)}</a>`:'';
const button=(act,txt,v='',cls='btn',title='')=>`<button type="button" data-act="${act}" data-value="${esc(v)}" class="${cls}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${txt}</button>`;
const fav=(x,compact=false)=>button('fav',icon('bookmark')+(compact?'':mark(x).fav?'已收藏':'收藏'),x.key||x.id,(compact?'symbol':'btn')+(mark(x).fav?' marked':''),mark(x).fav?'取消阅读收藏':'加入阅读收藏');
const note=x=>button('note',icon('note')+(mark(x).note?'查看笔记':mark(x).deep?'已加入深读':'笔记与深读'),x.key||x.id);
const plan=b=>button('plan',icon(db.plan[b.id]?'check':'plus')+(db.plan[b.id]?'已列入计划':'加入计划'),b.id,'btn small'+(db.plan[b.id]?' active':''));
const title=(t,h='',tools='')=>`<div class="heading"><div><h1>${esc(t)}</h1>${h?`<p>${h}</p>`:''}</div>${tools}</div>`;
const section=(t,tools='')=>`<div class="section"><h2>${esc(t)}</h2>${tools}</div>`;
const more=(href,text='查看全部')=>a(href,text+icon('right',16),'more');
const badge=(text,cls='')=>`<span class="tag ${cls}">${esc(text)}</span>`;
const tags=c=>(c.themes||[]).map(t=>a(url('chapters',{theme:t}),esc(t),'tag')).join('');
const category=b=>b.cats.map(t=>a(url('books',{cat:t}),esc(t),'tag')).join('');
const paras=arr=>(arr||[]).map(s=>`<p>${esc(s)}</p>`).join('');
function cover(b){
 const i=Math.max(0,b.art);
 const cloth=['#25434b','#4a5340','#874237','#36485b','#735234','#394e43','#5c4351','#5e6965'];
 const color=cloth[parseInt(b.id.slice(-4),16)%cloth.length];
 return `<span aria-hidden="true" class="cover ${b.art<0?'cloth':''}" style="--cloth:${color};--cx:${i%5*25}%;--cy:${i<5?0:100}%"><span class="slip" style="--fs:${Math.min(13,77/(b.name.length+1))}cqw">${esc(b.name)}</span></span>`;
}
const tile=b=>a(bookUrl(b),cover(b)+`<strong>${esc(b.name)}</strong><small>${esc(b.by)}<em></em>${fmt(b.local.chapters.length)} 篇</small>`,'tile');
function empty(msg,href='#books',text='去书库看看'){
 return `<div class="empty">${icon('book',36)}<h3>${esc(msg)}</h3>${a(href,text,'btn')}</div>`;
}
const features=[
 ['聊斋志异','狐鬼花妖走进书生的日常，一场奇遇，照见世间人情。'],
 ['醒世恒言','从市井小巷到深宅大院，读四十卷话本里的悲欢离合。'],
 ['搜神记','神仙、方士与山川精怪，藏在一则则古老的奇闻里。']
];
function hero(){
 const [name,description]=features[slide],b=named(name);
 return `<div class="painting" style="--y:${slide*50}%"></div><div class="heroContent">
 <div class="eyebrow"><span></span>本期荐读<span></span></div><h1>${name}</h1>
 <div class="author">${b.by}　 /　${b.cats[0]}　 /　${b.local.chapters.length} 篇</div>
 <p>${description}</p>
 <div class="actions">${a(resume(b),icon('book')+(db.history[b.id]?'继续阅读':'开始阅读'),'btn cream')}${a(bookUrl(b),'作品详情'+icon('right',16),'detailLink')}</div></div>
 <div class="heroControls"><div class="dots">${features.map((f,i)=>button('slide','',i,slide===i?'current':'','推荐《'+f[0]+'》')).join('')}</div>
 ${button('slide',icon('left'),(slide+2)%3,'circle','上一本推荐')}${button('slide',icon('right'),(slide+1)%3,'circle','下一本推荐')}</div>`;
}
function home(){
 const last=recent()[0],c=last&&itemMap.get(last.key);
 return `<section class="hero" aria-label="本期荐读">${hero()}</section>
 ${last?`<div class="continue">${icon('book')}<span>上次读到</span>${a(readUrl(c,last.p),esc(c.book.name+' · '+c.title))}${more(readUrl(c,last.p),'继续阅读')}</div>`:''}
 ${section('本地藏书',`<div class="actions">${more('#books?avail=local','全部 '+localBooks.length+' 部')}<div class="railNav">${button('rail',icon('left'),-1,'circle','前一组藏书')+button('rail',icon('right'),1,'circle','后一组藏书')}</div></div>`)}
 <div class="rail">${localBooks.map(tile).join('')}</div>
 <div class="split discover"><section>${section('按题材找篇',more('#chapters','全部篇章'))}
 <div class="topics">${themes.slice(0,12).map((t,i)=>a(url('chapters',{theme:t}),`<b>${esc(t)}</b><small>${themeCount.get(t)} 篇</small>${icon('right',16)}`)).join('')}</div>
 ${section('随手翻一篇',button('random',icon('shuffle',16)+'换一篇','','more'))}<div id="pick" class="paper">${pick()}</div></section>
 <section>${section('作品适配榜',more('#rank','完整榜单'))}<div class="paper chart">${ratings.slice(0,7).map((r,i)=>a(bookUrl(byId.get(r.id)),`<i>${String(i+1).padStart(2,'0')}</i><b>${esc(byId.get(r.id).name)}</b><small>${r.medium}</small><strong>${r.total}</strong>`)).join('')}</div></section></div>`;
}
function pick(){
 const list=chapters.filter(c=>c.summary?.length&&c.hasOriginal&&c.volume!==0&&c.summaryKind!=='machine-draft');
 return chapterRow(list[Math.floor(Math.random()*list.length)]);
}

function pills(key,items,all='全部'){
 return `<div class="pills">${[[ '',all],...items].map(x=>{
 const [v,l]=Array.isArray(x)?x:[x,x];
 return a(amend({[key]:v}),esc(l),String(P[key]||'')===String(v)?'active':'');
 }).join('')}</div>`;
}
const select=(key,label,items)=>`<select data-filter="${key}" aria-label="${label}"><option value="">${label}</option>${items.map(x=>{
 const [v,l]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}" ${String(P[key])===String(v)?'selected':''}>${esc(l)}</option>`;
}).join('')}</select>`;
const searchBox=placeholder=>`<form class="searchBox">${icon('search')}<input type="search" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(P.q)}"><button>搜索</button></form>`;
const toolbar=(filters,placeholder,reset={})=>`<div class="tools">${filters}${searchBox(placeholder)}${a(url(page,reset),'重置','more')}</div>`;
const media=['短片','条漫','有声叙事'];
const words=()=>String(P.q||'').trim().split(/\s+/).map(normalize).filter(Boolean);
const fits=(x,list=words())=>list.every(w=>x.words.includes(w));
const relevance=(x,list)=>list.reduce((n,w)=>n+Number(x.names.includes(w))+3*Number(normalize(x.title||x.name)===w),0);
function sortMatches(list){
 const tokens=words();if(tokens.length)list.sort((x,y)=>relevance(y,tokens)-relevance(x,tokens));return list;
}
function highlight(s){
 let text=String(s??'');
 const terms=(P.q||'').trim().split(/\s+/).filter(Boolean).map(t=>t.replace(/[.*+?^`$()|[\]\\{}]/g,'\\$&'));
 if(!terms.length)return esc(text);
 return text.split(new RegExp('('+terms.join('|')+')','ig')).map((v,i)=>i%2?'<mark>'+esc(v)+'</mark>':esc(v)).join('');
}
function pageRange(total,size){
 const max=Math.ceil(total/size),n=Math.max(1,Math.min(max,parseInt(P.n)||1));
 return {max,n,start:(n-1)*size,end:Math.min(total,n*size)};
}
function pagination({max,n}){
 const pages=[];
 for(let i=1;i<=max;i++){
  if(i===1||i===max||Math.abs(n-i)<=2)pages.push(a(amend({n:i}),i,i===n?'active':''));
  else if(pages.at(-1)!=='…')pages.push('…');
 }
 return max>1?`<div class="pagination">${n>1?a(amend({n:n-1}),icon('left')):''}${pages.join('')}${n<max?a(amend({n:n+1}),icon('right')):''}</div>`:'';
}
function noMatches(){
 return empty('没有符合条件的结果',amend({q:'',cat:'',theme:'',avail:'',medium:'',kind:'',vol:'',basis:'',test:'',scope:'',book:page==='book'?P.book:''}),'放宽条件');
}
function pages(list,row,size=12,cls='rows'){
 if(!list.length)return noMatches();
 const range=pageRange(list.length,size);
 return `<div class="${cls}">${list.slice(range.start,range.end).map((x,i)=>row(x,range.start+i)).join('')}</div>`+pagination(range);
}
function bookRow(b){
 return `<article class="bookRow">${a(bookUrl(b),cover(b),'thumb')}<div>
 <h3>${a(bookUrl(b),highlight(b.name))} ${b.local?badge('本地可读','green'):badge('导读')}</h3>
 <small>${esc(b.cats.join(' / '))}　·　${b.local?esc(b.by)+'　·　'+fmt(b.local.chapters.length)+' 篇':'据'+b.guide.basis+'整理'}</small>
 <p>${highlight(b.guide.intro)}</p></div>${fav(b,true)}</article>`;
}
const byRank=(a,b)=>(a.rating?.rank||Infinity)-(b.rating?.rank||Infinity);
function library(){
 const list=books.filter(b=>fits(b)&&(!P.cat||b.cats.includes(P.cat))&&(!P.medium||b.rating?.medium===P.medium)&&(!P.avail||(P.avail==='local'?b.local:!b.local))&&(!P.basis||b.guide.basis===P.basis));
 if(P.sort==='rank')list.sort(byRank);
 else if(P.sort!=='source')sortMatches(list.sort((x,y)=>Number(!!y.local)-Number(!!x.local)||byRank(x,y)));
 return title('书库',`${categories.length} 个门户分类，${books.length} 条书目。版本、续书分别收录。`)+
 pills('cat',categories,'全部分类')+
 toolbar(select('avail','阅读范围',[['local','本地可读'],['guide','仅有导读']])+select('medium','改编形式',media)+select('basis','导读依据',['正文','目录','书目说明'])+select('sort','推荐顺序',[['rank','按适配排名'],['source','按门户原序']]),'书名、作者、年代或异名')+
 `<div class="count">共 ${list.length} 部　·　${count(list,b=>b.local)} 部本地可读</div>`+pages(list,bookRow,16,'bookGrid');
}
function status(c){
 if(c.dualReading&&c.translationKind==='reviewed')return '白话与疏读';
 if(!c.hasOriginal)return c.sourceStatus==='relocated'?'移见他卷':'仅存目';
 return ({'machine-draft':'初译待校',abridged:'局部节译',annotated:'疏读 · 待译白话'})[c.translationKind]||(c.hasTranslation?'原译对照':'仅原文');
}
function chapterRow(c,hit){
 const text=hit?.text,link=readUrl(c,hit?.p,text?{find:P.q,side:hit.side}:{});
 const source=page==='book'?'':a(bookUrl(c.book),esc(c.book.name))+' / ';
 const labels=tags(c)+(c.summaryKind==='machine-draft'?badge('简介待校','warn'):'');
 return `<article class="chapterRow">
 <div class="chapterHeading"><h3>${a(link,highlight(c.title))}</h3>
 <small>${source}${esc(c.location)}<span>${status(c)}</span></small></div>
 ${chapterActions(c)}
 ${text?`<p>${a(link,'第 '+hit.p+' 段 · '+(hit.side==='original'?'原文':hit.side==='note'?'疏注':hit.side==='modern'&&hasStudy(c)?'疏读':'白话')+'　'+highlight(text))}</p>`:
 `<p>${highlight(c.summary?.join(' ')||(c.hasOriginal?'简介待整理，点击篇名阅读原文。':status(c)))}</p>`}
 ${labels?`<div class="tags">${labels}</div>`:''}</article>`;
}
const cache=new Map(),loads=new Map();
window.registerReaderSearch=({bookId,chapters:data})=>{
 for(const [id,ps] of Object.entries(data))cache.set(bookId+'/'+id,ps);
};
function load(part){
 if(!part)return Promise.resolve();
 if(!loads.has(part.href)){
  loads.set(part.href,new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=part.href;
   script.onload=()=>{script.remove();resolve()};
   script.onerror=()=>{script.remove();loads.delete(part.href);reject(new Error('分卷文件无法打开'))};
   document.head.append(script);
  }));
 }
 return loads.get(part.href);
}
const getPart=c=>c.book.local.searchParts.find(x=>x.volume==c.volume);
async function fullText(list,tokens,id){
 const parts=[...new Set(list.filter(c=>c.hasOriginal).map(getPart))];
 for(let i=0;i<parts.length;i+=16){
  if(renderId!==id)return;
  $('#matches').textContent=`正在检索本地卷册　${i} / ${parts.length}`;
  await Promise.all(parts.slice(i,i+16).map(load));
 }
 if(renderId!==id)return;
 const hits=[];
 for(const c of list){
  const ps=cache.get(c.key)||[];
  let hit;
  for(let i=0;i<ps.length&&!hit;i++){
   for(let j=0;j<ps[i].length;j++){
    const s=ps[i][j],value=normalize(s);
    if(!tokens.every(w=>value.includes(w)))continue;
    const ix=Math.max(0,s.toLowerCase().indexOf(tokens[0])),start=Math.max(0,ix-38);
    hit={c,p:i+1,side:['original','modern',c.dualReading?'plain':null][j]||'note',text:(start?'…':'')+s.slice(start,start+130)+(s.length>start+130?'…':'')};break;
   }
  }
  if(hit)hits.push(hit);
 }
 $('#matches').innerHTML=`<div class="count">命中 ${fmt(hits.length)} 篇，每篇显示首个匹配段落</div>`+pages(hits,h=>chapterRow(h.c,h));
}
const hasStudy=c=>c.translationKind==='annotated'||c.dualReading;
const kinds=[['summary','已有简介'],['todo','待补简介（有原文）'],['original','有原文'],['excerpt','原文局部节录'],['modern','有逐段白话'],['reviewed','已对照整理'],['annotated','旧白话疏读'],['awaiting','待译白话（有原文）'],['machine-draft','初译待校'],['abridged','局部节译'],['fragment','底本残文'],['lacuna','底本有缺字或阙文'],['missing','仅存目'],['relocated','移见他卷']];
function matchKind(c){
 switch(P.kind){
 case undefined:case '':return true;
 case 'summary':return !!c.summary?.length;
 case 'todo':return !c.summary?.length&&c.hasOriginal;
 case 'original':return c.hasOriginal;
 case 'excerpt':return !!c.sourceExcerpt;
 case 'modern':return c.hasTranslation;
 case 'annotated':return hasStudy(c);
 case 'awaiting':return c.hasOriginal&&!c.hasTranslation;
 default:return c.translationKind===P.kind||c.sourceStatus===P.kind;
 }
}
function filteredChapters(l){
 return (l?.chapters||chapters).filter(c=>(!P.theme||c.themes?.includes(P.theme))&&(!P.vol||String(c.volume)===P.vol)&&matchKind(c));
}
function directoryMenu(b,local){
 const books=localBooks.map(x=>[x.id,x.name,x.local.chapters.length]);
 const volumes=local?.volumes?.map(v=>[v.volume,v.label,v.count]);
 if(b&&!volumes?.length)return '';
 const key=volumes?.length?'vol':'book',all=key==='vol'?'全部'+unitMenu(local):'全部作品';
 const options=key==='vol'?volumes:books;
 const total=key==='vol'?local.chapters.length:chapters.length;
 const choices=[['',all,total],...options].map(([id,label,num])=>{
  const active=String(id)===(P[key]||'');
  const link=amend(key==='vol'?{vol:id}:{book:id,vol:null});
  return `<a href="${esc(link)}"${active?' aria-current="true"':''}><span>${esc(label)}</span><small>${fmt(num)}</small></a>`;
 }).join('');
 return `<aside class="directoryMenu" aria-label="${all}">
 <div class="directorySelect${!b&&volumes?.length?' withBook':''}">${b?'':select('book','全部作品',books)}${volumes?.length?select('vol',all,volumes):''}</div>
 <div class="directorySide">
 ${options.length>=24?`<input type="search" id="volumeQuery" placeholder="查找${key==='vol'?unitMenu(local):'作品'}" aria-label="查找${key==='vol'?unitMenu(local):'作品'}">`:''}
 <div class="directoryChoices">${choices}</div></div></aside>`;
}
function chapterPreview(c){
 const summary=c.summary?.length?c.summary:[c.hasOriginal?'简介待整理，点击下方按钮阅读原文。':status(c)];
 popup(`<div class="chapterPreview"><small>${esc(c.book.name)}　/　${esc(c.location)}　·　${status(c)}</small>
 <h2>${highlight(c.title)}</h2>${summary.map(s=>`<p>${highlight(s)}</p>`).join('')}
 <div class="tags">${tags(c)}${c.summaryKind==='machine-draft'?badge('简介待校','warn'):''}</div>
 <div class="actions">${a(readUrl(c),icon('book')+(c.hasOriginal?'阅读本篇':'查看条目'),'btn primary')}</div></div>`);
}
function directoryEntry(c,grouped){
 const pos=grouped?`<span class="tocNumber">${String(c.ordinal).padStart(2,'0')}</span>`:'';
 const location=grouped?'':`<small>${P.book?'':a(bookUrl(c.book),esc(c.book.name))+'　/　'}${esc(c.location)}</small>`;
 const flag=c.hasOriginal?'':badge(status(c),'warn');
 return `<article class="tocEntry">${pos}<div class="tocName">${location}
 <a class="tocTitle" href="${esc(readUrl(c))}" title="${esc(c.location+' · '+status(c))}">${highlight(c.title)}${flag}</a></div>
 ${button('preview',c.summary?.length?'简介':'详情',c.key,'tocPreview','查看《'+c.title+'》详情')}${chapterActions(c)}</article>`;
}
// 只把原序中相邻的同卷篇目合并。检索结果保留各自的位置和相关度顺序。
function directoryGrid(items){
 const groups=[];
 for(const c of items){
  const vol=!P.q&&!P.kind&&!P.theme&&c.book.local.volumes?.length!==c.book.local.chapters.length?c.volumeInfo:null;
  if(!groups.length||groups.at(-1).vol!==vol)groups.push({vol,items:[]});
  groups.at(-1).items.push(c);
 }
 return groups.map(({vol,items})=>{
  const first=items[0],last=items.at(-1);
  const heading=vol?`<div class="volumeHeading"><h2>${P.book?'':a(bookUrl(first.book),esc(first.book.name))+'　/　'}${esc(vol.label)}</h2>
  <small>${items.length===vol.count?'共 '+vol.count+' 篇':first.ordinal+'–'+last.ordinal+' / '+vol.count+' 篇'}</small></div>`:'';
  return `<section class="tocGroup">${heading}<div class="tocGrid${vol?'':' located'}">${items.map(c=>directoryEntry(c,!!vol)).join('')}</div></section>`;
 }).join('');
}
function directoryResults(hits){
 if(!hits.length)return noMatches();
 const summary=P.view==='summary',sizes={compact:120,summary:24};
 const range=pageRange(hits.length,summary?sizes.summary:sizes.compact);
 const {start,end,n,max}=range;
 const mode=(key,label,glyph)=>a(amend({view:key==='compact'?null:key,n:Math.floor(start/sizes[key])+1}),icon(glyph,15)+label,(summary===(key==='summary'))?'active':'');
 const jump=(i,glyph,label)=>`<a href="${esc(amend({n:i}))}" aria-label="${label}" title="${label}">${icon(glyph,16)}</a>`;
 const bar=`<div class="directoryBar">
 <div class="directoryRange">${n>1?jump(n-1,'left','上一页'):''}<span>${max>1?fmt(start+1)+'–'+fmt(end)+' / ':'共 '}${fmt(hits.length)} 篇</span>${n<max?jump(n+1,'right','下一页'):''}</div>
 <div class="directoryMode">${mode('compact','紧凑','grid')}${mode('summary','含简介','menu')}</div></div>`;
 const batch=hits.slice(start,end);
 return bar+(summary?`<div class="rows">${batch.map(c=>chapterRow(c)).join('')}</div>`:directoryGrid(batch))+pagination(range);
}
function listChapters(b=null){
 const selected=b||byId.get(P.book),l=selected?.local;
 const list=filteredChapters(l);
 const tokens=words(),full=P.scope==='full'&&tokens.length;
 const hits=full?[]:sortMatches(list.filter(c=>fits(c,tokens)));
 const menu=directoryMenu(b,l);
 const counts=l?new Map():themeCount;
 if(l)for(const c of l.chapters)for(const t of c.themes||[])counts.set(t,(counts.get(t)||0)+1);
 const choices=l?[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)):themes;
 if(l&&P.theme&&!counts.has(P.theme))choices.push(P.theme);
 const tools=toolbar(select('theme','全部题材',choices.map(t=>[t,t+' · '+(counts.get(t)||0)]))+select('kind','整理状态',kinds)+
 select('scope','篇名与简介',[['full','正文全文']]),P.scope==='full'?'输入原文、译读或疏注':'篇名、题材或情节',b?{book:b.id,tab:'toc',view:P.view}:{view:P.view});
 return (b?'':title('篇章',`从 ${local.length} 部本地作品的 ${fmt(chapters.length)} 条篇目中寻找故事。`)+pills('theme',themes.slice(0,10),'全部题材'))+
 `<div class="directory">${menu}<div class="directoryBody">${tools}
 <div id="matches" aria-live="polite">${full?'正在检索…':directoryResults(hits)}</div></div></div>`;
}
function search(){
 const tokens=words(),bs=sortMatches(books.filter(b=>fits(b))),cs=sortMatches(chapters.filter(c=>fits(c)));
 return title('搜索结果',`“${esc(P.q)}”`)+pills('tab',[['books','书目 '+bs.length],['chapters','篇章 '+cs.length]],'综合')+`<div class="tools">${searchBox('全库搜索')+a(url('chapters',{q:P.q,scope:'full'}),'检索正文全文'+icon('arrow'),'btn')}</div>`+
 (P.tab==='books'?pages(bs,bookRow,16,'bookGrid'):P.tab==='chapters'?directoryResults(cs):
 !bs.length&&!cs.length?empty('书目与篇章简介未命中',url('chapters',{q:P.q,scope:'full'}),'去正文里找'):
 (bs.length?section('书目',more(amend({tab:'books'})))+'<div class="bookGrid">'+bs.slice(0,4).map(bookRow).join('')+'</div>':'')+
 (cs.length?section('篇章',more(amend({tab:'chapters'})))+'<div class="rows">'+cs.slice(0,6).map(c=>chapterRow(c)).join('')+'</div>':''));
}
function reference(b,ref){
 if(ref.url.startsWith('https://'))return ext(ref.url,ref.label);
 const id=ref.url.split('#')[1],c=itemMap.get(b.id+'/'+id);
 return a(c?readUrl(c):b.local.readerHref.replace(/index[.]html$/,'')+ref.url,esc(ref.label),'outside');
}
function details(b){
 const l=b.local,g=b.guide,bg=b.background,r=b.rating,t=P.tab;
 const tabs=`<div class="tabs">${a(bookUrl(b),'作品介绍',!t?'active':'')}${l?a(amend({tab:'toc'}),'篇章目录 '+fmt(l.chapters.length),t==='toc'?'active':''):''}${rankings[b.id]?a(url('rank',{type:'general',book:b.id}),'篇章榜'+icon('right',14)):''}</div>`;
 if(l&&t==='toc')return `<div class="directoryHead"><h1>${a(bookUrl(b),esc(b.name))}</h1>${tabs}
 ${a(resume(b),icon('book',16)+(db.history[b.id]?'继续阅读':'开始阅读'),'more')}</div>`+listChapters(b);
 const firstPlain=l?.chapters.find(c=>c.hasTranslation&&c.volume!==0);
 const start=l?.chapters.find(c=>g.start.includes('《'+c.title+'》'))||l?.chapters.find(c=>c.title.length>1&&g.start.includes(c.title));
 const intro=`<div class="split description"><div class="paper prose"><h2>全书导读</h2>${l?paras([l.intro]):''}
 <small>导读依据　${l?'本地正文与目录':g.basis}　${ext(g.evidenceUrl||g.url,'回查依据')}</small>
 ${b.aliases?.length?'<p>异名　'+esc(b.aliases.join('、'))+'</p>':''}
 <div class="inset"><small>推荐起读</small><h3>${start?a(readUrl(start),esc(g.start)+icon('right')):ext(g.url,g.start)}</h3><p>${esc(g.why)}</p></div>
 ${(l?.sections||[]).map(s=>`<details class="extra"><summary>${esc(s.heading)}</summary>${paras(s.body)}<div class="tags">${[...s.readingLinks||[],...s.sources||[]].map(ref=>reference(b,ref)).join('')}</div></details>`).join('')}
 <h2>作者与时代</h2>${bg.status==='部分待考'?badge('部分待考','warn'):''}<p>${esc(bg.author)}</p><p>${esc(bg.era)}</p>
 <div class="tags">${bg.sources.map(s=>ext(s.url,s.label)).join('')}</div>
 ${l?`<h2>版本与收录范围</h2><p>${esc(l.edition)}</p><p>${esc(l.coverage)}</p>${firstPlain?`<div class="tags">${a(readUrl(firstPlain,null,{mode:'modern'}),'只读白话 · '+esc(firstPlain.title),'btn small')}${a(url('book',{book:b.id,tab:'toc',kind:'modern'}),'已有白话 '+count(l.chapters,c=>c.hasTranslation)+' 篇','more')}</div>`:''}<div class="tags">${ext(l.indexSourceUrl,'核对原书目录')+(l.editionSources||[]).map(ref=>reference(b,ref)).join('')+a(l.readerHref,l.unit?'独立篇章目录':'独立分卷目录','outside')}</div>`:''}
 </div><aside><div class="paper prose"><h2>改编参考</h2>${r?`<div class="scoreBig">${r.total}<small> / 100　·　作品榜第 ${r.rank} 名</small></div>${bars(r,'books')}<p>${esc(r.reason)}</p>${more('#rank','查看作品榜')}`:'尚未评分'}</div>
 <div class="paper prose"><h2>选题与对读</h2>${paras([b.analysis.focus,b.analysis.adapt,b.analysis.follow])}${b.analysis.pair?ext(b.analysis.pair.url,b.analysis.pair.label):''}</div></aside></div>`;
 return `<div class="crumb">${a('#books','书库')} ${icon('right',15)} ${esc(b.name)}</div>
 <div class="feature">${cover(b)}<div><div class="tags">${category(b)}${b.missing?badge('门户红链','warn'):''}</div>
 <h1>${esc(b.name)}</h1><small>${l?esc(l.author)+'　·　'+fmt(l.chapters.length)+' 条篇目':'仅有导读　·　导读依据为'+g.basis}　·　${ext(b.url,'维基文库')}</small>
 <p>${esc(g.intro)}</p><div class="actions">${l?a(resume(b),icon('book')+(db.history[b.id]?'继续阅读':'开始阅读'),'btn primary'):plan(b)}${fav(b)}${note(b)}</div></div></div>
 ${tabs}${intro}`;
}

const dimensions={books:['故事吸引力','视听表现力','独立改编','制作可行性'],general:['故事','视听','独立改编','制作'],short:['画面','完整性','开场','制作']};
const caps={books:[5,5,5,5],general:[25,25,25,25],short:[50,25,15,10]};
function bars(r,type){
 return `<div class="bars">${r.scores.map((s,i)=>`<div><span>${dimensions[type][i]}</span><meter min="0" max="${caps[type][i]}" value="${s}"></meter><b>${s}</b></div>`).join('')}</div>`;
}
function ranks(){
 const type=P.type==='general'||P.type==='short'?P.type:'books',isBook=type==='books',short=type==='short';
 const eligible=Object.keys(rankings).filter(id=>rankings[id][type]),bid=eligible.includes(P.book)?P.book:eligible[0];
 const scores=rankings[bid]?.[type]?.ratings||[];
 const mode=dimensions[type][+P.dim]?+P.dim:-1;
 const ranked=isBook?ratings:scores;
 let list=ranked.map(r=>{
  const x=itemMap.get(isBook?r.id:bid+'/'+r.id);
  return {x,r,total:r.total??r.scores.reduce((s,v)=>s+v,0)};
 }).filter(({x,r})=>fits(x)&&(!P.medium||r.medium===P.medium)&&(!P.cat||x.cats?.includes(P.cat))&&(!P.test||r.test||r.trial)&&
 (!P.theme||x.themes?.includes(P.theme))&&(!short||(P.scope?r.scope===P.scope:r.seconds>0)));
 list.sort((a,b)=>{
  if(mode>=0&&a.r.scores[mode]!==b.r.scores[mode])return b.r.scores[mode]-a.r.scores[mode];
  if(isBook)return a.r.rank-b.r.rank;
  if(a.total!==b.total)return b.total-a.total;
  for(const i of short?[0,1,2]:[2,3,1])if(a.r.scores[i]!==b.r.scores[i])return b.r.scores[i]-a.r.scores[i];
  return a.x.pos-b.x.pos;
 });
 const label=short?'画面 50 分、完整性 25 分、开场 15 分、制作 10 分。综合同分依次比较画面、完整性与开场。暂缓篇目不参与排名。':(isBook?'每项 5 分，四项合计乘 5。':'每项 25 分，四项相加。')+'综合同分依次比较独立改编、制作与视听。';
 return title('排行榜','基于文库已有改编评分，按当前筛选范围排序。')+
 `<div class="tabs">${[['books','作品总榜'],['general','篇章适配榜'],['short','两分钟短片榜']].map(([k,l])=>a(url('rank',{type:k}),l,type===k?'active':'')).join('')}</div>`+
 `<div class="rankInfo">${isBook?'全库作品':esc(byId.get(bid)?.name)}　·　已评 ${ranked.length} ${isBook?'部':'篇'}${short?'，其中 '+count(scores,r=>r.seconds)+' 篇上榜':''}
 <details><summary>评分说明</summary><p>${label} 其后按原序排列。按分项排序时，同分沿用综合次序。评分供选题参考，不代表阅读量。</p></details></div>`+
 (P.scope==='暂缓'?'':pills('dim',dimensions[type].map((d,i)=>[i,d]),'综合分'))+
 toolbar((isBook?select('cat','全部分类',categories):(eligible.length>1?select('book','评分作品',eligible.map(id=>[id,byId.get(id).name])):'')+
 select('theme','全部题材',themes.filter(t=>scores.some(r=>itemMap.get(bid+'/'+r.id).themes?.includes(t))))+
 select('test','全部篇章',[['yes',short?'仅有试镜':'仅有试作']]))+
 (short?select('scope','上榜篇目',['整篇','选段','暂缓']):select('medium','全部形式',media)),isBook?'书名或作者':'篇名或情节',{type})+
 `<div class="count">共 ${list.length} 项　${P.scope==='暂缓'?'暂缓 · 不计排名':'按'+(dimensions[type][mode]||'综合分')+'排序'}</div>`+
 pages(list,({x,r,total},i)=>{
  const t=r.trial||r.test;
  return `<article class="rankRow"><span class="number">${r.scope==='暂缓'?'—':String(i+1).padStart(2,'0')}</span>
  ${isBook?a(target(x),cover(x),'thumb'):''}<div class="rankText"><h3>${a(target(x),esc(x.title||x.name))} ${badge(r.medium||r.scope,'green')}</h3>
  <small>${esc(isBook?x.cats.join(' / '):x.location)}${r.seconds?'　·　'+r.seconds+' 秒':''}</small>
  <p>${esc(r.reason)}</p>
  <details><summary>分项与建议${t?short?' · 试镜':' · 试作':''}</summary>${bars(r,type)}${paras([r.advice,r.why].filter(Boolean))}
  ${t?`<blockquote>${esc(t.quote)}</blockquote>${paras([t.length,t.scene,t.frame,t.motion,t.check,t.beats?.map(z=>z[0]+' 秒 '+z[1]).join(' / ')].filter(Boolean))}${a(readUrl(x,null,{find:t.quote,side:'original'}),'定位原文引句'+icon('arrow'),'outside')}`:''}</details></div>
  <div class="points">${mode<0?total:r.scores[mode]}<small>/ ${mode<0?100:caps[type][mode]}</small></div>${isBook?fav(x,true):chapterActions(x)}</article>`;
 },15);
}
const stats=[
 ['列篇',c=>true,''],['简介',c=>c.summary?.length,'summary'],['原文',c=>c.hasOriginal,'original'],
 ['逐段白话',c=>c.hasTranslation,'modern'],['初译',c=>c.translationKind==='machine-draft','machine-draft'],['白话节译',c=>c.translationKind==='abridged','abridged'],
 ['疏读',hasStudy,'annotated'],['待译白话',c=>c.hasOriginal&&!c.hasTranslation,'awaiting'],['原文节录',c=>c.sourceExcerpt,'excerpt'],['残文',c=>c.sourceStatus==='fragment','fragment'],['缺字或阙文',c=>c.sourceStatus==='lacuna','lacuna'],['待补简介',c=>c.hasOriginal&&!c.summary?.length,'todo']
];
function progress(){
 const pending=books.filter(b=>!b.local),planned=books.filter(b=>db.plan[b.id]).sort((a,b)=>db.plan[b.id]-db.plan[a.id]);
 const metric=(label,n,d,unit)=>`<div><small>${label}</small><strong>${fmt(n)}<small> / ${fmt(d)} ${unit}</small></strong><progress value="${n}" max="${d}"></progress></div>`;
 const scope=b=>{
  const l=b.local,n=l.volumes?.length;
  if(l.frontMatter&&n)return '卷首 + '+(n-1)+(l.totalUnits?' / '+l.totalUnits:'')+' '+unitName(l);
  return n?(l.totalUnits?n+' / '+l.totalUnits+' '+unitName(l):n+' '+(l.unit||'单元')):'单篇';
 };
 const row=b=>`<tr><th>${b?`${a(bookUrl(b),esc(b.name))}<small>${b.rating?'总榜第 '+b.rating.rank+' 名 · ':''}${esc(scope(b))}</small>`:'合计'}</th>${stats.map(([name,test,kind])=>{
  const n=count(b?b.local.chapters:chapters,test);
  return `<td>${n?a(url('chapters',{book:b?.id,kind}),fmt(n)):0}</td>`;
 }).join('')}<td>${b?b.name==='夷坚志'?'翻译暂停':plan(b):''}</td></tr>`;
 const todoList=(P.tab==='plan'?planned:pending.sort(byRank)).filter(b=>fits(b)&&(!P.cat||b.cats.includes(P.cat)));
 return title('整理进度','统计范围为当前本地数据，篇目包括序跋、附录及仅存题名的条目。')+
 `<div class="metrics paper">${metric('作品导读',count(books,b=>b.guide.intro),books.length,'部')+metric('已建篇章页',local.length,books.length,'部')+metric('本地原文',count(chapters,c=>c.hasOriginal),chapters.length,'条')+metric('篇章简介',count(chapters,c=>c.summary?.length),chapters.length,'条')}</div>`+
 section('逐书完成情况','<small>按作品总榜排列，点击数字查看篇目</small>')+
 `<div class="sheet"><table><thead><tr><th>书名</th>${stats.map(([name])=>'<th>'+name+'</th>').join('')}<th>安排</th></tr></thead><tbody>${localBooks.map(row).join('')}</tbody><tfoot>${row(null)}</tfoot></table></div>
 <p class="explain">单元按本地目录分组，含卷首及附录。分母只在已核总数时显示。原文节录指本地收录时有删节。残文与缺字或阙文指底本本身的情况，均按篇计入本地原文。逐段白话包含初译和节译。疏读保留旧白话原句，另附释义。两种都有时各计一次。待译白话只计有原文、尚无现代译文的篇目，含暂停项。已标对照整理 ${fmt(count(chapters,c=>c.translationKind==='reviewed'))} 条，未标译文类型 ${count(chapters,c=>c.hasTranslation&&!c.translationKind)} 条。另有 ${a('#chapters?kind=missing',count(chapters,c=>c.sourceStatus==='missing')+' 条仅存目')}、${a('#chapters?kind=relocated',count(chapters,c=>c.sourceStatus==='relocated')+' 条移见他卷')}。待补简介只计已有原文的条目。</p>`+
 section('整理计划')+`<p class="explain">可将感兴趣的书加入计划。计划保存在本机书架备份中，按加入时间倒序显示。</p>
 <div class="tabs">${a('#progress?tab=plan','我的计划 '+planned.length,P.tab==='plan'?'active':'')+a('#progress?tab=queue','待建篇章页 '+pending.length,P.tab!=='plan'?'active':'')}</div>`+
 toolbar(select('cat','全部分类',categories),'输入书名或作者',{tab:P.tab})+
 (!todoList.length&&P.tab==='plan'?empty('没有匹配的计划','#progress?tab=queue','浏览待整理书目'):
 pages(todoList,b=>`<div class="planRow"><div><h3>${a(bookUrl(b),esc(b.name))}</h3><small>${esc(b.cats.join(' / '))}　·　${b.rating?'总榜第 '+b.rating.rank+' 名　·　':''}${b.local?'本地可读':'导读据'+b.guide.basis}　·　推荐从 ${esc(b.guide.start)} 读起</small></div>${plan(b)}</div>`));
}

let activeRead=null,saveTimer,readerMenuOpen=true;
const wideReader=matchMedia('(min-width:1181px)');
function position(){
 const ps=$$('.passage');
 return ps.find(el=>el.getBoundingClientRect().bottom>130)||ps.at(-1);
}
function remember(){
 if(!activeRead)return;
 const p=position();
 // 返回顶部使用导航时，保留刚刚读到的段落。
 if(scrollY===0&&db.history[activeRead.book.id]?.key===activeRead.key)return;
 if(p)db.history[activeRead.book.id]={key:activeRead.key,p:Number(p.dataset.p),at:Date.now()};
 save();
}
function applyPrefs(){
 const area=$('#reader');if(!area)return;
 area.dataset.mode=$('#mode')?.value||'original';
 $('#paper').value=siteTheme.current;
 area.style.setProperty('--size',(db.prefs.size||20)+'px');
 $('#size').textContent=db.prefs.size||20;
}
function styleText(s){
 const q=P.find?.trim();
 if(!q)return esc(s);
 const tokens=q.split(/\s+/).filter(Boolean);
 if(!tokens.length)return esc(s);
 return esc(s).replace(new RegExp('('+tokens.map(t=>esc(t).replace(/[.*+?^`$()|[\]\\{}]/g,'\\$&')).join('|')+')','gi'),'<mark>$1</mark>');
}
async function reader(c,id){
 const b=c.book,l=b.local,cs=l.chapters,prev=cs[c.pos-1],next=cs[c.pos+1];
 const v=l.volumes?.find(x=>x.volume===c.volume);
 const group=c.volume===0?'卷首':'本'+unitName(l);
 const prevLink=prev?a(readUrl(prev),icon('left')+'上一篇','btn small'):'';
 const nextLink=next?a(readUrl(next),'下一篇'+icon('right'),'btn small'):'';
 if(c.hasOriginal)await load(getPart(c));
 if(renderId!==id)return;
 const ps=cache.get(c.key)||[],translated=c.hasTranslation||c.translationKind==='annotated';
 if(c.hasOriginal&&!ps.length)throw Error('卷内未找到此篇');
 const modern=c.translationKind==='annotated'?'疏读':'白话';
 const dual=c.dualReading;
 const selectedClip=readClip(c,ps);
 const pair=(p,i)=>`<section class="passage" data-p="${i+1}" id="p${i+1}">
 <div class="original" lang="zh-Hant">${passageHead(c,i+1,'original','原文',p[0])}<p>${passageText(p[0],selectedClip,i+1,'original')}</p></div>
 ${dual?`<div class="vernacular">${passageHead(c,i+1,'plain','白话',p[2])}<p>${passageText(p[2],selectedClip,i+1,'plain')}</p></div>`:''}
 ${translated?`<div class="modern">${passageHead(c,i+1,'modern',dual?'疏读':modern,p[1])}<p>${passageText(p[1],selectedClip,i+1,'modern')}</p>${p.slice(dual?3:2).map(n=>`<aside>${styleText(n)}</aside>`).join('')}</div>`:''}</section>`;
 const w=c.parallelText;
 site.innerHTML=`<div class="readHead"><div class="crumb">${a(bookUrl(b),esc(b.name))}${icon('right',14)}${esc(c.location)}</div><div class="actions">${prevLink+nextLink}</div></div>
 <div class="readerLayout">
 ${cs.length>1?`<aside class="readerMenu" aria-label="阅读目录" ${readerMenuOpen?'':'hidden'}>
 <div class="section">${a(url('book',{book:b.id,tab:'toc'}),'全书目录'+icon('right',14))}${button('toc',icon('close',16),'','symbol','收起目录')}</div>
 ${tocControls(c,true)}</aside>`:''}
 <section id="reader" class="${dual?'dual':''}">
 <div class="readBar">${button('toc',icon('menu')+'目录','','plain')}
 ${translated?`<select id="mode" aria-label="阅读方式"><option value="both">原文与${modern}对照</option><option value="original">只读原文</option><option value="modern">只读${modern}</option>${dual?'<option value="study">只读疏读</option><option value="parallelStudy">原文与疏读对照</option>':''}</select>`:''}
 <div class="typeSize">${button('size','A−',-2,'plain','减小字号')}<span id="size"></span>${button('size','A+',2,'plain','增大字号')}</div>
 <select id="paper" aria-label="阅读底色" title="与全站主题同步"><option value="rice">米色</option><option value="white">白纸</option><option value="night">夜读</option></select>
 <div class="actions">${readActions(c)}</div></div>
 <div class="readerBody"><div class="readIntro"><small>${esc(b.name)}　·　${esc(c.location)}</small><h1>${esc(c.title)}</h1>
 <div class="tags">${badge(status(c),'green')+tags(c)}${c.sourceStatus==='fragment'?badge('底本残文','warn'):c.sourceStatus==='lacuna'?badge('底本有阙文','warn'):''}${c.sourceExcerpt?badge('原文局部节录','warn'):''}${c.summaryKind==='machine-draft'?badge('简介待校','warn'):''}</div>
 ${c.summary?.length?`<details class="abstract"><summary>篇章简介</summary>${paras(c.summary)}</details>`:''}
 ${c.commentaryStart?a(readUrl(c,c.commentaryStart),'跳到总评 · 第 '+c.commentaryStart+' 段','more'):''}
 ${c.translationNote?`<p class="explain">${esc(c.translationNote)}</p>`:''}
 ${c.sourceNote?`<details class="abstract"><summary>底本与整理说明</summary>${paras([c.sourceNote])}</details>`:''}</div>
 ${ps.map(pair).join('')||`<p class="inset">${c.sourceStatus==='relocated'?'正文移见关联卷篇，请查看下方链接。':'底本仅存篇名，暂无正文。'}</p>`}
 ${w?`<div class="inset">${ext(w.witness.url,w.witness.label)+paras([w.note,...w.originals||[],w.vernacular])}</div>`:''}
 <div class="readEnd"><p>${esc(l.author)}　·　${esc(l.edition)}</p><div class="tags">${ext(c.sourceUrl,c.sourceLabel||'核对原文')}${ext(v?.sourceUrl,group+'底本')}${(c.relatedText||[]).map(ref=>reference(b,ref)).join('')}${a(c.readerHref,'独立阅读页'+icon('external',14),'outside')}</div>
 <div class="actions">${prevLink}${a(url('book',{book:b.id,tab:'toc',vol:c.volume}),l.volumes?'回到'+group+'目录':'回到本书目录','btn small')}${nextLink}</div></div>
 </div></section></div>`;
 if($('.readerMenu'))bindToc($('.readerMenu'),c);
 if($('#mode')){
  let mode=P.mode==='modern'&&c.hasTranslation?'modern':db.prefs.mode||(dual?'modern':'both');
  if(!dual&&['study','parallelStudy'].includes(mode))mode=mode==='study'?'modern':'both';
  if(P.side)mode=P.side==='original'?'original':dual&&['modern','note'].includes(P.side)?'study':'modern';
  $('#mode').value=mode;
 }
 applyPrefs();
 const p=Number(P.p)|| (P.find?ps.findIndex(pair=>pair.some(t=>t.includes(P.find)))+1:0);
 if(P.clip&&!selectedClip)toast('选段位置有变动，请对照视频收藏中的摘录。');
 if(p){
  const node=document.getElementById('p'+p);
  const match=node?.querySelector('mark');
  if(match)match.scrollIntoView({block:match.getBoundingClientRect().height>innerHeight/2?'start':'center'});
  else node?.scrollIntoView();
 }
 activeRead=c;remember();
}
function shelf(){
 const tab=P.tab||'recent';
 const records=Object.entries(db.marks).filter(([k,m])=>tab==='notes'?m.note:m[tab]).sort((a,b)=>b[1].at-a[1].at);
 const list=tab==='recent'?recent().map(h=>itemMap.get(h.key)):records.map(([id])=>itemMap.get(id));
 return title('我的书架','收藏、笔记、阅读位置和计划保存在当前浏览器。',`<div class="actions">${button('backup','导出备份')+button('import','导入备份')}</div>`)+
 '<div class="shelfLinks">'+pills('tab',[['fav','阅读收藏'],['deep','深读'],['notes','笔记']],'最近阅读')+a('#videos',icon('film')+'视频收藏 '+videos.size,'btn videoBtn')+'</div>'+
 (tab==='deep'&&list.length?button('export','导出深读清单','','btn small'):'')+
 (list.length?pages(list,x=>{
  const b=x.book||x,h=db.history[b.id],r=mark(x),link=tab==='recent'?resume(b):target(x);
  return `<article class="shelfRow">${a(link,cover(b),'thumb')}<div><small>${x.book?esc(b.name+' · '+x.location):'作品'}${tab==='recent'?'　·　第 '+h.p+' 段':''}</small>
  <h3>${a(link,esc(x.title||x.name))}</h3>${r.note?`<p>${esc(r.note)}</p>`:''}<div class="actions">${a(link,tab==='recent'?'继续阅读':'查看','outside')+note(x)+fav(x,true)}</div></div></article>`;
 }):empty('这里还没有记录'));
}
function popup(html){
 dialog.innerHTML=`<div class="dialogHead">${button('close',icon('close'),'','symbol','关闭')}</div>`+html;
 dialog.showModal();dialog.scrollTop=0;
}
function showNote(x){
 const m=mark(x);
 popup(`<h2>${esc(x.name||x.title)}</h2><form id="noteForm"><textarea rows="7" placeholder="记下人物、场面或想进一步核对的内容" aria-label="我的笔记">${esc(m.note)}</textarea>
 <label><input type="checkbox" ${m.deep?'checked':''}> 加入深读清单</label>
 <div class="actions"><button class="btn primary">保存</button>${button('close','取消')}</div></form>`);
 $('#noteForm').onsubmit=e=>{
  e.preventDefault();const deep=$('#noteForm input').checked;
  db.marks[x.key||x.id]={...m,fav:m.fav||deep,deep,note:$('textarea').value.trim(),at:Date.now()};
  save();dialog.close();refresh();if(storageOK)toast('笔记已保存');
 };
}
function tocControls(c,side){
 const l=c.book.local;
 const volumes=l.volumes?.length===l.chapters.length?null:l.volumes;
 const select=volumes?`<select ${side?'':'id="volume"'} aria-label="选择${unitMenu(l)}">${volumes.map(v=>`<option value="${v.volume}" ${v.volume===c.volume?'selected':''}>${esc(v.label)}</option>`).join('')}</select>`:'';
 return select+`<div class="readerChoices" ${side?'':'id="tocList"'}></div>`;
}
function bindToc(root,c){
 const list=root.querySelector('.readerChoices'),select=root.querySelector('select');
 const populate=()=>{
  const items=c.book.local.chapters.filter(x=>!select||String(x.volume)===select.value);
  list.innerHTML=items.map(x=>{
   const number=select?String(x.ordinal).padStart(2,'0'):x.volumeInfo?.label||'';
   return a(readUrl(x),`<span class="tocNumber">${esc(number)}</span>${esc(x.title)}`,x===c?'active':'');
  }).join('');
  const current=list.querySelector('.active');
  if(current)current.setAttribute('aria-current','page');
  list.scrollTop=current?current.offsetTop-list.clientHeight/2+current.offsetHeight/2:0;
 };
 if(select)select.onchange=populate;
 populate();
}
function showToc(){
 const c=activeRead,menu=$('.readerMenu');
 if(wideReader.matches&&menu){
  const p=position(),y=p?.getBoundingClientRect().top;
  readerMenuOpen=!readerMenuOpen;
  menu.hidden=!readerMenuOpen;
  if(readerMenuOpen)bindToc(menu,c);
  if(p&&scrollY>280)window.scrollBy(0,p.getBoundingClientRect().top-y);
  return;
 }
 popup(`<h2>${esc(c.book.name)}</h2>${tocControls(c,false)}`);
 bindToc(dialog,c);
}
function download(name,data){
 const node=document.createElement('a');
 node.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 node.download=name+'.json';node.click();setTimeout(()=>URL.revokeObjectURL(node.href),1500);
}
$('#importFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  const raw=JSON.parse(await file.text());
  if(raw.format!==stored)throw Error();
  const data=restore(raw.data);
  for(const group of ['marks','history'])for(const [k,v] of Object.entries(data[group]))if(!(db[group][k]?.at>=v.at))db[group][k]=v;
  db.plan={...data.plan,...db.plan};db.prefs={...db.prefs,...data.prefs};
  if(data.prefs.paper)siteTheme.choose(data.prefs.paper);
  if(raw.data.videos)mergeVideos(raw.data.videos);
  save();refresh();if(storageOK)toast('已合并备份，重复记录保留最近一次修改');
 }catch{toast('请选择拾卷文库导出的书架备份')}
 finally{e.target.value=''}
};
function about(){
 return title('关于拾卷文库')+`<div class="paper prose"><h2>来源与范围</h2><p>现有 ${books.length} 条书目沿用中文维基文库小说门户分类。不同版本分别保留，跨类作品共用一个入口。已建篇章页的 ${local.length} 部作品可离线阅读，其余作品提供导读和原站链接。</p>
 <p>入库版本为 ${ext($('#source').href,'门户固定修订 '+revision)}。原文及各卷据页面所列底本，详见每篇文末。原站文字许可见 ${ext('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')}。简介、译读、题材及改编评价由项目整理，初译与节译随篇标示。首页和书封使用 AI 创作插画，未配插画的作品使用线装书衣设计，均非底本书影。</p>
 <h2>使用与备份</h2><p>按 ⌘ K 或 Ctrl K 开始检索。全文检索按卷载入本地索引，多个关键词以空格分隔。换设备时复制整个「维基文库」目录，另从我的书架导出个人记录。单独复制分卷 HTML 可读该卷，站内导航需要对应页面。</p></div>`;
}
function go(h){if(h===location.hash)render();else{rememberView();location.hash=h}}
function refresh(){
 if(page==='read'){
  $('#reader .readBar .actions').innerHTML=readActions(activeRead);return;
 }
 const y=scrollY;render();scrollTo(0,y);
}
function fail(id){
 if(id===renderId)site.innerHTML=empty('暂时无法读取，请确认文库文件和索引完整。','#home','返回首页');
}
// 保存当前历史条目的视图，回退时在异步正文或搜索结果载入后再复位。
let scrollTimer;
function rememberView(){
 if(!history.replaceState)return;
 const expanded=$$('main details').flatMap((x,i)=>x.open?[i]:[]);
 try{history.replaceState({y:scrollY,expanded,rail:$('.rail')?.scrollLeft,menu:$('.directoryChoices')?.scrollTop},'')}catch{}
}
function render(event){
 clearTimeout(scrollTimer);
 const previous=event?.type==='hashchange'?history.state:null;
 const id=++renderId;
 clearTimeout(saveTimer);remember();activeRead=null;
 clearSelectionTool();
 if(event?.type==='hashchange')$('#notice').hidden=true;
 if(dialog.open)dialog.close();$('#suggest').hidden=true;
 const [route,params]=location.hash.slice(1).split('?');page=route||'home';P=Object.fromEntries(new URLSearchParams(params));
 const b=byId.get(P.book),c=itemMap.get(P.book+'/'+P.chapter);
 query.value=page==='search'?P.q||'':'';
 $$('header a').forEach(n=>n.classList.toggle('here',n.hash==='#'+({book:'books',read:'chapters'}[page]||page)));
 document.title=({book:b?.name,read:c?.title,shelf:'我的书架',search:'搜索',...links}[page]||'古典小说')+' · 拾卷文库';
 site.className='wrap page-'+page;
 const routes={home,books:library,chapters:()=>listChapters(),rank:ranks,videos:videoPage,progress,search,shelf,about,
 book:()=>b?details(b):empty('书目未找到'),read:()=>c?'正在载入正文…':empty('篇章未找到')};
 site.innerHTML=Object.hasOwn(routes,page)?routes[page]():empty('未找到此页面','#home','返回首页');
 window.scrollTo(0,0);
 const menu=$('.directoryChoices'),current=menu?.querySelector('[aria-current]');
 if(menu&&current)menu.scrollTop=previous?.menu??(current.offsetTop-menu.clientHeight/2+current.offsetHeight/2);
 if($('#volumeQuery'))$('#volumeQuery').oninput=e=>{
  const q=normalize(e.target.value);
  for(const link of Array.from(menu.children).slice(1))link.hidden=!normalize(link.firstElementChild.textContent).includes(q);
  menu.scrollTop=0;
 };
 let ready;
 if(page==='read'&&c)ready=reader(c,id);
 if($('#matches')&&P.scope==='full'&&words().length){
  const list=filteredChapters(b?.local);
  ready=fullText(list,words(),id);
 }
 if(page==='home')syncRail();
 Promise.resolve(ready).then(()=>{
  if(id!==renderId)return;
  if(previous){
   const panels=$$('main details');
   for(const i of previous.expanded||[])if(panels[i])panels[i].open=true;
   if(previous.rail&&$('.rail'))$('.rail').scrollLeft=previous.rail;
   window.scrollTo(0,previous.y||0);
  }else if(page==='progress'&&(P.n||P.tab||P.q||P.cat))$('.page-progress .tabs')?.scrollIntoView();
 }).catch(e=>{console.error(e);fail(id)});
}
function syncRail(){
 const rail=$('.rail');if(!rail)return;
 const update=()=>{const [back,forward]=$$('.railNav button');back.disabled=rail.scrollLeft<2;forward.disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2};
 rail.onscroll=update;update();
}
document.addEventListener('click',e=>{
 if(e.target.closest('a'))rememberView();
 if(!e.target.closest('#global'))$('#suggest').hidden=true;
 if(e.target===dialog||e.target.closest('dialog a'))dialog.close();
 const btn=e.target.closest('[data-act]');if(!btn)return;
 const {act,value:v}=btn.dataset,x=itemMap.get(v);
 switch(act){
 case 'slide':slide=+v;$('.hero').innerHTML=hero();break;
 case 'rail':$('.rail').scrollBy({left:+v*$('.rail').clientWidth,behavior:'smooth'});break;
 case 'random':$('#pick').innerHTML=pick();break;
 case 'close':dialog.close();break;
 case 'toc':showToc();break;
 case 'preview':chapterPreview(x);break;
 case 'size':{const p=position();db.prefs.size=Math.max(16,Math.min(28,(db.prefs.size||20)+Number(v)));applyPrefs();if(p&&scrollY>280)p.scrollIntoView();save();break}
 case 'fav':{
  const m=mark(x);
  db.marks[v]={...m,fav:!m.fav,at:Date.now()};
  if(page==='shelf')refresh();else btn.outerHTML=fav(x,btn.classList.contains('symbol'));
  toast(m.fav?'已取消收藏，笔记和深读记录保留':'已加入我的书架');save();break;
 }
 case 'note':showNote(x);break;
 case 'plan':if(db.plan[v])delete db.plan[v];else db.plan[v]=Date.now();refresh();toast(db.plan[v]?'已加入整理计划':'已从计划移除');save();break;
 case 'backup':download('拾卷文库书架备份',{format:stored,data:{...db,videos:[...videos.values()]}});break;
 case 'import':$('#importFile').click();break;
 case 'export':download('拾卷文库深读清单',Object.entries(db.marks).filter(([k,m])=>m.deep).map(([id,m])=>{
  const x=itemMap.get(id);return {id,作品:x.book?.name||x.name,篇章:x.title,位置:x.location,网址:x.sourceUrl||x.url,入口:'index.html'+target(x),独立卷页:x.readerHref,笔记:m.note};
 }));break;
 }
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.dataset.filter){
  const props={[t.dataset.filter]:t.value};
  if(t.dataset.filter==='book')props.vol=null;
  const input=$('.searchBox input');if(input)props.q=input.value.trim();
  go(amend(props));
 }
 if(t.id==='mode'||t.id==='paper'){
  if(t.id==='paper')siteTheme.choose(t.value);
  else{
   const p=position();db.prefs.mode=t.value;applyPrefs();
   if(p&&scrollY>280)p.scrollIntoView();
  }
  save();
 }
});
document.addEventListener('submit',e=>{
 if(!e.target.matches('.searchBox,#global'))return;
 e.preventDefault();const q=e.target.querySelector('input').value.trim();
 go(e.target.id==='global'?url('search',{q}):amend({q}));query.blur();
});
function suggest(){
 const term=query.value.trim(),box=$('#suggest'),tokens=term.split(/\s+/).map(normalize);
 box.hidden=false;
 if(!term){
  box.innerHTML='<small>按题材探索</small><div class="tags">'+themes.slice(0,8).map(t=>a(url('chapters',{theme:t}),t,'tag')).join('')+'</div>';return;
 }
 const found=arr=>arr.filter(x=>fits(x,tokens)).sort((x,y)=>relevance(y,tokens)-relevance(x,tokens)).slice(0,3);
 box.innerHTML=[...found(books),...found(chapters)].map(x=>a(target(x),`${esc(x.title||x.name)}<small>${esc(x.book?.name||'书目')}</small>`,'result')).join('')+
 a(url('search',{q:term}),'全部结果'+icon('arrow'),'result')+a(url('chapters',{q:term,scope:'full'}),'检索正文全文'+icon('book'),'result');
}
query.onfocus=query.oninput=suggest;
$('#global').onfocusout=e=>{if(!$('#global').contains(e.relatedTarget))$('#suggest').hidden=true};
document.addEventListener('keydown',e=>{
 if(!dialog.open&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();query.focus();query.select()}
 if(e.key==='Escape'){$('#suggest').hidden=true;query.blur()}
});
window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(rememberView,140);if(activeRead){clearTimeout(saveTimer);saveTimer=setTimeout(remember,250)}},{passive:true});
window.addEventListener('pagehide',remember);
window.addEventListener('hashchange',render);
window.addEventListener('resize',syncRail);
if('scrollRestoration' in history)history.scrollRestoration='manual';
