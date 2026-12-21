// 在绘制页面前确定主题。主站、独立卷页和榜单均内嵌同一份逻辑。
const siteTheme=(()=>{
 const key='shijuan.theme.1',root=document.documentElement;
 const valid=v=>['rice','white','night'].includes(v);
 function sync(value){
  if(!valid(value))return;
  root.dataset.theme=value;
  for(const radio of document.querySelectorAll('#themePicker input'))radio.checked=radio.value===value;
  const paper=document.getElementById('paper');
  if(paper)paper.value=value;
  window.dispatchEvent(new CustomEvent('themechange',{detail:value}));
 }
 function choose(value){
  if(!valid(value))return;
  sync(value);
  try{localStorage.setItem(key,value)}catch{}
 }
 function loadTheme(){
  try{
   const v=localStorage.getItem(key) || JSON.parse(localStorage.getItem('shijuan.library.1')||'{}').prefs?.paper;
   if(valid(v))return v;
  }catch{}
  return root.dataset.theme||'rice';
 }
 sync(loadTheme());
 document.addEventListener('DOMContentLoaded',()=>{
  const el=document.getElementById('themePicker');
  if(!el)return;
  sync(root.dataset.theme);
  const trigger=el.querySelector('summary');
  el.addEventListener('change',e=>{
   choose(e.target.value);
   el.open=false;
   trigger.focus({preventScroll:true});
  });
  document.addEventListener('click',e=>{
   if(!el.contains(e.target))el.open=false;
   else if(e.target.matches('input:checked'))el.open=false;
  });
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&el.open){el.open=false;trigger.focus({preventScroll:true})}
  });
  el.addEventListener('focusout',e=>{if(e.relatedTarget&&!el.contains(e.relatedTarget))el.open=false});
 });
 window.addEventListener('pageshow',()=>sync(loadTheme()));
 window.addEventListener('storage',e=>{if(e.key===key)sync(e.newValue)});
 return {choose,get current(){return root.dataset.theme}};
})();
