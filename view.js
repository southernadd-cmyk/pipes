const $=id=>document.getElementById(id)
const ctx=$('base').getContext('2d')
let renderer,scene,camera,flow,clock=0,frame,still=false
const graphics=NarbeGraphics.openGame('tideworks')
try{
 renderer=new THREE.WebGLRenderer(graphics.rendererOptions({canvas:$('water'),alpha:true,antialias:true}))
}catch(e){renderer=null}
// Tileable multi-scale height field. RG stores surface slopes, B stores depth.
function materialMaps(){
 let seed=83
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const size=256,N=size*size,height=new Float32Array(N)
 for(let cells=4;cells<=128;cells*=2){
  const grid=Float32Array.from({length:cells*cells},()=>rand()-.5)
  const at=(x,y)=>grid[(y%cells)*cells+x%cells]
  const smooth=x=>x*x*(3-2*x)
  for(let i=0;i<N;i++){
   const x=i%size*cells/size,y=(i>>8)*cells/size,u=x|0,v=y|0
   const a=smooth(x-u),b=smooth(y-v)
   height[i]+=((at(u,v)*(1-a)+at(u+1,v)*a)*(1-b)+(at(u,v+1)*(1-a)+at(u+1,v+1)*a)*b)*4/cells
  }
 }
 const sample=(x,y)=>height[(x&255)+256*(y&255)]
 const pixels=new Uint8Array(N*4)
 const plate=document.createElement('canvas')
 plate.width=plate.height=size
 const c=plate.getContext('2d'),img=c.createImageData(size,size)
 let grain
 for(let i=0;i<N;i++){
  const x=i%size,y=i>>8
  if(!x)grain=rand()*12
  const grey=105+grain+rand()*40+height[i]*60
  img.data.set([grey,grey,grey,255],i*4)
  const slope=(a,b)=>Math.max(0,Math.min(255,128+(a-b)*650))
  pixels.set([slope(sample(x-1,y),sample(x+1,y)),slope(sample(x,y-1),sample(x,y+1)),128+height[i]*100,255],4*i)
 }
 c.putImageData(img,0,0)
 for(let i=0;i<115;i++){
  c.fillStyle=rand()<.5?'#fff3':'#0004'
  c.fillRect(rand()*256,rand()*256,rand()*75,.75)
 }
 let normal
 if(renderer){
  normal=new THREE.DataTexture(pixels,size,size)
  normal.wrapS=normal.wrapT=THREE.RepeatWrapping
  normal.generateMipmaps=true
  normal.minFilter=THREE.LinearMipmapLinearFilter
  normal.magFilter=THREE.LinearFilter
  normal.needsUpdate=true
 }
 return {plate,normal}
}
const maps=materialMaps()
const liquidShader=`
 uniform float time,len;
 uniform sampler2D ripple;
 varying vec2 v;
 varying vec3 n;
 varying vec3 pos;
 float spot(vec3 r,vec3 sun,float power){
  return pow(max(dot(r,normalize(sun)),0.),power);
 }
 void main(){
  float x=v.x*len;
  
  float side=sin(v.y*6.283185);
  float t=time*.54;
  vec2 st=vec2(x,side*.23);
  vec3 a=texture2D(ripple,(st-vec2(t,.015*time))*vec2(.72,1.8)).rgb-.5;
  vec3 b=texture2D(ripple,(st.yx+vec2(.07,-t*.73))*vec2(3.3,1.85)+a.xy*.038).rgb-.5;
  vec3 c=texture2D(ripple,st*vec2(.41,1.1)+vec2(-t*.3,0.)).rgb-.5;
  vec2 slope=a.xy*.55+b.yx*.26+c.xy*.31;
  vec3 N=normalize(vec3(n.xy*.39+slope*1.38, max(.05,n.z)));
  vec3 r=reflect(vec3(0.,0.,-1.),N);
  float fresnel=.035+.965*pow(1.-N.z,3.);
  float caustic=pow(max(0.,1.-abs(a.z+b.z*.64+c.z*.55)*4.),5.);
  float depth=smoothstep(.06,.96,n.z+a.z*.4);
  vec3 body=mix(vec3(.05,.46,.43),vec3(.012,.145,.195),depth);
  body+=vec3(.10,.49,.51)*(.38+caustic*.44+c.z*1.1+a.z*.55);
  // Reflection of high windows, dark rafters and a warm side light.
  vec2 q=r.xy/max(.15,r.z)+pos.xy*.17;
  q+=c.xy*.92;float bars=smoothstep(.08,.14,abs(fract(q.x*1.9)-.5));
  float panel=(1.-smoothstep(.14,.21,abs(q.y-.43)))*bars;
  vec3 sky=mix(vec3(.02,.09,.14),vec3(.65,.89,1.),smoothstep(-.6,.9,r.y));
  vec3 color=mix(body,sky,fresnel);
  color+=vec3(.94,.98,1.)*(panel*.34+spot(r,vec3(-.4,.65,.85),68.)*1.6);
  color+=vec3(1.,.83,.52)*spot(r,vec3(.8,-.5,.6),90.);
  color+=vec3(.55,.93,1.)*smoothstep(.80,.99,abs(side))*.24;
  vec2 bubble=fract(vec2((x-t)*9.,side*3.)+a.xy*.17)-.5;
  float radius=length(bubble);
  color+=vec3(.8,.97,1.)*smoothstep(.14,.28,b.z)*(.9-smoothstep(.01,.05,abs(radius-.11)));
  gl_FragColor=vec4(color,1.);
 }`

function tube(paths,W,H,s){
 if(!renderer)return
 const T=THREE
 if(scene)scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 scene=new T.Scene()
 camera=new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,.1,100)
 camera.position.z=20
 const lamp=new T.DirectionalLight(0xfff5df,3)
 lamp.position.set(-3,6,5)
 scene.add(lamp,new T.HemisphereLight(0xcfffff,0x204577,1.7))
 flow={value:clock}
 for(const points of paths){
 const coords=points.map(([x,y])=>new T.Vector3(x,-y,0))
 const curve=new T.CurvePath()
 let prev=coords[0]
 for(let i=1;i<coords.length;i++){
  const a=coords[i],end=i===coords.length-1?a:a.clone().lerp(coords[i-1],.42)
  curve.add(new T.LineCurve3(prev,end))
  if(i<coords.length-1){
   prev=a.clone().lerp(coords[i+1],.42)
   curve.add(new T.QuadraticBezierCurve3(end,a,prev))
  }
 }
 // Compression fittings mark the joints between tiles.
 for(let i=1;i<coords.length-1;i++){
  const a=coords[i-1],b=coords[i]
  const band=new T.Mesh(new T.CylinderGeometry(.2805,.2805,.10,32),new T.MeshPhongMaterial({
   color:i===1?0xf8ad44:0xb09068,specular:0xffffff,shininess:22
  }))
  band.position.copy(a).lerp(b,.5);band.position.z=0
  if(a.x!==b.x)band.rotation.z=Math.PI/2
  scene.add(band)
 }
 const length=curve.getLength()
 function pipe(r,z,mat){
  const mesh=new T.Mesh(new T.TubeGeometry(curve,Math.ceil(length*20),r,24,false),mat)
  mesh.position.z=z
  scene.add(mesh)
 }
 pipe(.2625,0,new T.MeshPhongMaterial({color:0x8a6b45,specular:0xffe2ae,shininess:22,bumpMap:maps.normal,bumpScale:.009}))
 pipe(.1925,.10,new T.MeshPhongMaterial({color:0x16272d,specular:0xd2faff,shininess:45}))
 pipe(.135,.20,new T.ShaderMaterial({
  uniforms:{time:flow,len:{value:length},ripple:{value:maps.normal}},
  vertexShader:`varying vec2 v;varying vec3 n;varying vec3 pos;
   void main(){v=uv;n=normal;pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:liquidShader
 }))
 }
 renderer.setPixelRatio(graphics.pixelRatio(Math.min(2,devicePixelRatio),W*s,H*s))
 renderer.setSize(W*s,H*s,false)
 cancelAnimationFrame(frame)
 let last=-100
 function render(t){
  if(t-last<31){frame=requestAnimationFrame(render);return}
  last=t
  flow.value=clock=t*.001
  renderer.render(scene,camera)
  if(!effectiveStill())frame=requestAnimationFrame(render)
 }
 render(performance.now())
}
function gradient(c,coords,colors){
 const g=c.createLinearGradient(...coords)
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
 return g
}
const brass=['#3c2415','#a86d39','#ffe6a6','#c18b4b','#76401d','#eab872','#432810']
const chrome=['#0c171e','#72858d','#f2faff','#a4afb1','#364149','#869397','#121e24']
function grain(c,i,alpha){
 c.save();c.clip();c.globalCompositeOperation='overlay';c.globalAlpha=alpha
 c.drawImage(maps.plate,(i*47)%88,(i*31)%88,164,164,-.5,-.5,1,1);c.restore()
}
function disc(c,x,y,r,fill){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
}
function boardHighlight(){return ({yellow:'#ffff00',cyan:'#00ffff',white:'#ffffff',pink:'#ff80cf'})[document.documentElement.dataset.hubHighlight]||'#ffdd63'}
function tile(c,i,row,focus,leak){
 c.beginPath();c.roundRect(-.484,-.484,.968,.968,.065)
 c.fillStyle=gradient(c,[-.46,-.5,.43,.5],chrome);c.fill()
 c.strokeStyle=focus||row?boardHighlight():leak?'#ff734f':document.documentElement.dataset.hubContrast==='true'?'#fff':'#090e12'
 c.lineWidth=focus||row?.055:document.documentElement.dataset.hubContrast==='true'?.035:.014;c.stroke()
 c.beginPath();c.roundRect(-.453,-.453,.906,.906,.05)
 c.fillStyle=gradient(c,[-.32,-.5,.26,.52],focus?['#ffe58a','#edac37']:row?['#876125','#51330d']:['#40525a','#283b43','#14232a'])
 c.fill();grain(c,i,.82)
 c.strokeStyle='#0a141a';c.lineWidth=.016;c.stroke()
 for(const x of [-.386,.386])for(const y of [-.386,.386]){
  disc(c,x,y,.033,'#101718')
  disc(c,x,y,.024,gradient(c,[x,y-.025,x,y+.025],['#bcc8bf','#20282b']))
  c.fillStyle='#151e20';c.fillRect(x-.017,y-.005,.034,.009)
 }
}
function pipePath(c,p){
 for(const pair of p===6?['EW','NS']:[ports[p]]){
  const [a,z]=[...pair].map(k=>[[.5,0],[0,.5],[-.5,0],[0,-.5]][compass.indexOf(k)])
  c.beginPath();c.moveTo(...a);c.quadraticCurveTo(0,0,...z)
  for(const [width,col] of [[.561,'#060b0d'],[.525,'#79512b'],[.49,'#e1af72'],[.455,'#815128'],[.42,'#ffdc9b'],[.385,'#0c1316'],[.32,'#1d2b30'],[.27,'#080f13']]){
   c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
  for(const k of pair){
   c.save();c.rotate(compass.indexOf(k)*Math.PI/2)
   c.fillStyle=gradient(c,[0,-.305,0,.305],chrome);c.fillRect(.37,-.305,.125,.61)
   c.fillStyle=gradient(c,[0,-.28,0,.28],brass);c.fillRect(.4,-.28,.063,.56)
   c.restore()
  }
 }
}
function valvePort(c,d){
 c.save();c.rotate(d*Math.PI/2)
 c.fillStyle=gradient(c,[0,-.28,0,.28],brass);c.fillRect(.18,-.28,.32,.56)
 c.fillStyle='#101d23';c.fillRect(.18,-.1925,.32,.385)
 c.beginPath();c.roundRect(.20,-.295,.145,.59,.035)
 c.fillStyle=gradient(c,[0,-.295,0,.295],brass);c.fill()
 for(const y of [-.245,.245]){
  disc(c,.28,y,.026,'#101718')
  disc(c,.28,y,.017,gradient(c,[0,y-.017,0,y+.017],chrome))
 }
 c.restore()
}
// Temporary flow-front fitting: recessed into the next empty plate, never a placed pipe.
function flowSocket(c,d,failed){
 c.save();c.rotate(d*Math.PI/2)
 const shell=(x,y,w,h,r,fill)=>{
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
 }
 shell(-.5,-.27,.48,.54,.09,'#060d11')
 shell(-.49,-.25,.46,.50,.08,gradient(c,[0,-.25,0,.25],chrome))
 shell(-.46,-.195,.39,.39,.055,'#0a2027')
 shell(-.41,-.145,.31,.29,.045,gradient(c,[0,-.145,0,.145],['#123d46','#05161d','#16414a']))
 c.strokeStyle=failed?'#a75139':'#267f86';c.lineWidth=.012;c.stroke()
 // The collar straddles the board seam; the window stays beyond the water endpoint.
 shell(-.55,-.28,.13,.56,.025,'#0a1013')
 shell(-.535,-.267,.10,.534,.018,gradient(c,[0,-.267,0,.267],brass))
 for(const y of [-.215,.215]){
  disc(c,-.12,y,.023,'#071014')
  disc(c,-.12,y,.015,gradient(c,[0,y-.015,0,y+.015],chrome))
 }
 c.fillStyle=failed?'#ff785c':'#42fff3'
 c.fill(new Path2D('M-.37 -.045H-.27V-.095L-.15 0 -.27 .095V.045H-.37Z'))
 c.restore()
}
function inlet(c){
 valvePort(c,0)
 disc(c,0,0,.33,'#080f12')
 disc(c,0,0,.313,gradient(c,[-.28,-.28,.28,.28],brass))
 disc(c,0,0,.265,'#321e12')
 disc(c,0,0,.239,gradient(c,[0,-.32,0,.32],['#ffda7a','#ff9525','#ba4614']))
 grain(c,4,.6)
 c.fillStyle='#211506';c.fill(new Path2D('M-.15 -.055H0V-.145L.175 0 0 .145V.055H-.15Z'))
}
function preview(id,p){
 const c=$(id).getContext('2d')
 c.setTransform(112,0,0,112,64,64);c.clearRect(-1,-1,2,2);pipePath(c,p)
}
let previous=''
function draw(b,mode,selected,target=null,introduction=[]){
 // Attract screen shows a flowing example without changing the saved deal.
 if(mode==='title')b={w:5,h:4,start:5,wet:[6,11,12,7,2,3,8,13,18,19],dir:3,
  rocks:[0,15],tiles:{6:4,11:2,12:5,7:6,2:3,3:4,8:1,13:1,18:2,19:5,16:0,4:3}}
 const c=ctx,canvas=c.canvas,w=canvas.clientWidth,h=canvas.clientHeight
 const s=Math.min(w/(b.w+.12),h/(b.h+.12))
 if(!s)return
 const W=w/s,H=h/s,r=Math.min(2,devicePixelRatio)
 canvas.width=w*r;canvas.height=h*r
 c.translate(canvas.width/2,canvas.height/2);c.scale(s*r,s*r)
 const xy=i=>[i%b.w-(b.w-1)/2,Math.floor(i/b.w)-(b.h-1)/2]
 const yellow='#ffe379'
 const next=ahead(b),socket=next>=0&&next<b.w*b.h&&open(b,next)&&!(next in b.tiles)&&!(mode==='cell'&&selected===next)&&!b.delivered
 // Use spare vertical space for column numbers and recessed guide rails.
 if(H-b.h>.58&&mode!=='title'){
  for(const side of [-1,1]){
   c.save()
   c.translate(0,side*(b.h/2+.145))
   c.fillStyle=gradient(c,[0,-.13,0,.13],['#0b1418','#27383d','#0d171a'])
   c.fillRect(-b.w/2,-.13,b.w,.26)
   for(let x=0;x<b.w;x++){
    const lit=mode==='cell'&&selected%b.w===x
    const u=x-(b.w-1)/2
    c.fillStyle=lit?yellow:'#aec4c5'
    c.textAlign='center';c.textBaseline='middle';c.font='900 .19px monospace'
    c.fillText(x+1,u,0)
    for(const sign of [-1,1])c.fillRect(u+sign*.17,-.013,sign*.22,.026)
   }
   c.restore()
  }
 }
 for(let i=0;i<b.w*b.h;i++){
  c.save();c.translate(...xy(i))
  const row=mode==='row'&&Math.floor(i/b.w)===selected
  const focus=mode==='cell'&&i===selected
  tile(c,i,row,focus,i===b.leak)
  c.restore()
 }
 // Draw all machinery after the plates, so adjacent plates cannot cover a joint.
 for(let i=0;i<b.w*b.h;i++){
  c.save();c.translate(...xy(i))
  const row=mode==='row'&&Math.floor(i/b.w)===selected
  const focus=mode==='cell'&&i===selected
  c.textAlign='center';c.textBaseline='middle';c.font='900 .37px system-ui'
  if(b.rocks.includes(i)){
   c.fillStyle='#091622';c.fillRect(-.39,-.39,.78,.78);c.fillStyle='#a2b4bc';c.fillText('×',0,0)
  }else if(i===b.end){
   for(let d=0;d<4;d++)valvePort(c,d)
   disc(c,0,0,.33,'#acff83');disc(c,0,0,.27,'#0f2a1b')
   c.fillStyle='#beffa5';c.font='900 .21px system-ui';c.fillText('OUT',0,0)
  }else if(i===b.start){
   inlet(c)
  }else{
   if(i in b.tiles)pipePath(c,b.tiles[i])
   if(focus){
    c.globalAlpha=.84
    if(i in b.tiles){c.fillStyle=yellow;c.fillRect(-.45,-.45,.9,.9)}
    pipePath(c,b.deck[b.used])
   }else if(!(i in b.tiles)&&!(socket&&i===next)){
    c.fillStyle='#59798a';c.fillRect(-.03,-.03,.06,.06)
   }
   if(b.fixed?.includes(i)){
    // Once filled, keep the symbol in a corner clear of the flowing channel.
    c.save()
    if(b.wet.includes(i)){c.translate(.297,-.297);c.scale(.62,.62)}

    const color=i===b.tank?'#61eaff':i===b.gold?'#ffcf47':'#fff'
    if(!b.wet.includes(i)){c.strokeStyle=color;c.lineWidth=.038;c.strokeRect(-.442,-.442,.884,.884)}
    disc(c,0,0,.248,color);c.fillStyle='#071516'
    c.save()
    if(i===b.arrow){
     c.rotate(b.only*Math.PI/2)
     c.fill(new Path2D('M-.18 -.06H0V-.15L.19 0 0 .15V.06H-.18Z'))
    }else{
    if(i===b.gold){
     c.beginPath()
     for(let k=0;k<10;k++){
      const a=k*Math.PI/5,r=k%2?.082:.19
      c.lineTo(Math.sin(a)*r,-Math.cos(a)*r)
     }
     c.closePath();c.fill()
    }else{
     c.font='900 .26px system-ui';c.fillText('+2',0,0)
    }

    }
    c.restore()
    c.restore()
   }
   if(i===b.gate||i===b.gate+b.w*(b.h-1)){
    c.save();c.globalAlpha=1
    if(i!==b.gate)c.rotate(Math.PI)
    c.fillStyle='#cf91ff'
    c.fill(new Path2D('M-.34 -.48H.34L.23 -.31H-.23Z'))
    c.fillStyle='#190929';c.fillRect(-.18,-.43,.36,.06)
    c.restore()
   }
   if(socket&&i===next)flowSocket(c,b.dir,b.done)
  }
  if(introduction.includes(i)){
   // Stationary double outline keeps symbols and adjacent tiles visible.
   c.save()
   c.globalAlpha=1
   c.setLineDash([])
   c.strokeStyle='#061015';c.lineWidth=.115
   c.strokeRect(-.425,-.425,.85,.85)
   c.strokeStyle='#fff';c.lineWidth=.065
   c.strokeRect(-.425,-.425,.85,.85)
   c.strokeStyle='#ffe379';c.lineWidth=.025
   c.strokeRect(-.355,-.355,.71,.71)
   c.restore()
  }
  if(i===target){
   c.save()
   c.strokeStyle='#90ffde';c.lineWidth=.038;c.setLineDash([.085,.045])
   c.strokeRect(-.39,-.39,.78,.78)
   c.restore()
  }
  if(focus||row||i===target){
   // Two-tone corners stay visible against metal, gold and dark tiles.
   c.save()
   c.globalAlpha=1
   c.setLineDash([])
   for(let corner=0;corner<4;corner++){
    c.rotate(Math.PI/2)
    c.beginPath();c.moveTo(-.45,-.22);c.lineTo(-.45,-.45);c.lineTo(-.22,-.45)
    c.strokeStyle='#061015';c.lineWidth=.105;c.stroke()
    c.strokeStyle=focus||row?boardHighlight():'#fff';c.lineWidth=.052;c.stroke()
   }
   c.restore()
  }
  if(braking&&(row||focus)){
   c.setLineDash([.05,.045]);c.strokeStyle='#fff';c.lineWidth=.04
   c.strokeRect(-.42,-.42,.84,.84)
  }
  c.restore()
 }
 // Show the tile artwork separately from animated water. Never cover the board.
 const cell=mode==='cell'?selected:mode.startsWith('read')?target:null
 const lens=$('lens')
 lens.hidden=!Number.isInteger(cell)||cell<0||cell>=b.w*b.h
 $('position').textContent=''
 if(!lens.hidden){
  const [x,y]=xy(cell),size=s*r
  lens.getContext('2d').drawImage(canvas,canvas.width/2+(x-.5)*size,
   canvas.height/2+(y-.5)*size,size,size,0,0,lens.width,lens.height)
  $('position').textContent='Row '+(1+Math.floor(cell/b.w))+' · Col '+(1+cell%b.w)+(b.wet.includes(cell)?' · Wet':'')
 }
 const pts=[b.start,...b.wet].map(xy)
 pts[0][0]+=.33
 if(!b.wet.length)pts.push([pts[0][0]+(socket ? .19 : .17),pts[0][1]])
 else{
  const [x,y]=pts.at(-1)
  const reach=socket ? .52 : .49
  pts.push([x+[reach,0,-reach,0][b.dir],y+[0,reach,0,-reach][b.dir]])
 }
 // Split a wrap at the rim so the water never cuts across the board.
 const paths=[[pts[0]]]
 for(let i=1;i<pts.length;i++){
  const [x,y]=pts[i],[u,v]=pts[i-1]
  if(Math.abs(y-v)>1){
   const sign=Math.sign(v-y)
   paths.at(-1).push([u,v+sign*.5])
   paths.push([[x,y-sign*.5]])
  }
  paths.at(-1).push([x,y])
 }
 const key=JSON.stringify([paths,w,h,effectiveStill(),graphics.get().mode])
 if(!renderer){
  for(const pts of paths){
  c.setLineDash([]);c.beginPath();c.moveTo(...pts[0])
  for(let i=1;i<pts.length-1;i++){
   const [x,y]=pts[i],[u,v]=pts[i+1]
   c.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2)
  }
  c.lineTo(...pts.at(-1));c.lineJoin='round'
  for(const [width,col] of [[.385,'#10242a'],[.27,'#9affff'],[.24,'#1dbac0'],[.19,'#058593'],[.12,'#075363']]){
   c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
  c.setLineDash([.04,.09,.12,.24]);c.strokeStyle='#cbffff99';c.lineWidth=.025;c.stroke()
  }
 }else if(key!==previous){tube(paths,W,H,s);previous=key}
}
