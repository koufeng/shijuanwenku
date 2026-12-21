// 同一数据源生成独立文案、复制页与发布清单，沿用项目的封面与文案模板。
const {base,dest,movie,channels,theme,shots}=require('./导出封面.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const data=require('./发布文案.json')
const title='妖术', mdFile='发布清单.md',pageFile='封面与文案.html'
const source='https://zh.wikisource.org/w/index.php?title=聊齋志異/第01卷&oldid=7908703#妖術'
const write=(f,t)=>fs.writeFileSync(path.join(dest,f),t)
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const template=fs.readFileSync(path.resolve(base,'../../../../杜骗新书/剧本/迷雾/交付/EP001/盲女认亲_四平台发布物料/封面与文案.html'),'utf8')
const css=template.split('<style>')[1].split('</style>')[0]
 .replaceAll('#12211e','#12191f').replaceAll('#954331','#b64729').replaceAll('#27473e','#912e1b').replaceAll('#356456','#6f2316')
const script=template.split('<script>')[1].split('</script>')[0]
const head='<header><div class="wrap"><div><small>聊斋志异　/　三平台发布物料</small><h1>妖术</h1></div><div class="feature"><strong id="theme">'+theme+'</strong><button data-field="theme" aria-label="复制测试主题">复制主题</button><p>全程配乐版　·　53.83 秒　·　2560 × 1440　·　24 帧/秒</p></div></div></header>'
const nav='<nav><div class="wrap">'+channels.map((ch,i)=>'<a href="#p'+(i+1)+'">'+ch.slice(3)+'</a>').join('')+'<a target="_blank" rel="noopener" href="./封面总览.jpg">封面总览 ↗</a></div></nav>'
const extra='header .feature strong{color:#ffe0af;font-size:clamp(16px,1.85vw,24px);font-weight:600}header .feature button{margin-left:16px;background:transparent;border-color:#9d8860;color:#eedcbe;vertical-align:3px}header .feature button:hover{background:#403324}header .feature p{margin-top:6px}header .feature{display:block}.pair{align-self:center}.pair figure{min-width:0}figcaption{color:#733324}.pair img{border-radius:2px}.field b a{color:inherit}.dl{font-size:13px;padding:6px 0;text-decoration:underline;text-underline-offset:4px}.line{gap:5px}.text{font-size:16px}.text.tags{color:#78301b}.topic-note{margin:24px 0 0;font-size:14px;color:#605d54;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}.text#theme{font-size:16px}.footbar{padding-bottom:10px}.footbar a{font-weight:500}.feature p{font-variant-numeric:tabular-nums}footer{line-height:1.9}.copy{box-shadow:0 3px 18px #46311505}button.all{margin-top:5px}button:focus-visible,a:focus-visible{outline:3px solid #c07938;outline-offset:4px}.topic-note a{white-space:nowrap}.field:first-child .text{letter-spacing:.09em}article .intro{align-items:baseline}.pair img:hover{box-shadow:0 6px 20px #50260327}.pair .dl{display:inline-block}.metafoot{color:#745f45}button{min-height:34px}@media(max-width:600px){header .feature p{font-size:12px}.topic-note{gap:5px}header .feature button{margin-left:9px;font-size:12px;padding:5px 9px}.text{font-size:15px}.pair{width:100%;margin:auto}.feature{max-width:100%}.line small{margin-left:6px}.intro p{font-size:13px}article{row-gap:16px}article .intro{gap:5px}.pair .dl{font-size:12px}figcaption{font-size:12px}}'
let html='<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>妖术 · 封面与文案</title><style>'+css+extra+'</style></head><body>'+head+nav+'<main><div class="topic-note"><p>点封面查看原图。合并稿已含话题，发布时只需添加一次。</p><a href="./发布清单.md">查看发布清单 ↗</a></div>'
let md='# 妖术｜三平台发布清单\n\n**待审，未上传**　[打开离线复制页](./'+pageFile+')　·　[查看六张封面](./封面总览.jpg)\n\n'
md+='三平台标题统一为「妖术」。封面上方为系列名「聊斋志异」，题字下方的主题为「'+theme+'」。\n\n'
md+='使用同一份全程配乐版「成片/'+path.basename(movie)+'」。时长 53.83 秒，2560 × 1440，24 帧/秒。正片另存，压缩包仅含图文物料。实际打斗约 26 秒，剪至巨鬼倒地。片尾为故事板和原始 30 秒版提示词，分镜 20、21 的叩甲与烛照木偶没有剪进打斗段。\n\n'
md+='改编自蒲松龄《聊斋志异》卷一第 24 篇[《妖术》](<'+source+'>)。本地篇章标识为 lz-v01-24。小红书开篇按本项目原文转为简体。\n\n'
md+='单独填写主题或标签时保留模型全名。话题稿把主题写作 #Kling45Preview模型测试，便于整词粘贴。投稿时请确认平台识别的词条。\n\n'
const allFiles=['封面总览.jpg',pageFile,mdFile]
for(let i=0;i<3;i++){
 const d=data[i],dir=channels[i],channel=dir.slice(3),pair=shots.slice(i*2,i*2+2)
 const label=i===2?'正文含话题':'合并稿',tags=d.tags.map(s=>'#'+s).join(' '),body=(i===2?'':title+'\n')+d.intro+'\n\n'+tags
 const fields={'标题':title,'简介':d.intro,'话题':tags,'主题':theme,'标签':[theme,...d.tags.slice(1)].join('\n'),[label]:body}
 assert(d.intro.includes(theme)&&body.length<=[1000,150,1000][i]&&fields.标题==='妖术')
 for(const [name,value] of Object.entries(fields)){const fp=dir+'/'+name+'.txt';write(fp,value);allFiles.push(fp)}
 console.log(dir,label,body.length)
 html+='<article id="p'+(i+1)+'"><div class="intro"><h2><span>0'+(i+1)+'</span>'+channel+'</h2><p>'+d.note+'</p></div><div class="pair" style="--track:'+pair.map(s=>(s.w/s.h).toFixed(3)+'fr').join(' ')+'">'
 md+='## '+channel+'\n\n'+d.note+'\n\n'
 const refs=[]
 for(const s of pair){
   assert(fs.statSync(path.join(dest,s.rel)).size<2000000)
   allFiles.push(s.rel)
   const sz=s.w+' × '+s.h
   html+='<figure><a target="_blank" rel="noopener" href="./'+s.rel+'"><img src="./'+s.rel+'" alt="'+channel+' · 妖术 · '+s.tag+'" width="'+s.w+'" height="'+s.h+'"></a><figcaption>'+s.kind+'<span>'+sz+'</span><a href="./'+s.rel+'" class="dl" download="'+channel+'_'+s.file+'">保存 JPG</a></figcaption></figure>'
   refs.push('['+s.kind+' '+sz+'](./'+s.rel+')')
 }
 md+=refs.join('　·　')+'\n\n'+Object.entries(fields).map(([k,v])=>'['+k+(k===label?'（'+v.length+' 字）':'')+'](./'+dir+'/'+k+'.txt)').join('　·　')+'\n\n**'+title+'**\n\n'+d.intro.replaceAll('\n','  \n')+'\n\n'+tags+'\n\n'
 html+='</div><div class="copy">'
 for(const [k,name] of ['标题','简介','话题'].entries()){
    const id='c'+i+'_'+k,value=fields[name]
    html+='<div class="field"><div class="line"><b><a href="./'+dir+'/'+name+'.txt" target="_blank" rel="noopener">'+name+'</a><small>'+(name==='话题'?d.tags.length+' 个':value.length+' 字')+'</small></b><button data-field="'+id+'" aria-label="复制'+channel+name+'">复制</button></div><div id="'+id+'" class="text'+(k===2?' tags':'')+'">'+esc(value)+'</div></div>'
 }
 html+='<span hidden id="full'+i+'">'+esc(body)+'</span><button class="all" data-field="full'+i+'" aria-label="复制'+channel+label+'">复制'+label+'　'+body.length+' 字</button></div></article>'
}
html+='<footer><div class="footbar">三份标题均为「妖术」。主题全名保存在每个平台的主题和标签文件里，话题用连续写法 <span class="metafoot">#Kling45Preview模型测试</span>。</div>本包仅含图文，正片另存为「'+path.basename(movie)+'」。发布前请确认配乐使用权限和平台 AI 内容标识。当前未上传。</footer></main><div id="msg" role="status" aria-live="polite"></div><script>'+script+'</script></body></html>'
md+='## 发布前核对\n\n1. 确认全程配乐版，以及《Shadow of the Broken Sword》和《Shadow Duel》两首配乐的发布范围、署名与使用权限。两首本地文件均标明由 Suno 生成，现有物料未核实授权范围。\n2. 选择对应平台的单张 JPG，在投稿界面预览实际裁切和片名。封面已含题字，避免重复叠字。确认生成内容标识与剧情演绎选项。\n3. 检查主题、话题识别和可见范围。上传后如有需要，再登记平台链接、日期和使用的封面。\n'
write(mdFile,md);write(pageFile,html)
const zip=path.join(base,'妖术_三平台发布物料.zip')
const os=require('node:os'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'ypack-')),archive=path.join(temp,'pack.zip')
const pack="import sys,zipfile\nwith zipfile.ZipFile(sys.argv[1],'w',compression=zipfile.ZIP_DEFLATED,compresslevel=8) as z:\n for item in sys.argv[2:]: z.write(item)"
require('node:child_process').execFileSync('python3',['-c',pack,archive,...allFiles.map(f=>path.relative(base,path.join(dest,f)))],{cwd:base})
fs.copyFileSync(archive,zip)
fs.rmSync(temp,{recursive:true,force:true})
console.log(allFiles.length,'份物料，已打包',fs.statSync(zip).size)
