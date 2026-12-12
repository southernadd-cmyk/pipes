const $=id=>document.getElementById(id)
const ctx=$('base').getContext('2d')
let renderer,scene,camera,flow,clock=0,frame,still=false
try{
 renderer=new THREE.WebGLRenderer({canvas:$('water'),alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
}catch(e){renderer=null}
function tube(points,W,H,s){
 if(!renderer)return
 const T=THREE
 if(scene)scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 scene=new T.Scene()
 camera=new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,.1,100)
 camera.position.z=20
 const lamp=new T.DirectionalLight(0xfff5df,3)
 lamp.position.set(-3,6,5)
 scene.add(lamp,new T.HemisphereLight(0xcfffff,0x204577,1.7))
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
 for(let i=1;i<coords.length;i++){
  const a=coords[i-1],b=coords[i]
  const band=new T.Mesh(new T.CylinderGeometry(.254,.254,.095,32),new T.MeshPhongMaterial({
   color:i===1?0xf8ad44:0x95b6bd,specular:0xffffff,shininess:22
  }))
  band.position.copy(a).lerp(b,.5)
  if(a.x!==b.x)band.rotation.z=Math.PI/2
  scene.add(band)
 }
 const length=curve.getLength()
 function pipe(r,z,mat){
  const mesh=new T.Mesh(new T.TubeGeometry(curve,Math.ceil(length*20),r,24,false),mat)
  mesh.position.z=z
  scene.add(mesh)
 }
 pipe(.222,0,new T.MeshPhongMaterial({color:0x779dad,specular:0xffffff,shininess:18}))
 flow={value:clock}
 pipe(.157,.18,new T.ShaderMaterial({
  uniforms:{time:flow,len:{value:length}},
  vertexShader:`varying vec2 v;varying vec3 n;
  void main(){v=uv;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v; varying vec3 n;uniform float time,len;
  void main(){
   float x=v.x*len-time*.65,y=v.y*6.283;
   float wave=sin(13.*x+3.*sin(y*3.+x))+sin(25.*x-y*4.+sin(time*2.));
   float glint=pow(max(0.,dot(normalize(n+vec3(.12*wave,.07*wave,0.)),normalize(vec3(-.3,.5,1.)))),18.);
   vec3 c=mix(vec3(.01,.21,.49),vec3(.02,.93,.98),n.z*.85+wave*.12);
   c+=vec3(.65,.93,1.)*(glint*.8+smoothstep(1.76,2.,wave)*.55);
   gl_FragColor=vec4(c,1.);
  }`
 }))
 renderer.setSize(W*s,H*s,false)
 cancelAnimationFrame(frame)
 function render(t){
  flow.value=clock=t*.001
  renderer.render(scene,camera)
  if(!still)frame=requestAnimationFrame(render)
 }
 render(performance.now())
}
function pipePath(c,p){
 for(const pair of p===6?['EW','NS']:[ports[p]]){
  const [a,z]=[...pair].map(k=>[[.5,0],[0,.5],[-.5,0],[0,-.5]][compass.indexOf(k)])
  c.beginPath();c.moveTo(...a);c.quadraticCurveTo(0,0,...z)
  for(const [width,col] of [[.48,'#071421'],[.42,'#a7c2cf'],[.33,'#536e81'],[.23,'#172c3c']]){
   c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
 }
}
function preview(id,p){
 const c=$(id).getContext('2d')
 c.setTransform(112,0,0,112,64,64);c.clearRect(-1,-1,2,2);pipePath(c,p)
}
let previous=''
function draw(b,mode,selected){
 const c=ctx,canvas=c.canvas,w=canvas.clientWidth,h=canvas.clientHeight
 const s=Math.min(w/(b.w+.12),h/(b.h+.12))
 if(!s)return
 const W=w/s,H=h/s,r=Math.min(2,devicePixelRatio)
 canvas.width=w*r;canvas.height=h*r
 c.translate(canvas.width/2,canvas.height/2);c.scale(s*r,s*r)
 const xy=i=>[i%b.w-(b.w-1)/2,Math.floor(i/b.w)-(b.h-1)/2]
 const yellow='#ffe379'
 for(let i=0;i<b.w*b.h;i++){
  c.save();c.translate(...xy(i))
  const row=mode==='row'&&Math.floor(i/b.w)===selected
  const focus=mode==='cell'&&i===selected
  const g=c.createLinearGradient(0,-.5,0,.5)
  g.addColorStop(0,focus?'#ffe379':row?'#79632c':'#294c60')
  g.addColorStop(1,focus?'#cc9230':row?'#4b4024':'#112736')
  c.beginPath();c.roundRect(-.47,-.47,.94,.94,.09)
  c.fillStyle=g;c.fill();c.strokeStyle=row||focus?yellow:i===b.leak?'#ff825c':'#426377';c.lineWidth=.03;c.stroke()
  c.textAlign='center';c.textBaseline='middle';c.font='900 .37px system-ui'
  if(b.rocks.includes(i)){
   c.fillStyle='#091622';c.fillRect(-.39,-.39,.78,.78);c.fillStyle='#a2b4bc';c.fillText('×',0,0)
  }else if(i===b.start){
   c.fillStyle='#ff963e';c.beginPath();c.arc(0,0,.39,0,7);c.fill()
   c.fillStyle='#182939';c.fill(new Path2D('M-.24 -.08H0V-.22L.27 0 0 .22V.08H-.24Z'))
  }else{
   if(i in b.tiles)pipePath(c,b.tiles[i])
   if(focus){
    c.globalAlpha=.84
    if(i in b.tiles){c.fillStyle=yellow;c.fillRect(-.45,-.45,.9,.9)}
    pipePath(c,b.deck[b.used])
   }else if(!(i in b.tiles)){
    c.fillStyle='#59798a';c.fillRect(-.03,-.03,.06,.06)
   }
   if(i===ahead(b)){
    c.rotate(b.dir*Math.PI/2);c.fillStyle=b.done?'#ff785c':'#42fff3'
    c.fill(new Path2D('M-.48 -.15L-.28 0 -.48 .15Z'))
   }
  }
  c.restore()
 }
 const pts=[b.start,...b.wet].map(xy)
 pts[0][0]+=.34
 if(!b.wet.length)pts.push([pts[0][0]+.17,pts[0][1]])
 else{
  const [x,y]=pts.at(-1)
  pts.push([x+[.49,0,-.49,0][b.dir],y+[0,.49,0,-.49][b.dir]])
 }
 const key=JSON.stringify([pts,w,h,still])
 if(!renderer){
  c.beginPath();pts.forEach(p=>c.lineTo(...p));c.lineJoin='round';c.strokeStyle='#28f5ff';c.lineWidth=.22;c.stroke()
 }else if(key!==previous){tube(pts,W,H,s);previous=key}
}
