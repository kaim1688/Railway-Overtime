import {buildRenderer} from './rolling-stock.js?v=a4e4291cfa1b';

const gold=[1,.704,.31], silver=[.91,.93,1];
export const trains=[
  {name:'翡翠號',weight:45,body:[.033,.35,.32],trim:gold,light:'#ffda88'},
  {name:'櫻花號',weight:25,body:[.96,.405,.54],trim:[1,.84,.64],light:'#ffbaca'},
  {name:'月光號',weight:20,body:[.12,.26,.64],trim:silver,light:'#9edbff'},
  {name:'黃金號',weight:8,body:[.92,.49,.1],trim:[1,.83,.38],light:'#ffdc60'},
  {name:'星河夢境號',weight:2,body:[.09,.54,.89],trim:silver,light:'#93edff',sky:true}
];
export function drawTicket(random=Math.random){
  let n=random()*100;
  for(const train of trains){n-=train.weight;if(n<0)return train;}
  return trains.at(-1);
}
export const clamp=n=>Math.max(0,Math.min(1,n));
export function smooth(n){n=clamp(n);return n*n*(3-2*n);}
const lerp=(a,b,t)=>a+(b-a)*t;
export const TAU=Math.PI*2;

// Hand surveyed centreline and rolling stock width in the coordinates of the four paintings.
// Accumulate arc length in car widths, correcting the foreshortened depth axis.
function survey(anchors,sky=false){
  const table=[];
  let length=0;
  for(let i=0;i<anchors.length-1;i++){
    const a=anchors[i-1]||anchors[i],b=anchors[i],c=anchors[i+1],d=anchors[i+2]||c;
    for(let j=0;j<=32;j++){
      if(i&&j===0)continue;
      const t=j/32;
      const [x,y,w]=b.map((v,k)=>v+.5*t*((c[k]-a[k])+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))));
      const prev=table.at(-1);
      if(prev)length+=Math.hypot(x-prev.x,(y-prev.y)/(sky ? .95 : .34))*2/(w+prev.w);
      table.push({x,y,w,length});
    }
  }
  const at=s=>{
    let lo=0,hi=table.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(table[m].length<s)lo=m;else hi=m;}
    const a=table[lo],b=table[hi],f=(s-a.length)/(b.length-a.length);
    return {x:lerp(a.x,b.x,f),y:lerp(a.y,b.y,f),w:lerp(a.w,b.w,clamp(f))};
  };
  return {at,length,sky};
}
const wide=survey([[838,482,15],[782,489,18],[742,499,21],[748,508,24],[798,519,27],
  [876,535,33],[942,557,44],[966,584,60],[960,610,77],[933,642,96],[872,683,121],
  [775,738,151],[631,823,194],[475,949,251],[230,1180,334],[-200,1750,476]]);
const phone=survey([[290,449,11],[237,458,13],[218,466,15],[236,476,18],[305,493,23],
  [345,510,30],[352,529,40],[333,554,54],[279,590,78],[188,642,103],[60,713,139],
  [-78,801,208],[-325,1030,320]]);
const clouds=survey([[1090,183,12],[951,138,17],[765,125,24],[572,190,34],[407,201,36],[219,134,31],[65,95,18]],true);
const cloudsTall=survey([[650,217,13],[532,189,20],[407,151,28],[292,164,36],[180,214,42],[66,227,43],[-138,171,36]],true);
export const routeFor=(portrait,sky)=>sky?(portrait?cloudsTall:clouds):(portrait?phone:wide);
const pitch=2.68;
export function consist(track,elapsed){
  const sky=track.sky, span=track.length;
  const time=clamp((elapsed-1.05)/7.66);
  // Spend a little longer on the station approach and let perspective supply acceleration.
  const u=sky?time:time+.065*Math.sin(Math.PI*time);
  const front=(span+pitch*2.6)*(u*(.86+.14*u));
  const cars=[];
  for(let i=2;i>=0;i--){
    const distance=front-pitch*(i+.5);
    const p=track.at(distance),a=track.at(distance-pitch/2),b=track.at(distance+pitch/2);
    const dx=(b.x-a.x)/pitch,dy=(b.y-a.y)/pitch;
    const yaw=sky?-Math.PI/2:Math.atan2(dx,Math.max(.001,dy/.34));
    const tilt=sky ? .12 : .34;
    cars.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2+Math.sin(distance*6)*p.w*.006,dx,dy,
      width:p.w,deck:Math.sqrt(1-tilt*tilt),slope:Math.max(-.23,Math.min(.23,(b.w-a.w)/(pitch*p.w))),
      sx:Math.cos(yaw),sy:tilt*Math.sin(yaw),yaw,engine:i===0,distance});
  }
  return {front,cars};
}
function point(car,x,y,z){
  const w=car.width*(1+z*car.slope);
  return {x:car.x+car.dx*z+x*w*car.sx,y:car.y+car.dy*z+w*(x*car.sy-y*car.deck)};
}
function load(name){
  const img=new Image();
  img.src='assets/'+name+'.webp';
  return img.decode().then(()=>img);
}
export function halo(ctx,x,y,r,color,intensity=1){
  if(intensity<=0||r<=0)return;
  ctx.save();ctx.globalAlpha*=clamp(intensity);
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffbe7');g.addColorStop(.12,color);g.addColorStop(.4,color+'60');g.addColorStop(1,color+'00');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
}
function mistStamp(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  for(let i=0;i<26;i++){
    const x=64+Math.sin(i*2.41)*i*1.43,y=64+Math.cos(i*2.41)*i*1.32;
    const g=ctx.createRadialGradient(x,y,0,x,y,27);
    g.addColorStop(0,'#fff9eb88');g.addColorStop(.52,'#efeff051');g.addColorStop(1,'#c7ddff00');
    ctx.fillStyle=g;ctx.fillRect(x-27,y-27,54,54);
  }
  return c;
}
function skyRail(ctx,route,front,elapsed,color){
  const t0=clamp((elapsed-.16)/3.8)*route.length;
  const end=Math.min(route.length,Math.max(t0,front+4));
  const start=Math.max(0,front-15);
  const fade=smooth(elapsed/.95)*smooth((9.4-elapsed)/1.25);
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=start;i<end;i+=.13){
    const a=route.at(i),b=route.at(i+.13);
    ctx.globalAlpha=.8*fade*smooth((end-i)/3)*smooth((i-start)/2);
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(.8,a.w*.036);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
    ctx.moveTo(a.x,a.y+4);ctx.lineTo(b.x,b.y+4);ctx.stroke();
    if(Math.sin(i*9)>.22)halo(ctx,a.x,a.y-3+Math.sin(i*32+elapsed*2)*12,3+a.w*.09,'#fff3ad');
  }
  ctx.restore();
}
// Cut out the platform lip and oil lamp so the carriages pass behind them.
const cutWide='M0 0H1672V490H1090L1071 605L1060 569L1050 559Q1045 506 1026 505Q977 500 982 581L964 625L967 687L980 710L880 742L858 960H0Z';
const cutTall='M0 0H841V390H433L427 539L412 508L410 486Q392 452 369 479L361 506L346 523L336 609L345 649L274 665L242 840H0Z';

export function createRailway(){
  const surface=document.createElement('canvas');
  let render,atlas,steam,loading,atlasLoading,trip,previousFrame,smoke=[],smokeAt=0;
  const cuts=[new Path2D(cutWide),new Path2D(cutTall)];
  function prepare(lite){
    if(!steam)steam=mistStamp();
    if(lite||render===null) {
      if(!atlas&&!atlasLoading)atlasLoading=load('rolling-stock').then(v=>atlas=v).catch(()=>{atlasLoading=null;});
    } else if(!loading) {
      loading=Promise.all([load('coach'),load('crest')]).then(images=>{
        render=buildRenderer(surface,images);
        if(!render)prepare(true);
      }).catch(()=>{render=null;prepare(true);});
    }
  }
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();render=null;prepare(true);});
  surface.addEventListener('webglcontextrestored',()=>{loading=null;render=undefined;});
  function stop(){
    trip=null;smoke.length=0;previousFrame=null;
    if(surface.width>1)surface.width=surface.height=1;
  }
  function begin(train,lite){
    stop();trip={train,start:performance.now()};prepare(lite);
    smokeAt=0;
  }
  function draw(ctx,portrait,night,lite,now,wind){
    if(!trip)return null;
    const {train,start}=trip;
    const elapsed=(now-start)*.001;
    if(elapsed>=9.6){stop();return null;}
    const dt=previousFrame?Math.min(.1,(now-previousFrame)/1000):0;
    previousFrame=now;
    const track=routeFor(portrait,train.sky);
    const {front,cars}=consist(track,elapsed);
    const engine=cars[2],nose=track.at(front),s=nose.w;
    const light=point(engine,0,1.11,1.21);
    const stack=point(engine,0,1.41,.77);
    const pass=smooth((s-45)/80)*smooth((track.length+2-front)/6);
    const length=track.length;
    ctx.save();
    if(train.sky)skyRail(ctx,track,front,elapsed,train.light);
    else ctx.clip(cuts[+portrait]);
    const alpha=smooth((elapsed-.75)/.86)*smooth((8.8-elapsed)/.65);
    if(elapsed<2.25){
      const place=track.at(0);
      halo(ctx,place.x,place.y-place.w,29+elapsed*8,train.light,Math.sin(elapsed*Math.PI/2.25));
    }
    // Perspective sweep of the lamp over the sleepers, behind the rolling stock.
    if(!train.sky&&night&&front<length){
      const far=track.at(front+1.8);
      const g=ctx.createLinearGradient(light.x,light.y,far.x,far.y);
      g.addColorStop(0,'#ffeb919b');g.addColorStop(1,'#ffd36e00');
      ctx.save();ctx.globalAlpha=alpha;ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(light.x,light.y);ctx.lineTo(far.x-far.w*.92,far.y-far.w*.15);
      ctx.lineTo(far.x+far.w*.72,far.y+far.w*.41);ctx.fill();ctx.restore();
    }
    const visible=cars.filter(c=>c.distance>-.95&&c.distance<length+.95);
    if(visible.length&&alpha>0){
      ctx.save();ctx.globalAlpha=alpha;
      if(!train.sky)for(const car of visible) {
        ctx.save();ctx.translate(car.x,car.y);ctx.rotate(Math.atan2(car.dy,car.dx));
        ctx.scale(Math.hypot(car.dx,car.dy)*1.76+car.width*.24,car.width*.31);
        const g=ctx.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,'#130c0afc');g.addColorStop(.7,'#120c1266');g.addColorStop(1,'#06060900');
        ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
      }
      if(train.sky)ctx.globalAlpha*=.9;
      if(render&&!lite){
        // Rasterise only the strip occupied by the tracks, with a fixed upper pixel budget.
        const left=portrait?-32:0,top=train.sky?0:(portrait?315:200);
        const width=train.sky?(portrait?875:1260):(portrait?490:1110),height=train.sky?320:(portrait?505:752);
        const scale=portrait?1:.88;
        if(surface.width!==Math.round(width*scale)||surface.height!==Math.round(height*scale)){
          surface.width=Math.round(width*scale);surface.height=Math.round(height*scale);
        }
        const group=visible.map(car=>({...car,x:(car.x-left)*scale,y:(car.y-top)*scale,
          width:car.width*scale,dx:car.dx*scale,dy:car.dy*scale}));
        if(render(group,train,night,front/.208))ctx.drawImage(surface,left,top,width,height);
      }else if(atlas){
        for(const car of visible){
          const row=(car.engine?0:4)+Math.min(3,Math.round(Math.abs(car.yaw)/.477));
          const unit=car.width/118;
          ctx.save();ctx.translate(car.x,car.y);ctx.scale(car.yaw<0?-unit:unit,unit);
          ctx.drawImage(atlas,384*trains.indexOf(train),272*row,384,272,-192,-202,384,272);
          ctx.restore();
        }
      }
      const tail=cars[0];
      if(tail.distance>0){
        const lamp=point(tail,tail.yaw<0 ? .49 : -.49,.45,-1.22);
        halo(ctx,lamp.x,lamp.y,tail.width*.125,'#ff4623',.99);
      }
      halo(ctx,light.x,light.y,Math.max(7,s*(night ? .51 : .24)),train.light,night ? .93 : .64);
      ctx.restore();
    }
    if(elapsed>.76&&front<length&&elapsed-smokeAt>(lite ? .21 : .076)){
      smokeAt=elapsed;
      smoke.push({x:stack.x,y:stack.y,w:engine.width,t:elapsed,dir:Math.random()-.5});
    }
    smoke=smoke.filter(p=>elapsed-p.t<1.48);
    for(const p of smoke){
      const age=(elapsed-p.t)/1.48;
      p.x+=dt*p.w*(wind*.3+p.dir*.32);p.y-=dt*p.w*(1.1-.68*age);
      const r=(.18+age*.84)*p.w;
      ctx.globalAlpha=(1-age)**1.4*(night ? .45 : .67)*smooth((9.5-elapsed)/.9);
      if(train.sky)halo(ctx,p.x,p.y,Math.min(14,r),train.light);
      else ctx.drawImage(steam,p.x-r,p.y-r,r*2,r*2);
    }
    ctx.restore();
    return {elapsed,pass:train.sky?0:pass,x:nose.x,y:nose.y,sky:!!train.sky};
  }
  return {begin,draw,stop,prepare};
}
