import {clamp,smooth,halo,TAU} from './railway.js?v=a4e4291cfa1b';

const rand=Math.random;
const sin=Math.sin,cos=Math.cos;
export const scenes={
  wide:{w:1672,h:941,floor:932,cat:[1200,438],tree:[377,99],moon:[575,176],
    island:[810,219],lantern:[1287,196],flowers:[140,845],oil:[1020,661],scarf:[1500,567],
    streams:[[772,228,78],[820,220,152],[830,224,118],[857,223,124],[708,293,66]],
    gardens:[[.13,.86],[.87,.91],[.39,.61],[.546,.456],[.972,.74],[.52,.77]]},
  tall:{w:841,h:1870,floor:795,cat:[520,402],tree:[330,141],moon:[180,204],
    island:[259,294],lantern:[591,226],flowers:[769,710],oil:[383,589],scarf:[728,509],
    streams:[[224,305,67],[259,299,118],[269,301,112],[285,303,76],[169,316,59]],
    gardens:[[.13,.76],[.89,.89],[.11,.56],[.44,.47],[.96,.71],[.38,.88]]}
};
export function eventGain(time,start,duration){
  const k=clamp((time-start)/duration);
  return smooth(k*5)*smooth((1-k)*3);
}
function sprite(leaf,tone){
  const el=document.createElement('canvas'); el.width=el.height=64;
  const c=el.getContext('2d');c.translate(32,32);
  const outline=new Path2D(leaf?'M-21 17Q-22-11 20-22Q22 13-21 17':'M0 24C-21 13-23-13-5-22L-1-15L5-24C26-14 17 13 0 24');
  const grad=c.createLinearGradient(-17,-15,13,20);
  const colors=leaf?[['#fff6a2','#f9af35','#c55719'],['#ffcd91','#e76732','#8c381c'],['#f2ffff','#83dcff','#547cb9']]:
    [['#fff3e2','#ffbaca','#eb6592'],['#ffced8','#fa82ab','#c93762'],['#ffffff','#ffe1ea','#fda1c2']];
  colors[tone].forEach((color,i)=>grad.addColorStop(i*.5,color));
  c.fillStyle=grad;c.strokeStyle=leaf?'#ffda9a':'#fff4e3';c.lineWidth=1.4;c.fill(outline);c.stroke(outline);
  c.beginPath();c.moveTo(leaf?-27:0,22);c.quadraticCurveTo(0,7,leaf?17:1,leaf?-19:-12);c.stroke();
  if(leaf){
    c.lineWidth=.8;
    for(let i=-10;i<=8;i+=8){c.beginPath();c.moveTo(i,-i+4);c.lineTo(i-3,-i-6);c.moveTo(i,-i+4);c.lineTo(i+11,-i+2);c.stroke();}
  }
  return el;
}

export function createSeasons(){
  const shapes=[false,true].map(leaf=>[0,1,2].map(t=>sprite(leaf,t)));
  const stars=Array.from({length:52},()=>[rand(),rand(),rand()*TAU]);
  const spark=new Path2D('M0 -8Q1 -1 6 0Q1 1 0 8Q-1 1 -6 0Q-1 -1 0 -8');
  const colors=['#ffd760','#d6fe76','#78e4ff','#fff4cb'];
  let scene,points,night,epic,lite,wind=0,windTarget=0,shift=0,next,clock=0;
  let flakes=[],flies=[],rays=[],pulse={},pointer=null,dance=[],lastWake=0;
  function seed(initial=false){
    const z=rand(),a=rand()*TAU;
    return {x:rand()*scene.w,y:initial?rand()*scene.floor:-28,z,a,spin:(rand()-.5)*3,
      tone:Math.floor(rand()*3),vx:0,vy:0,age:0};
  }
  function fly(i){
    const [x,y]=scene.gardens[i%scene.gardens.length],r=rand();
    const hx=x*scene.w+(rand()-.5)*scene.w*.13,hy=y*scene.floor+(rand()-.5)*120;
    return {x:hx,y:hy,hx,hy,z:rand(),a:rand()*TAU,vx:0,vy:0,wait:0,color:colors[r<.56?0:r<.81?1:r<.97?2:3]};
  }
  function configure(view,dark,quality,targets=view){
    points=targets;
    if(scene===view&&night===dark&&epic===(quality==='epic')&&lite===(quality==='lite'))return;
    scene=view;night=dark;epic=quality==='epic';lite=quality==='lite';
    const count=Math.round((scene===scenes.tall ? .68 : 1)*(epic?62:33));
    flakes=Array.from({length:lite?0:night?Math.round(count*.5):count},()=>seed(true));
    flies=Array.from({length:night&&!lite?count:0},(_,i)=>fly(i));
    next=clock+60+rand()*60;pulse={};rays=[];pointer=null;wind=0;shift=0;dance=[];
  }
  function when(name){return clock-(pulse[name]??-100);}
  function trigger(name){
    pulse[name]=clock;
    if(name==='tree'){
      const count=lite?13:epic?82:42;
      for(let i=0;i<count;i++){
        const p=seed();
        const [x,y]=points.tree;
        p.x=x+(rand()-.55)*scene.w*.38;p.y=y+rand()*66;
        p.y=Math.max(0,p.y);p.vx=rand()*110;p.vy=20+rand()*90;
        p.pink=true;p.life=3+rand()*2.5;p.delay=rand()*1.65;
        flakes.push(p);
      }
    }
    if(name==='flowers'){
      dance=Array.from({length:lite?7:epic?46:23},(_,i)=>({...fly(i),i}));
    }
    if(name==='cat'){
      rays=Array.from({length:10},(_,i)=>({a:i*TAU/10+rand()*.15,v:.7+rand()*.6}));
    }
  }
  function advance(dt){
    clock+=dt;
    if(!lite&&clock>next){
      trigger(night?'flowers':'tree');next=clock+60+rand()*60;
    }
    if(clock>=shift){
      shift=clock+3+rand()*7;windTarget=[-.22,.01,.14,.24,.69,1.25][Math.floor(rand()*6)];
    }
    wind+=(windTarget-wind)*(1-Math.exp(-dt*.86));
    return wind+.14*sin(clock*.73)+1.85*eventGain(when('tree'),0,5);
  }
  function wake(train,dt){
    if(!train||train.pass<.08||train.y>scene.floor+80){lastWake=0;return;}
    if(clock-lastWake<(epic ? .064 : .095))return;
    lastWake=clock;
    for(let i=0;i<(lite?1:night?2:3);i++){
      const p=seed(),side=rand()<.5?-1:1;
      p.x=train.x+side*(42+rand()*88);p.y=train.y+rand()*40;
      p.vx=side*(140+rand()*210);p.vy=-(132+rand()*245);p.life=1.3+rand()*1.1;
      p.spin*=4;p.z=.41+rand()*.54;
      flakes.push(p);
    }
  }
  function drift(ctx,p,dt,breeze,train){
    p.age+=dt;
    if(p.delay && p.age<p.delay)return;
    const age=p.age-(p.delay||0),phase=clock*(.8+p.z)+p.a;
    const near=p.z**2,fall=night?61:43;
    const speed=fall*(.45+near*1.35);
    const push=train?train.pass*clamp(1-Math.hypot(p.x-train.x,p.y-train.y)/350):0;
    p.vx+=((p.x<(train?.x??0)?-1:1)*push*520-p.vx*1.24)*dt;
    p.vy*=Math.exp(-1.28*dt);
    p.x+=dt*(p.vx+speed*(breeze*1.44+.42*sin(phase)));
    p.y+=dt*(p.vy+speed*(1+.3*cos(phase*1.6)));
    if(p.x>scene.w+30)p.x=-25;
    if(p.x< -30)p.x=scene.w+25;
    if(p.y>scene.floor+26&&!p.life){Object.assign(p,seed());return;}
    let r=(5+near*17)*(night&&!p.pink?1.37:1);
    if(epic&&p.z>.966)r*=1.6;
    const face=.24+.76*Math.abs(sin(phase*1.35));
    const fade=(p.life?smooth((p.life-age)*1.45):1)*smooth((scene.floor+22-p.y)/90);
    const menu=(scene===scenes.wide && p.x<scene.w*.37 && p.y>scene.h*.26 && p.y<scene.h*.79);
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.spin*clock+sin(phase)+breeze*.3);
    const faceDistance=Math.hypot(p.x-scene.cat[0],p.y-scene.cat[1]);
    ctx.globalAlpha=fade*(menu ? .36 : 1)*(.6+.38*face)*(.09+.91*smooth((faceDistance-74)/94));
    ctx.scale(face,1);
    ctx.drawImage(shapes[+(night&&!p.pink)][p.tone],-r,-r,2*r,2*r);
    ctx.restore();
  }
  function swarm(ctx,dt,train,breeze){
    for(const p of flies){
      const t=clock*(.54+.48*p.z)+p.a;
      if(p.wait<clock&&rand()<dt*.085)p.wait=clock+rand()*2.1;
      const k=p.wait>clock ? .1 : 1;
      const x=p.hx+Math.sin(t)*55+sin(t*.42)*62+breeze*17;
      const y=p.hy+cos(t*1.43)*38+sin(t*.47)*46;
      p.vx+=((x-p.x)*k-p.vx*1.53)*dt;p.vy+=((y-p.y)*k-p.vy*1.53)*dt;
      function scatter(pt,radius,strength){
        if(!pt)return;
        const dx=p.x-pt.x,dy=p.y-pt.y,d=Math.hypot(dx,dy)||1;
        const impulse=dt*clamp(1-d/radius)*strength/d;
        p.vx+=impulse*dx;p.vy+=impulse*dy;
      }
      scatter(pointer,125,790);
      if(train&&!train.sky)scatter(train,255,train.pass*2200);
      p.x+=dt*p.vx;p.y+=dt*p.vy;
      const intensity=(.14+.86*(.5+.5*sin(2.72*t))**1.7)*smooth((scene.floor+20-p.y)/55);
      halo(ctx,p.x,p.y,8+p.z*13,p.color,intensity);
      halo(ctx,p.x,p.y,2.6+p.z*3.4,'#fffdd7',intensity);
    }
  }
  function festival(ctx){
    const age=when('flowers');
    if(age>10.5)return;
    const phone=scene===scenes.tall;
    for(const p of dance){
      const t=clamp((age-p.z*1.5)/8.6),g=smooth(t);
      const start=points.flowers;
      const x=start[0]+(scene.island[0]-start[0])*g+sin(g*TAU)*(phone?-180:170);
      const y=start[1]+(scene.island[1]-start[1])*g+sin(g*TAU*1.9)*74;
      const angle=p.a+g*TAU*1.7,swirl=25+52*sin(Math.PI*g);
      const r=(9+6*p.z)*(1-g*.58);
      halo(ctx,x+cos(angle)*swirl,y+sin(angle)*swirl*.63,r,night?p.color:'#ffba57',eventGain(t,0,1));
    }
  }
  function sky(ctx){
    const phone=scene===scenes.tall;
    if(night){
      ctx.fillStyle='#fff8da';
      for(const [u,v,a] of stars){
        const x=u*(phone?455:960),y=v*(phone?281:365);
        ctx.globalAlpha=.61*(.5+.5*sin(clock*.89+a))**3;
        const r=1.2+sin(a)*.63;
        ctx.fillRect(x,y,r,r);
      }
      ctx.globalAlpha=1;
      const t=when('moon')/1.8;
      if(t<=1){
        const x=scene.moon[0]+(phone?232:411)*(1-1.4*t),y=scene.moon[1]-112+155*t;
        ctx.save();ctx.globalAlpha=eventGain(t,0,1);
        const g=ctx.createLinearGradient(x,y,x+165,y-56);
        g.addColorStop(0,'#ffffe9');g.addColorStop(1,'#b8eeff00');
        ctx.strokeStyle=g;ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+165,y-56);ctx.stroke();
        halo(ctx,x,y,13,'#bcefff');ctx.restore();
      }
    }
    if(epic){
      for(const [x,y,h] of scene.streams){
        for(let i=0;i<4;i++){
          const u=(clock*(.72+i*.16)+i*.341)%1;
          ctx.globalAlpha=sin(Math.PI*u)*.45;
          ctx.fillStyle=night?'#aeffff':'#ffffff';ctx.fillRect(x+i*1.24,y+u*h,1.4,h*.17);
        }
      }
      ctx.globalAlpha=1;
    }
    const t=when('island')/4.5;
    if(t<1){
      ctx.save();ctx.translate(...scene.island);ctx.globalAlpha=eventGain(t,0,1);
      const r=(phone?119:156)*(.66+.55*smooth(t));
      ctx.rotate(-.12);
      ctx.strokeStyle='#ffedb3';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.ellipse(0,0,r,r*.24,0,0,TAU);ctx.stroke();
      for(let i=0;i<22;i++)halo(ctx,r*cos(i*.286+6*t),r*.24*sin(i*.286+6*t),i%3?4:10,'#ffd26a');
      ctx.restore();
    }
  }
  function tassels(ctx,gust){
    const phone=scene===scenes.tall;
    ctx.save();ctx.translate(...scene.scarf);
    if(phone)ctx.scale(.75,.75);
    ctx.lineCap='round';
    for(let i=0;i<12;i++){
      const t=i/11,x=1-21*t*t,y=73*t-42;
      const offset=gust*6+4*sin(clock*3+t*5);
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+14,y+6,x+13+offset*.6,y+14,x+8+offset,y+21+sin(clock*3+t)*4);
      ctx.strokeStyle=night?'#122638':'#173f42';ctx.lineWidth=2.9;ctx.stroke();
      ctx.strokeStyle=i%3?'#517671':'#d4a962';ctx.lineWidth=1;ctx.stroke();
    }
    ctx.restore();
  }
  function draw(ctx,dt,breeze,train) {
    sky(ctx);
    if(!lite)tassels(ctx,breeze+(train?.pass||0)*1.8);
    wake(train,dt);
    if(night)swarm(ctx,dt,train,breeze);
    festival(ctx);
    for(const p of flakes)drift(ctx,p,dt,breeze,train);
    flakes=flakes.filter(p=>!p.life||p.age<p.life+(p.delay||0));
    if(flakes.length>188)flakes=[...flakes.filter(p=>!p.life),...flakes.filter(p=>p.life).slice(-126)];
    const t=when('cat');
    if(t<1.1)for(const p of rays){
      ctx.save();ctx.translate(scene.cat[0]+cos(p.a)*t*154*p.v,scene.cat[1]+sin(p.a)*t*105*p.v-t*44);
      ctx.globalAlpha=eventGain(t,0,1.1);ctx.fillStyle='#fff2a6';ctx.shadowColor='#ff9900';ctx.shadowBlur=6;
      ctx.fill(spark);ctx.restore();
    }
    const flash=eventGain(when('lantern'),0,2.6);
    if(flash||train?.pass){
      halo(ctx,...scene.lantern,118,'#ffae4b',flash*.55);
      halo(ctx,...scene.oil,140,'#ffcc67',flash*.48+(train?.pass||0)*.37);
    }
    if(epic&&night){
      halo(ctx,...points.flowers,68,'#69d9ff',.26+.14*sin(clock*1.5));
      halo(ctx,...scene.island,62,'#ffc155',.17+.08*cos(clock*1.7));
    }
    return flash*sin(when('lantern')*6)*10;
  }
  return {advance,configure,trigger,draw,move:p=>pointer=p};
}
