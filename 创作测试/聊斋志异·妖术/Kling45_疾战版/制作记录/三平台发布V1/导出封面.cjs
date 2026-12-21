// 《妖术》三平台封面｜用全程配乐成片和原项目透明题字渲染静态视频版式。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process')
const base=path.resolve(__dirname,'../..'),root=path.resolve(base,'../../../../杜骗新书')
const dest=path.join(base,'妖术_三平台发布物料')
const movie=path.join(base,'成片/妖术_疾战全程配乐版_2K.mp4')
const ink=path.join(root,'剧本/妖术/剧集/EP001/剪辑工程/武侠题字初剪V1/妖术_朱砂行书_透明.mov')
const ff=path.join(root,'制作工具/OpenMontage/.venv/bin/ffmpeg')
const channels=['01_抖音','02_快手','03_小红书']
const theme='Kling 4.5 Preview 模型测试'
const shots=[
  // [成片帧号, 图层宽度, 水平偏移, 纵向偏移, 渐入位置, 渐入终点, 渐隐位置, 渐隐终点]
  {kind:'竖封面',w:1080,h:1440,shots:[[8,1156,0,0,-1,-1,309,577],[144,1080,0,828,852,985]],ink:[540,660,810],series:462,topic:858,tag:'箭锋与月下对峙'},
  {kind:'横封面',w:1440,h:1080,shots:[[168,1440,0,0,-1,-1,386,816]],keep:true,ink:[720,739,740],series:531,topic:931,tag:'翻身越刀'},
  {kind:'横封面',w:1920,h:1080,shots:[[415,1920,0,0,-1,-1,412,1025]],keep:true,ink:[954,758,757],series:554,topic:952,tag:'凌空突刺'},
  {kind:'竖封面备用',w:1080,h:1440,shots:[[74,1424,0,0,-1,-1,322,690],[416,1080,0,828,894,1042]],ink:[540,656,865],series:435,topic:880,tag:'巨鬼拔刀与凌空交锋'},
  {kind:'竖封面',w:1080,h:1440,shots:[[365,1216,0,0,-1,-1,375,676],[24,1400,-320,646,774,1166]],ink:[540,691,804],series:486,topic:904,tag:'廊下灯影与箭落碎月'},
  {kind:'横封面备用',w:1920,h:1080,shots:[[364,1920,0,0]],left:true,ink:[490,554,790],series:338,topic:776,tag:'借柱折返'}
].map((d,i)=>{
  const channel=channels[Math.floor(i/2)],file='妖术_'+d.kind+'_'+d.w+'x'+d.h+'.jpg'
  return {...d,channel,file,rel:channel+'/'+file}
})
module.exports={base,dest,movie,channels,theme,shots,ink,ff}
if(require.main===module){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'yaopress-'))
  process.chdir(tmp)
  const run=(args,layers,file)=>execFileSync(ff,['-nostdin','-v','error','-y',...args,'-filter_complex',layers.join(';'),'-map','[print]','-an','-frames:v','1','-q:v','2','-threads','4','-pix_fmt','yuvj444p',file],{stdio:'inherit'})
  function ass(name,w,h,styles,lines){
    const content=['[Script Info]','ScriptType: v4.00+','PlayResX: '+w,'PlayResY: '+h,'WrapStyle: 2','ScaledBorderAndShadow: yes','YCbCr Matrix: TV.709','','[V4+ Styles]','Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding']
    for(const [id,font,size,gap,bgr,bold=-1,ol=0] of styles) content.push('Style: '+[id,font,size,'&H00'+bgr,'&H00'+bgr,'&H500F0E0C','&H800F0E0C',bold,0,0,0,100,100,gap,0,1,ol,ol,5,0,0,0,1].join(','))
    content.push('','[Events]','Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text')
    for(const [style,x,y,txt,an=5] of lines) content.push('Dialogue: 0,0:00:00.00,0:00:10.00,'+style+',,0,0,0,,{\\an'+an+'\\pos('+x+','+y+')}'+txt)
    fs.writeFileSync(name,content.join('\n')+'\n')
  }
  const convert='setsar=1,scale=iw:ih:in_color_matrix=bt709:out_color_matrix=bt601:in_range=tv:out_range=pc,format=yuvj444p[print]'
  const val=(z,lo,hi)=>'clip(('+z+'-'+lo+')/'+(hi-lo)+',0,1)'
  const smooth=(z,lo,hi)=>'(0.5-0.5*cos(PI*'+val(z,lo,hi)+'))'
  function cover(i){
    const d=shots[i],{w,h,series,topic}=d,[cx,cy,tw]=d.ink,th=Math.round(tw*512/1088/2)*2,n=d.shots.length
    const args=[],g=[],sz=w===1080?54:w===1440?55:58,ls=w===1080?46:48
    const file='cover-'+i+'.ass'
    ass(file,w,h,[
      ['book','Songti SC',ls,10,'A4D5F7',-1,1.25],
      ['topic','Helvetica Neue',sz,1.1,'D6EAFF',-1,1.15],
      ['mark','Songti SC',22,0,'6BADDB',0,0]
    ],[['book',cx+5,series,'聊斋志异'],['topic',cx,topic,'Kling 4.5 Preview  {\\fnPingFang SC\\fs'+(sz-2)+'\\fsp3}模型测试'],['mark',cx-145,series,'◆'],['mark',cx+145,series,'◆']])
    for(const [j,[frame,sw,left,top,fi,fe,fo,end]] of d.shots.entries()){
      args.push('-ss',(frame/24).toFixed(8),'-i',movie)
      const sh=Math.round(sw*720/2540)*2
      const ch=Math.min(sh,h-top)
      let fade='1'
      if(fi>=0)fade+='*'+smooth('Y',fi,fe)
      if(i===0&&j===1)fade='1*'+smooth('Y',852,985)+'*max('+smooth('X',95,260)+','+smooth('Y',898,972)+')'
      if(fo>=0)fade+='*(1-'+smooth('Y',fo,end)+')'
      if(d.left)fade='(0.40+0.60*'+smooth('X',520,1100)+'+0.51*(1-'+smooth('Y',125,318)+')*(1-'+smooth('X',206,400)+'))'
      if(d.keep)fade='max('+fade+','+smooth('X',w*.714,w*.826)+'*'+smooth('Y',sh*.59,sh*.942)+'*'+(i===1?'0.58*(1-'+smooth('Y',sh*.964,sh)+')':'0.70')+')'
      const vig='(1-0.12*pow(2*X/W-1,2)-0.06*pow(2*Y/H-1,2))'
      const clip='scale='+sw+':'+sh+':flags=lanczos,setsar=1,format=yuv444p,crop='+w+':'+ch+':'+(-left)+':0,pad='+w+':'+h+':0:'+top+':black'
      const lum='22+(lum(X,Y)-22)*('+fade+')*'+vig
      const cr='127+(cr(X,Y)-127)*('+fade+')',cb='131+(cb(X,Y)-131)*('+fade+')'
      g.push('['+j+':v]trim=end_frame=1,setpts=PTS-STARTPTS,crop=2540:1440:10:0,'+clip+',eq=brightness=0.014:gamma=1.18:contrast=1.07:saturation=1.05,geq=lum_expr=\''+lum+'\':cb_expr=\''+cb+'\':cr_expr=\''+cr+'\'[v'+j+']')
    }
    if(n===2)g.push("[v0][v1]blend=all_expr='if(lt(Y,"+Math.round((d.shots[0][7]+d.shots[1][4])/2)+"),A,B)'[scene]")
    else g.push('[v0]null[scene]')
    args.push('-ss','1.33','-i',ink)
    const x=Math.round(cx-tw/2),y=Math.round(cy-th/2)
    g.push('['+n+':v]trim=end_frame=1,setpts=PTS-STARTPTS,format=rgba,scale='+tw+':'+th+':flags=lanczos,setsar=1,split[vermilion][shade]',
    '[shade]colorchannelmixer=rr=0.043:gg=0.025:bb=0.034:aa=0.93,gblur=sigma=5[soft]',
    '[scene][soft]overlay=x='+x+':y='+(y+7)+':format=yuv444[back]',
    '[back][vermilion]overlay=x='+x+':y='+y+':format=yuv444,drawbox=x='+(cx-264)+':y='+series+':w=105:h=2:c=0xDBB077@0.78:t=fill,drawbox=x='+(cx+159)+':y='+series+':w=105:h=2:c=0xDBB077@0.78:t=fill,ass='+file+','+convert)
    fs.mkdirSync(path.join(dest,d.channel),{recursive:true})
    run(args,g,path.join(dest,d.rel))
    console.log(d.rel)
  }
  function proof(){
    const w=1960,h=1288,args=[],g=['color=c=0x10151a:s='+w+'x'+h+':r=1,format=yuv444p,drawbox=x=50:y=127:w=1860:h=2:c=0x826443:t=fill[b0]']
    const text=[['title',47,67,'妖术',4],['topic',246,76,theme,4],['caption',1908,76,'聊斋志异    /    三平台封面',6]]
    const pos=[[150,222,414,552],[125,856,464,348],[682,868,596,336],[773,222,414,552],[1396,222,414,552],[1305,868,596,336]]
    for(let i=0;i<6;i++){
      const d=shots[i],p=Math.floor(i/2),[x,y,sw,sh]=pos[i]
      if(i%2===0)text.push(['index',284+p*623,177,'0'+(p+1),4],['channel',340+p*623,176,d.channel.slice(3),4])
      text.push(['caption',x+sw/2,y+sh+30,d.kind+'   '+d.w+' × '+d.h,5])
      args.push('-i',path.join(dest,d.rel))
      g.push('['+i+':v]scale='+sw+':'+sh+':flags=lanczos:in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv444p,setsar=1[art'+i+']','[b'+i+'][art'+i+']overlay=x='+x+':y='+y+':format=yuv444[b'+(i+1)+']')
    }
    ass('proof.ass',w,h,[['title','Songti SC',78,10,'D0E7FF'],['channel','PingFang SC',37,2,'D0E7FF'],['topic','PingFang SC',31,1,'96CCF2'],['index','Helvetica Neue',30,1,'7DA6DD'],['caption','PingFang SC',25,1,'C9C6BF',0]],text)
    g.push('[b6]ass=proof.ass,'+convert)
    run(args,g,path.join(dest,'封面总览.jpg'))
  }
  const filter=process.argv.slice(2)
  for(const i of shots.keys()) if(!filter.length||filter.includes(String(i+1)))cover(i)
  proof()
  fs.rmSync(tmp,{recursive:true,force:true})
}
