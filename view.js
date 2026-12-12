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
  const a=coords[i],end=i===coords.length-1?a:a.clone().lerp(coords[i-1],.32)
  curve.add(new T.LineCurve3(prev,end))
  if(i<coords.length-1){
   prev=a.clone().lerp(coords[i+1],.32)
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
function draw(b,path,target){
 const {w,h,start,goal,rocks,stars}=b,c=ctx,canvas=c.canvas
 const width=canvas.clientWidth,height=canvas.clientHeight,s=Math.min(width/(w+.12),height/(h+.12))
 if(!s)return
 const W=width/s,H=height/s,dpr=Math.min(devicePixelRatio,2)
 canvas.width=width*dpr;canvas.height=height*dpr
 c.translate(canvas.width/2,canvas.height/2);c.scale(s*dpr,s*dpr)
 const xy=i=>[i%w-(w-1)/2,Math.floor(i/w)-(h-1)/2]
 function box(r,fill,line){
  c.beginPath();c.roundRect(-r,-r,2*r,2*r,.09);c.fillStyle=fill;c.fill()
  if(line){c.strokeStyle=line;c.lineWidth=.032;c.stroke()}
 }
 function label(t,y,size,col){
  c.fillStyle=col;c.font='900 '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(t,0,y)
 }
 function disc(r,col){
  c.beginPath();c.arc(0,0,r,0,7);c.fillStyle=col;c.fill()
 }
 for(let i=0;i<w*h;i++){
  c.save();c.translate(...xy(i))
  const active=i===target,head=i===path.at(-1),end=i===goal,ring=stars.includes(i)
  const g=c.createLinearGradient(0,-.5,0,.5)
  g.addColorStop(0,active?'#705d28':head?'#126260':'#254858')
  g.addColorStop(1,active?'#43361c':'#102936')
  box(.47,g,active?'#ffe37b':end?'#a6f976':head?'#59ede5':'#416574')
  if(rocks.includes(i)){
   box(.405,'#0a1722','#607682')
   label('×',-.02,.62,'#9bb1bb')
  }else if(end||i===start||ring){
   const color=end?'#b2ff84':ring?'#ffba51':'#59ede5'
   disc(.33,color);disc(.26,'#0a2331')
   label(end?'OUT':ring?(path.includes(i)?'✓':'RING'):'IN',-.36,.155,color)
  }else disc(.032,'#638493')
  if(active){
   const [x,y]=xy(path.at(-1)),[X,Y]=xy(i)
   c.rotate(Math.atan2(Y-y,X-x))
   c.fillStyle='#ffe37b';c.fill(new Path2D('M-.19 -.06H0V-.18L.23 0 0 .18V.06H-.19Z'))
  }
  c.restore()
 }
 const pts=path.map(xy)
 pts.unshift([pts[0][0]-.43,pts[0][1]])
 if(path.at(-1)===goal)pts.push([pts.at(-1)[0]+.43,pts.at(-1)[1]])
 c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y));c.lineJoin='round'
 if(!renderer)for(const [r,col] of [[.45,'#020d18'],[.4,'#92b6c2'],[.29,'#17ddf3']]){
  c.lineWidth=r;c.strokeStyle=col;c.stroke()
 }
 tube(pts,W,H,s)
}
