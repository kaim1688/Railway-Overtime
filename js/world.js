import {createRailway,drawTicket,trains} from './railway.js?v=728a239d4215';
import {createSeasons,scenes} from './seasons.js?v=728a239d4215';
import {createLandscape,createScarfMotion} from './scarf.js?v=728a239d4215';

// The world never reads the workbook. Canvas positions are mapped from the artwork,
// including its crop, CSS parallax, mobile framing and tablet layout.
export function initWorld(host, page, $) {
  const key='railway-overtime-quality';
  const root=document.documentElement;
  const buttons=[...page.querySelectorAll('[name=quality]')];
  let quality=navigator.hardwareConcurrency<=2?'lite':'balanced';
  try {
    const saved=localStorage.getItem(key);
    if(buttons.some(b=>b.value===saved))quality=saved;
  } catch { /* session only */ }
  buttons.find(b=>b.value===quality).checked=true;
  for(const button of buttons)button.onchange=()=>{
    quality=button.value;
    try {localStorage.setItem(key,quality);}catch{ /* session only */ }
    sync();
  };
  const size=document.getElementById('font-size');
  $('preferences').onclick=()=>{
    $('copy-size').value=size.value;
    $('settings').showModal();sync();
  };
  $('copy-size').onchange=e=>{
    size.value=e.target.value;
    size.dispatchEvent(new Event('change'));
  };
  $('settings').onclose=()=>{sync();$('preferences').focus();};
  const frame=page.querySelector('.vista');
  const layers=[...page.querySelectorAll('.landscape')].map(createLandscape);
  const scarf=createScarfMotion();
  const canvas=$('air'),ctx=canvas.getContext('2d');
  const railway=createRailway(),weather=createSeasons();
  const mouse=matchMedia('(pointer:fine)');
  const desktop=matchMedia('(min-aspect-ratio:11/10)');
  const wide=matchMedia('(min-aspect-ratio:2/3)');
  const controls=[...page.querySelectorAll('.wonder')];
  const touch=page.querySelector('.touch-layer');
  let id=0,last=0,night=false,active=false,epic=false,lite=false,scene,view,area;
  let tx=0,ty=0,x=0,y=0,until=0,skyUntil=0,trainEnd=0,passed=false;
  function resize(){
    x=y=0;
    frame.style.removeProperty('--px');frame.style.removeProperty('--py');
    const rect=frame.getBoundingClientRect(),parent=page.getBoundingClientRect();
    if(!parent.width||!rect.width)return;
    view=wide.matches?scenes.wide:scenes.tall;
    for(const layer of layers)layer.fit(view);
    area={left:rect.left-parent.left,top:rect.top-parent.top,sx:rect.width/view.w,sy:rect.height/view.h};
    const layer=touch.getBoundingClientRect(),sign=$('station-sign').getBoundingClientRect();
    page.style.setProperty('--scene-height',rect.height+'px');
    // The painting can extend past both edges. On cropped tablets the second
    // flower bed is the one you can actually see. Keep the focus ring on screen.
    const positions={};
    for(const button of controls){
      const action=button.dataset.action;
      let [a,b]=view[action];
      if(action==='flowers'&&(layer.left+a*area.sx<24||parent.height<480)){a=1588;b=834;}
      let u=layer.left+a*layer.width/view.w,v=layer.top+b*layer.height/view.h;
      if(action==='tree'&&u<sign.right+28&&v<sign.bottom+26) {
        if(wide.matches)u=sign.right+32;
        else {v=sign.bottom+25;u=parent.width*.44;}
      }
      if(action==='moon'||action==='lantern')v=Math.max(v,sign.bottom+14);
      const left=Math.max(parent.left+25,Math.min(parent.right-25,u))-layer.left;
      const top=Math.max(parent.top+25,Math.min(parent.bottom-65,v))-layer.top;
      button.style.left=left+'px';button.style.top=top+'px';
      positions[action]=[left*view.w/layer.width,top*view.h/layer.height];
    }
    weather.configure(view,night,quality,positions);
    if(!active)return;
    const width=parent.width,height=parent.height;
    const scale=Math.min(epic?1.7:lite?1:1.35,devicePixelRatio,Math.sqrt((epic?3200000:lite?950000:1500000)/(width*height)));
    canvas.width=Math.round(width*scale);
    canvas.height=Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
  }
  const watcher=new ResizeObserver(resize);
  watcher.observe(page);watcher.observe(frame);
  wide.addEventListener('change',resize);
  function animate(){
    const enabled=ctx&&!page.classList.contains('paused')&&!$('settings').open&&root.dataset.motion==='on';
    active=!!(enabled&&(!lite||performance.now()<Math.max(until,trainEnd)));
    cancelAnimationFrame(id);
    last=0;
    resize();
    if(active)id=requestAnimationFrame(draw);
    else {
      canvas.width=canvas.height=1;
      frame.style.removeProperty('--sway');frame.style.removeProperty('--bell');
    }
  }
  function sync(){
    night=host.dataset.theme==='dark';
    epic=quality==='epic';lite=quality==='lite';
    host.dataset.quality=quality;
    const target=night?'moon':'dawn';
    if(scene!==target){
      if(!scene)layers[0].theme=target;
      const top=layers[0].theme!==target;
      if(top)layers[1].theme=target;
      page.classList.toggle('reveal',top);
      scene=target;
      skyUntil=0;
    }
    $('motion-note').textContent=$('motion').disabled?'已依系統偏好減少動態。':
      root.dataset.motion==='on'?'按月台右上角的暫停鍵，即可關閉動畫。':'已關閉動畫，畫質設定會在啟用動畫後生效。';
    if(root.dataset.motion!=='on'||page.classList.contains('paused')||$('settings').open){
      skyUntil=until=0;weather.move(null);
    }
    if(trainEnd>performance.now())railway.prepare(lite);
    animate();
  }
  page.onpointermove=e=>{
    if(!active||!mouse.matches||!area)return;
    if(epic&&desktop.matches){
      tx=(.5-e.clientX/innerWidth)*9;ty=(.5-e.clientY/innerHeight)*6;
    }
    weather.move({x:(e.pageX-area.left-x)/area.sx,y:(e.pageY-area.top-y)/area.sy});
  };
  page.onpointerleave=()=>{tx=ty=0;weather.move(null);};
  function draw(now){
    if(!active)return;
    if(lite&&now>Math.max(trainEnd,until)){animate();return;}
    id=requestAnimationFrame(draw);
    if(now-last<(epic?15:lite?45:31)||!area)return;
    const dt=last?Math.min(.075,(now-last)*.001):.016;
    last=now;
    if(epic&&desktop.matches&&Math.abs(x-tx)+Math.abs(y-ty)>.05){
      x+=(tx-x)*.055;y+=(ty-y)*.055;
      frame.style.setProperty('--px',x+'px');frame.style.setProperty('--py',y+'px');
    }
    ctx.clearRect(0,0,canvas.width*4,canvas.height*4);
    ctx.save();
    ctx.translate(area.left+x,area.top+y);
    ctx.scale(area.sx,area.sy);
    const wind=weather.advance(dt);
    const train=railway.draw(ctx,view===scenes.tall,night,lite,now,wind);
    if(!lite){
      const pose=scarf.advance(dt,wind,train?.pass||0);
      for(const layer of layers)if(layer.theme===scene)layer.paint(pose);
    }
    if(train)page.style.setProperty('--draft',train.pass.toFixed(2));
    const bell=weather.draw(ctx,dt,wind,train);
    ctx.restore();
    if(!lite||Math.abs(bell)>.01||train||until>now){
      const gust=wind*(epic?1:.72)+(train?.pass||0)*1.3;
      frame.style.setProperty('--sway',(gust*1.64).toFixed(2)+'deg');
      frame.style.setProperty('--bell',(gust*1.2+bell).toFixed(2)+'deg');
    }
    const blink=!!(train?.pass>.45&&train.pass<.79);
    if(blink!==passed){passed=blink;page.classList.toggle('train-blink',blink);}
  }
  function surprise(name){
    if(!ctx||root.dataset.motion!=='on'||$('pet-cat').disabled||!view)return;
    if(name==='island')skyUntil=performance.now()+5000;
    weather.trigger(name);
    until=Math.max(until,performance.now()+({cat:1300,moon:2100,tree:7300,flowers:10600,lantern:3000,island:5100}[name]));
    if(!active)animate();
  }
  for(const button of controls)button.onclick=()=>surprise(button.dataset.action);
  function depart(){
    const train=performance.now()<skyUntil?trains.at(-1):drawTicket();
    skyUntil=0;trainEnd=performance.now()+9600;
    railway.begin(train,lite);
    if(!active)animate();
    return train.name;
  }
  function stop(){
    railway.stop();trainEnd=0;passed=false;
    frame.style.removeProperty('--sway');frame.style.removeProperty('--bell');
    page.classList.remove('train-blink');
    page.style.removeProperty('--draft');
    if(lite)animate();
  }
  return {sync,depart,stop,greet:()=>surprise('cat')};
}
