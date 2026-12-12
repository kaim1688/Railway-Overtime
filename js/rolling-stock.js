// Local space: one unit across the car, +Z toward the buffer, +Y up.
// One static vertex buffer for each model. Wheel, crank and rod motion live in the shader.
const vs = `#version 300 es
precision highp float;
in vec3 pos,normal,paint;
in vec2 uv;
in vec3 crank;
uniform vec2 centre,viewport,forward,side;
uniform float width,angle,slope,yaw,deck;
out vec3 N,albedo,local;
out vec2 st;
void main(){
  vec3 p=pos,n=normal;
  float theta=angle*(crank.z<0.?1.:crank.z)+sign(p.x)*0.7854;
  float c=cos(theta),s=sin(theta);
  mat2 turn=mat2(c,s,-s,c);
  if(crank.z>0.){
    p.yz=turn*(p.yz-crank.xy)+crank.xy;
    n.yz=turn*n.yz;
  }else if(crank.z<0.) p.yz+=vec2(c,s)*.104;
  float zoom=width*(1.+p.z*slope);
  vec2 pixel=centre+forward*p.z+zoom*(side*p.x-vec2(0.,p.y*deck));
  float depth=dot(vec3(-sin(yaw),.31,cos(yaw)),p);
  gl_Position=vec4((pixel/viewport*2.-1.)*vec2(1.,-1.),-depth*.36,1.);
  N=vec3(n.x*cos(yaw)+n.z*sin(yaw),n.y,n.z*cos(yaw)-n.x*sin(yaw));
  albedo=paint;st=uv;local=pos;
}`;
const fs = `#version 300 es
precision highp float;
in vec3 N,albedo,local;
in vec2 st;
uniform vec3 enamel,trim;
uniform sampler2D wall,seal;
uniform float night,magic;
out vec4 pixel;
void main(){
 vec3 n=normalize(N);
 vec3 l=normalize(vec3(-.66,.75,.41));
 vec3 v=normalize(vec3(0.,.31,1.));
 float key=max(dot(l,n),0.);
 float rim=pow(1.-abs(dot(n,v)),3.);
 float shine=max(dot(n,normalize(l+v)),0.);
 float glint=pow(shine,32.)+.48*pow(max(dot(n,normalize(vec3(.42,.55,.74))),0.),45.);
 vec3 base=albedo;
 bool metal=base.r<0.;
 bool lamp=base.g<0.;
 if(metal)base=base.r< -1.5?trim:enamel;
 // Model-space grain stays with each wheel as it turns. A cool reflected sky
 // gives way to a narrow copper horizon and dark ballast under the boiler.
 vec3 p=local*vec3(86.,141.,72.);
 float grain=sin(p.x+2.*p.z)*sin(p.y-p.z)+.56*sin(dot(p,vec3(.8,1.2,1.)));
 float band=reflect(-v,n).y+.019*grain;
 float horizon=exp(-abs(band+.048)*13.);
 float upper=smoothstep(-.12,.54,band);
 float occlusion=.53+.47*smoothstep(.16,.87,local.y);
 vec3 ambient=mix(vec3(.40,.39,.45),vec3(.19,.28,.49),night);
 vec3 sun=mix(vec3(.74,.66,.53),vec3(.43,.57,.76),night);
 vec3 env=mix(vec3(.30,.36,.39),vec3(.18,.40,.75),night);
 vec3 color=base*(ambient+sun*key+.07*grain+.16*n.y)*occlusion;
 color+=mix(base,env,.45)*(.36*upper+.12*rim);
 vec3 spec=mix(vec3(1.,.84,.51),vec3(.63,.86,1.),night);
 color+=spec*(.92*glint+.33*horizon+.22*rim)*(metal?1.:.36);
 if(albedo.r< -1.5){
    float flash=pow(max(0.,sin(13.*local.z+4.*local.y-2.*local.x)),5.);
    color=color*(.65+.34*upper+.16*flash)+trim*(.24*flash+.16*rim);
 }
 if(st.x>=0.) {
   vec3 tex=st.x<1.5?texture(wall,st).rgb:texture(seal,st-vec2(2.,0.)).rgb;
   float emerald=smoothstep(.006,.07,tex.g-tex.r);
   tex=mix(tex,enamel*(.4+tex.g*2.),emerald);
   color=tex*(.78+.19*key+.09*n.z)+tex*tex.r*night*.43;
   if(magic>.5)color=mix(color,color.bgr,.69);
 }
 if(lamp)color=albedo.r>1.5?vec3(1.,.13,.04):mix(vec3(1.,.7,.32),vec3(1.,.96,.74),night);
 color+=vec3(.4,.81,1.)*magic*(.22+rim*.5);
 pixel=vec4(color,1.);
}`;
const TAU=2*Math.PI;
const body=[-1,0,0], gold=[-2,0,0], iron=[.13,.15,.19], coal=[.072,.08,.09],
      vermilion=[.82,.18,.1], brass=[.86,.49,.19], glow=[1,-1,0], red=[2,-1,0];
function mesh(engine){
  const data=[];
  let moving=[0,0,0];
  function vertex(p,n,m,uv=[-1,-1]){data.push(...p,...n,...m,...uv,...moving);}
  function quad(a,b,c,d,n,m,tex) {
    const p=[a,b,c,d];
    for(const i of [0,1,2,0,2,3])vertex(p[i],n,m,tex?.[i]);
  }
  const wallUV=[[0,1],[1,1],[1,0],[0,0]];
  function box(x,y,z,w,h,d,m,texture=false) {
    const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
    for(const sign of [-1,1]){
      const X=sign>0?b:a,Y=sign>0?e:c,Z=sign>0?g:f;
      quad([X,c,f],[X,c,g],[X,e,g],[X,e,f],[sign,0,0],m,texture?wallUV:null);
      quad([a,Y,f],[b,Y,f],[b,Y,g],[a,Y,g],[0,sign,0],m);
      quad([a,c,Z],[b,c,Z],[b,e,Z],[a,e,Z],[0,0,sign],m);
    }
  }
  // Surface of revolution around any of the three local axes.
  function lathe(axis,x,y,z,profile,m,steps=20,badge=false) {
    const permute=(u,v,t)=>axis===0?[t,u,v]:axis===1?[u,t,v]:[u,v,t];
    const point=(u,v,t)=>{const p=permute(u,v,t);return [x+p[0],y+p[1],z+p[2]];};
    for(let j=1;j<profile.length;j++){
      const [a,r]=profile[j-1],[b,s]=profile[j],norm=Math.hypot(b-a,r-s);
      if(!norm)continue;
      for(let i=0;i<steps;i++){
        const t=TAU*i/steps,k=TAU*(i+1)/steps;
        for(const [ang,dist,radius] of [[t,a,r],[k,a,r],[k,b,s],[t,a,r],[k,b,s],[t,b,s]]){
          const u=Math.cos(ang),v=Math.sin(ang);
          const tex=badge&&s===0?[2.5+.5*radius/r*u,.5-.5*radius/r*v]:undefined;
          vertex(point(u*radius,v*radius,dist),permute(u*(b-a)/norm,v*(b-a)/norm,(r-s)/norm),m,tex);
        }
      }
    }
  }
  function tube(axis,x,y,z,r,length,m,steps=16,badge=false){
    const l=length/2;
    lathe(axis,x,y,z,[[-l,0],[-l,r],[l,r],[l,0]],m,steps,badge);
  }
  function wheel(x,r,z,driver){
    const sign=Math.sign(x);
    moving=[r,z,.208/r];
    lathe(0,x,r,z,[[-.04,0],[-.04,r],[.04,r],[.04,0]],iron);
    tube(0,x+.045*sign,r,z,r*.87,.018,vermilion);
    tube(0,x+.06*sign,r,z,r*.68,.016,coal);
    for(let i=0;i<10;i++){
      const a=TAU*i/10;
      const edge=(b,k)=>[x+sign*.076,r+r*k*Math.cos(b),z+r*k*Math.sin(b)];
      quad(edge(a-.24,.21),edge(a+.24,.21),edge(a+.09,.81),edge(a-.09,.81),[sign,0,0],brass);
    }
    tube(0,x+.081*sign,r,z,r*.25,.031,gold);
    if(driver)tube(0,x+.093*sign,r+.104,z,.033,.04,gold);
    moving=[0,0,0];
  }
  function roof(start,end){
    for(let i=0;i<16;i++){
      const a=-.56+i*.07,b=a+.07;
      const arc=(x,z)=>[x,1.28-.44*x*x,z];
      quad(arc(a,start),arc(b,start),arc(b,end),arc(a,end),[.44*(a+b),1,0],iron);
      for(const z of [start,end]){
        quad([a,1.112,z],[b,1.112,z],arc(b,z),arc(a,z),[0,0,Math.sign(z)],body);
        const lip=x=>[x,1.26-.44*x*x,z+Math.sign(z)*.004];
        quad(lip(a),lip(b),arc(b,z),arc(a,z),[0,0,Math.sign(z)],gold);
      }
    }
    for(const x of [-.55,.55])tube(2,x,1.142,(start+end)/2,.026,end-start,gold,10);
    for(let i=-4;i<=4;i++){
      const x=i*.113;
      tube(2,x,1.28-.44*x*x,(start+end)/2,.009,end-start,i%4?coal:brass,8);
    }
    for(let z=start+.28;z<end-.1;z+=.62){
      box(0,1.297,z,.28,.041,.15,coal);
      box(0,1.317,z,.31,.012,.169,brass);
    }
  }
  box(0,.246,0,.84,.132,2.46,iron);
  box(0,.315,0,1,.045,2.5,gold);
  box(0,.18,0,.18,.08,2.79,coal);
  if(engine){
    box(0,.737,-.765,.96,.79,.94,body,true);
    roof(-1.3,-.23);
    for(const s of [-1,1]){
      box(s*.285,.888,-.278,.28,.35,.05,gold);
      box(s*.285,.888,-.248,.235,.305,.02,glow);
      box(s*.285,.888,-.232,.018,.305,.012,brass);
      box(s*.285,.961,-.232,.238,.016,.012,brass);
      tube(1,s*.441,.735,-.268,.027,.795,gold,12);
      box(s*.462,.62,-.77,.048,.035,1,gold);
      tube(2,s*.413,.552,.378,.026,1.47,gold);
      for(const z of [-.63,-.17,.29])wheel(s*.384,.208,z,true);
      for(const z of [.68,1.01])wheel(s*.36,.142,z,false);
      moving=[0,0,-1];
      box(s*.499,.208,-.17,.04,.049,1.015,gold);
      moving=[0,0,0];
      box(s*.42,.16,.74,.13,.131,.56,vermilion);
    }
    tube(2,0,.704,.35,.354,1.43,body,32);
    for(const z of [-.22,.03,.58,.92,1.03]){
      tube(2,0,.704,z,.368,.049,coal,32);
      tube(2,0,.704,z,.374,.021,gold,32);
    }
    tube(2,0,.704,1.086,.363,.082,gold,40);
    tube(2,0,.704,1.103,.335,.068,coal,40,true);
    for(let j=0;j<24;j++){
      const a=j*TAU/24;
      tube(2,.349*Math.cos(a),.704+.349*Math.sin(a),1.13,.009,.021,brass,6);
    }
    lathe(1,0,0,.77,[[.985,.162],[1.072,.14],[1.12,.1],[1.22,.1],[1.34,.169],[1.415,.164]],iron,28);
    for(const [y,r] of [[1.063,.153],[1.12,.117],[1.23,.116],[1.34,.177],[1.402,.187]])
      tube(1,0,y,.77,r,.023,gold,24);
    tube(1,0,1.418,.77,.145,.012,coal,24);
    lathe(1,0,1,.158,[[0,.17],[.12,.156],[.2,.1],[.229,0]],gold,24);
    tube(2,0,1.113,1.086,.116,.21,gold,20);
    tube(2,0,1.113,1.2,.09,.025,glow,20);
    box(0,.258,1.225,1.01,.098,.12,vermilion);
    box(0,.299,1.283,1.008,.014,.014,brass);
    box(0,.239,1.338,.19,.071,.132,iron);
    for(const x of [-.46,-.283,-.217,-.15,.15,.217,.283,.46])tube(2,x,.255,1.29,.012,.015,gold,8);
    for(const s of [-1,1]){
      tube(2,s*.375,.258,1.316,.075,.14,gold);
      tube(2,s*.375,.258,1.389,.058,.025,iron);
      tube(1,s*.401,.392,1.09,.049,.12,glow,10);
    }
    for(let j=-6;j<=6;j++){
      const x=j*.07;
      quad([x-.024,.245,1.24],[x+.024,.245,1.24],[x+.024,.05,1.396],[x-.024,.05,1.396],[0,.48,.8],vermilion);
    }
    box(0,.055,1.389,.958,.037,.05,gold);
  }else{
    box(0,.74,0,.98,.79,2.42,body,true);
    roof(-1.29,1.29);
    box(0,.378,0,1,.04,2.44,gold);
    for(const s of [-1,1]){
      for(const z of [-.982,-.67,.67,.982])wheel(s*.387,.144,z,false);
      for(const end of [-1,1]){
        tube(1,s*.475,.74,end*1.209,.026,.82,gold,10);
        box(s*.282,.825,end*1.22,.26,.445,.035,brass);
        box(s*.282,.825,end*1.24,.212,.401,.025,glow);
        tube(2,s*.382,.438,end*1.24,.051,.077,red,12);
      }
    }
  }
  return new Float32Array(data);
}

export function buildRenderer(canvas,images){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [source,type] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=Object.fromEntries(['centre','viewport','forward','side','width','angle','slope','yaw','deck','night','magic','enamel','trim','wall','seal'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const models=[true,false].map(engine=>{
    const array=gl.createVertexArray(),data=mesh(engine);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    let offset=0;
    for(const [name,len] of [['pos',3],['normal',3],['paint',3],['uv',2],['crank',3]]){
      const attr=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr,len,gl.FLOAT,false,56,offset);
      offset+=len*4;
    }
    return {array,count:data.length/14};
  });
  for(const [i,name] of ['wall','seal'].entries()){
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(loc[name],i);
  }
  gl.enable(gl.DEPTH_TEST);
  return function render(cars,variant,night,angle) {
    if(gl.isContextLost())return false;
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.viewport,canvas.width,canvas.height);
    gl.uniform3fv(loc.enamel,variant.body);
    gl.uniform3fv(loc.trim,variant.trim);
    gl.uniform1f(loc.angle,angle);
    gl.uniform1f(loc.night,+night);
    gl.uniform1f(loc.magic,+!!variant.sky);
    for(const car of cars){
      const model=models[car.engine?0:1];
      gl.bindVertexArray(model.array);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(loc.centre,car.x,car.y);
      gl.uniform2f(loc.forward,car.dx,car.dy);
      gl.uniform2f(loc.side,car.sx,car.sy);
      for(const key of ['width','slope','yaw','deck'])gl.uniform1f(loc[key],car[key]);
      gl.drawArrays(gl.TRIANGLES,0,model.count);
    }
    return true;
  };
}
