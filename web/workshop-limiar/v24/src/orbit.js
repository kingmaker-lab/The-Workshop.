function particles(w,h,light){
  const cx=w*.758,cy=h*.416,radius=h*.248
  const inclination=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),.124)
  const plane=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-.245).multiply(inclination)
  const p=new Vector3()
  let seed=78239
  const rand=()=> (seed=seed*16807%2147483647)/2147483647,tau=2*Math.PI
  const dust=Array.from({length:light?290:620},()=>{
    const r=1.11+rand()**1.5*2.95
    return {r,offset:(rand()+rand()+rand()-1.5)*.065,theta:rand()*tau,
      speed:(.23+rand()*.08)/r**1.5,alpha:rand()*.73+.17,size:rand()**3*1.5+.45}
  })
  const stars=Array.from({length:light?100:220},()=>({x:rand()*w,y:rand()*h*.83,z:rand(),phase:rand()*tau}))
  return function draw(ctx,t,dx,dy){
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#b2e1ff'
    for(const {x,y,z,phase} of stars){
      const sx=x+dx*z*16,sy=y+dy*z*12
      if((sx-cx)**2+(sy-cy)**2<radius**2)continue
      ctx.globalAlpha=z*(.47+Math.sin(phase+t*1.22)*.32)
      ctx.fillRect(sx,sy,.42+z*1.03,.42+z*1.03)
    }
    ctx.fillStyle='#e2faff'
    for(const {r,theta,speed,alpha,size,offset} of dust){
      const a=theta+t*speed
      p.set(Math.cos(a)*r,Math.sin(a)*r,offset).applyQuaternion(plane)
      const x=p.x+dx*.028*p.z,y=p.y+dy*.028*p.z
      if(p.z<0&&x*x+y*y<1.02)continue
      ctx.globalAlpha=alpha*Math.min(1,(4.1-r)*.56)
      ctx.fillRect(cx+x*radius,cy+y*radius,size,size*.84)
    }
    ctx.globalAlpha=1
  }
}
function scene(){
  const hero=$('.hero'),viewer=$('#viewer'),pref=matchMedia('(prefers-reduced-motion:reduce)')
  const light=navigator.hardwareConcurrency<=2||navigator.deviceMemory<=4
  const buttons=all('.motion')
  let paused=pref.matches||load('motion')==='off',visible=true,last=0,t=0,id=0,frame=null,x=0,y=0,dx=0,dy=0
  function resize(){
    const el=(viewer.open?viewer:hero).querySelector('canvas')
    const ctx=el.getContext('2d'),w=el.clientWidth,h=el.clientHeight
    if(!ctx||!w||!h)return
    const scale=Math.min(devicePixelRatio||1,(light?1370:2140)/w)
    el.width=Math.round(w*scale);el.height=Math.round(h*scale)
    ctx.setTransform(scale,0,0,scale,0,0)
    const draw=particles(w,h,light)
    frame=()=>draw(ctx,t,x,y)
    frame()
  }
  function run(now){
    if(!frame||paused||document.hidden||(!visible&&!viewer.open))return
    id=requestAnimationFrame(run)
    if(now-last<(light?62:33))return
    t+=Math.min(now-last,100)/1000;last=now;x+=(dx-x)*.09;y+=(dy-y)*.09
    frame()
  }
  function sync(){
    cancelAnimationFrame(id)
    for(const b of buttons){
      b.classList.toggle('paused',paused)
      b.title=paused?'Animar cena':'Pausar animação';b.setAttribute('aria-label',b.title)
    }
    if(!paused)run(performance.now())
  }
  for(const b of buttons)b.onclick=()=>{paused=!paused;save('motion',paused?'off':'on');sync()}
  pref.addEventListener('change',e=>{paused=e.matches||load('motion')==='off';sync()})
  for(const el of [hero,viewer]){
    el.onpointermove=e=>{
      if(paused||e.pointerType==='touch')return
      const bounds=el.getBoundingClientRect()
      dx=(e.clientX-bounds.left)/bounds.width*2-1;dy=(e.clientY-bounds.top)/bounds.height*2-1
    }
    el.onpointerleave=()=>{dx=dy=0}
  }
  $('#expand').onclick=()=>{viewer.showModal();resize();sync()}
  $('#exit').onclick=()=>viewer.close()
  viewer.onclose=()=>{resize();sync()}
  document.addEventListener('visibilitychange',sync)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(hero)
  const observer=new ResizeObserver(resize)
  all('.field').forEach(node=>observer.observe(node))
  resize();sync();$('.hero .tools').hidden=false
}
scene()
