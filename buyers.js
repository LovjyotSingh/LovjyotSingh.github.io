// Illustration of the Surge test population, not a replay of individual bookings.
(() => {
  const canvas = document.getElementById('crowd')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const toggle = document.getElementById('switch')
  const motion = document.getElementById('motion')
  const caption = document.getElementById('explanation')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const TAU = 2 * Math.PI, {sin,cos} = Math
  const count = 10000, seats = 500
  const positions = new Float32Array(count * 3)
  const layout = new Float32Array(seats * 2)
  // Parallel strands wrap around a trefoil. Each point is one simulated buyer.
  for (let i=0; i<count; i++) {
    const strand = i % 25
    const t = TAU * ((i-strand)/25 + strand/26) / 400
    const a = TAU * strand/25 + 4*t
    const radius = 58 + 8*sin(6*t)
    const ring = 152 + 62*cos(3*t) + radius*cos(a)
    positions[3*i] = ring*cos(2*t+.5)
    positions[3*i+1] = ring*sin(2*t+.5)
    positions[3*i+2] = 95*sin(3*t) + radius*sin(a)
  }
  for (let i=0; i<seats; i++) {
    const row = Math.floor(i/25), col = i%25
    const lateral = col-12
    layout[i*2] = lateral*(17+row*.19) + (col<8?-17:col>16?17:0)
    layout[i*2+1] = (row-9)*18 - lateral*lateral*.34 + (row>9?23:0)
  }
  let visible = false, playing = !reduced.matches, target = 0, mix = 0
  let angle = 0, tilt = -.34, drag = null, frame = 0, last = 0
  function schedule() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw)
  }
  const palette = ['#325fff66','#397dff88','#488dffaf','#51afffd9','#74caff','#ace7ff','#ebfbff']
  function draw(now) {
    frame = 0
    if (!visible || document.hidden) return
    if (playing && !drag && !target && mix===0 && now-last<30) return schedule()
    const dt = Math.min(50,now-last)
    last = now
    if (playing && !drag && !target) angle += dt*.000105
    mix = reduced.matches ? target : mix + Math.sign(target-mix)*Math.min(dt/1050, Math.abs(target-mix))
    const ease = mix*mix*(3-2*mix)
    const u = cos(angle), v = sin(angle), f = cos(tilt), g = sin(tilt)
    ctx.clearRect(0,0,680,565)
    ctx.globalCompositeOperation = 'lighter'
    if (mix<1) {
      ctx.globalAlpha = 1 - ease
      for (let i=0;i<count;i++) {
        const k=i*3, j=(i%seats)*2
        const x=positions[k], y=positions[k+1], z=positions[k+2]
        const h=y*f-z*g, depth=y*g+z*f
        const scale = .95 + depth*.00062
        const px=(x*u-h*v)*scale, py=(x*v+h*u)*scale
        const light = Math.max(0,Math.min(6,Math.floor((depth+183)/53)))
        const size = 1.15 + light*.26
        ctx.fillStyle = palette[light]
        ctx.fillRect(340+px+(layout[j]-px)*ease,280+py+(layout[j+1]-py)*ease,size,size)
      }
    }
    if (mix>0) {
      ctx.globalAlpha = ease
      ctx.fillStyle='#a5cfff'
      ctx.font='500 18px Geist, sans-serif'
      ctx.textAlign='center'
      ctx.fillText('Stage',340,69)
      ctx.fillRect(234,82,212,3)
      for(let i=0;i<seats;i++) {
        const x=340+layout[i*2], y=280+layout[i*2+1]
        ctx.fillStyle = i<100?'#afdeff':i<250?'#74b4ff':'#598bff'
        ctx.beginPath()
        ctx.roundRect(x-6,y-5,12,10,2)
        ctx.fill()
        ctx.fillRect(x-5,y+6,10,1)
      }
    }
    ctx.globalAlpha=1
    if (mix!==target || (playing && !target && !drag)) schedule()
  }
  function refresh() {
    toggle.setAttribute('aria-pressed',String(!!target))
    motion.disabled = !!target
    canvas.classList.toggle('seated',!!target)
    canvas.tabIndex = target ? -1 : 0
    canvas.setAttribute('aria-label',target ? 'Illustrative 500-seat venue' : '10,000 simulated buyers. Drag or use the arrow keys to rotate.')
    motion.setAttribute('aria-label',playing?'Pause animation':'Play animation')
    motion.querySelector('path').setAttribute('d',playing?'M9 6v12m6-12v12':'M8 5l10 7-10 7z')
    caption.textContent = target?'All 500 seats sold. Zero double bookings.':'Each dot represents one simulated buyer.'
    schedule()
  }
  toggle.addEventListener('click',()=>{target = 1-target;refresh()})
  motion.addEventListener('click',()=>{playing=!playing;refresh()})
  reduced.addEventListener('change',()=>{playing=!reduced.matches;refresh()})
  canvas.addEventListener('keydown', e => {
    if (target || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return
    e.preventDefault()
    if (e.key === 'ArrowLeft') angle -= .15
    if (e.key === 'ArrowRight') angle += .15
    if (e.key === 'ArrowUp') tilt -= .15
    if (e.key === 'ArrowDown') tilt += .15
    schedule()
  })
  canvas.addEventListener('pointerdown',e=>{
    if (target || !e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag = {x:e.clientX,y:e.clientY,angle,tilt}
  })
  canvas.addEventListener('pointermove',e=>{
    if (!drag || !e.isPrimary) return
    angle = drag.angle + (e.clientX-drag.x)*.009
    tilt = drag.tilt + (e.clientY-drag.y)*.009
    schedule()
  })
  canvas.addEventListener('lostpointercapture',()=>{drag=null;schedule()})
  new ResizeObserver(([entry])=>{
    const w=Math.min(1600,Math.max(680,entry.contentRect.width*devicePixelRatio))
    canvas.width=w
    canvas.height=w*565/680
    ctx.setTransform(w/680,0,0,w/680,0,0)
    schedule()
  }).observe(canvas)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(canvas)
  document.addEventListener('visibilitychange',schedule)
  document.querySelector('.controls').hidden=false
  refresh()
})()
