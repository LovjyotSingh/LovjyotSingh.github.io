// The casing is rendered offline. Pair each frame with the projected corners
// of the glass so the live display follows the hardware at every angle.
(() => {
  const $ = s => document.querySelector(s)
  const pc = $('.computer'), model = $('#model'), crt = $('.crt')
  const ctx = $('#display').getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const items = [...document.querySelectorAll('.project')].map(item => ({
    name: item.querySelector('h3').textContent,
    image: item.querySelector('img'),
    id: item.id
  }))
  let project = -1, angle = 15, goal = 15, views, queued = 0, drag = null, swiped = false
  const sources = new Map([[15, model]])
  const src = i => 'assets/studio/' + i + '.webp'
  const coords = fetch('assets/studio/projection.json').then(r=>r.json()).then(table=>{views=table;animate()}).catch(()=>{})

  function display(i) {
    const [a,b,c] = views[i]
    const scale = (b[0]-a[0])/345.69, slope=(b[1]-a[1])/345.69
    crt.style.left = a[0]/10 + '%'
    crt.style.top = a[1]/9 + '%'
    crt.style.transform = 'matrix(' + [scale,slope,0,(c[1]-a[1])/239.65,0,0] + ')'
    model.src = src(i)
    angle = i
  }
  const pending = new Set()
  async function prepare(i) {
    if (i < 0 || i > 30 || sources.has(i) || pending.has(i)) return
    pending.add(i)
    const img = new Image()
    img.src = src(i)
    try {
      await Promise.all([img.decode(),coords])
      sources.set(i,img)
      animate()
    } catch { /* The original center view remains usable offline. */ }
    finally {pending.delete(i)}
  }
  function step() {
    queued = 0
    if (!views || angle===goal) return
    const dir = Math.sign(goal-angle)
    for (let i=1;i<=4;i++) prepare(angle+dir*i)
    const next = angle + dir
    if (!sources.has(next)) return
    display(next)
    if (angle!==goal) animate()
  }
  function animate() {
    if (!queued && angle!==goal) queued=requestAnimationFrame(step)
  }
  function turn(to) {
    goal = Math.min(30, Math.max(0,Math.round(to)))
    animate()
  }

  // Draw the greeting on a low-resolution pixel grid. No font download needed.
  const glyphs = {
    H:['10001','10001','10001','11111','10001','10001','10001'],
    e:['00000','00000','01110','10001','11111','10000','01111'],
    l:['110','010','010','010','010','010','011'],
    o:['00000','00000','01110','10001','10001','10001','01110'],
    ',':['00','00','00','00','00','01','01','10'],
    ' ':['00'],w:['00000','00000','10001','10001','10101','10101','01010'],
    r:['00000','00000','1011','1100','1000','1000','1000'],
    d:['00001','00001','01111','10001','10001','10001','01111'],
    '!':['1','1','1','1','1','0','1']
  }
  function block(x,y,w,h,color) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function words(label,y) {
    const letters=[...label].map(k=>glyphs[k])
    let x=(120-letters.reduce((n,g)=>n+g[0].length+1,0)+1)/2
    for(const letter of letters) {
      letter.forEach((row,j)=>[...row].forEach((bit,i)=>{
        if (bit==='1') block(x+i,y+j,1,1,'#fff4d6')
      }))
      x+=letter[0].length+1
    }
  }
  function greeting(dx=0,dy=0,blink=false) {
    ctx.save()
    ctx.scale(4,4)
    block(0,0,120,81,'#151714')
    const orange='#ff7335', shadow='#dd4916', ink='#251913'
    // Pixel terminal companion, aerial, raised hand, reflection and feet.
    const body=[
      '    111111111111    ',
      '  1111111111111111  ',
      ' 111111111111111111 ',
      ' 111111111111111111 ',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      ' 111111111111111111 ',
      '  1111111111111111  ',
      '   22222222222222   '
    ]
    const dot=(x,y,w,h,color=orange)=>block(40+x*2,21+y*2,w*2,h*2,color)
    dot(9,-3,2,3);dot(8,-5,4,3)
    dot(-2,7,2,4); dot(-3,9,1,3)
    dot(20,6,3,2);dot(22,3,2,4);dot(21,3,1,2);dot(23,2,1,2)
    dot(3,13,4,2);dot(13,13,4,2)
    body.forEach((row,j)=>[...row].forEach((c,i)=>{
      if(c!==' ')dot(i,j,1,1,c==='2'?shadow:orange)
    }))
    dot(4,1,6,1,'#ffb878')
    for(const x of [5,12]) {
      dot(x+dx,blink?6:4+dy,2,blink?1:3,ink)
    }
    dot(7,8,1,1,ink);dot(12,8,1,1,ink);dot(8,9,4,1,ink)
    for (const [x,y,k] of [[23,27,3],[89,43,2],[77,12,2],[32,48,1]]) {
      block(x-k,y,2*k+1,1,'#ffc27c');block(x,y-k,1,k*2+1,'#ffc27c')
    }
    words('Hello, world!',60)
    ctx.restore()
  }
  function showWork(item) {
    block(0,0,480,324,'#141614')
    if(item.image.naturalWidth) {
      const ratio = 384/item.image.naturalWidth
      ctx.save()
      ctx.beginPath();ctx.roundRect(48,18,384,213,10);ctx.clip()
      ctx.drawImage(item.image,48,18,384,item.image.naturalHeight*ratio)
      ctx.restore()
    } else {
      item.image.loading='eager'
      item.image.addEventListener('load',()=>{if(items[project]===item)showWork(item)},{once:true})
    }
    ctx.fillStyle='#fff3da'
    ctx.font='bold 44px Geist, sans-serif'
    ctx.textAlign='center'
    ctx.fillText(item.name,240,292)
  }
  function choose(i) {
    project=i
    const entry=items[i]
    $('.console').hidden=!entry
    $('.scribble').toggleAttribute('hidden',!!entry)
    const label=entry?'Open '+entry.name+' demo':'Start the project computer'
    pc.setAttribute('aria-label',label)
    if(entry)pc.setAttribute('aria-haspopup','dialog')
    else pc.removeAttribute('aria-haspopup')
    $('#live').textContent=entry?entry.name+', project '+(i+1)+' of '+items.length:'Hello, world!'
    if(entry) {
      $('#launch').firstChild.nodeValue=entry.name+' '
      showWork(entry)
    } else greeting()
    if (!reduced.matches && crt.animate) crt.animate([{opacity:.1,filter:'brightness(4)'},{opacity:1,filter:'brightness(1)'}],{duration:320})
  }
  const advance = dir => choose((project<0 ? (dir===1?0:items.length-1) : project+dir+items.length)%items.length)
  function open() {
    if (project<0) choose(0)
    else window.showProject(items[project].id)
  }
  function reset() {
    choose(-1)
    pc.focus({preventScroll:true})
    turn(15)
  }
  $('#reset').addEventListener('click',reset)
  $('#prev').addEventListener('click',()=>advance(-1))
  $('#next').addEventListener('click',()=>advance(1))
  $('#launch').addEventListener('click',open)
  $('.studio').addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      if(e.shiftKey) turn(angle + (e.key==='ArrowRight'?4:-4))
      else advance(e.key==='ArrowRight'?1:-1)
    }
    if(e.key==='Escape') reset()
  })
  pc.addEventListener('click',e=>{
    if (!swiped || e.detail===0) open()
    swiped=false
  })
  pc.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return
    swiped=false
    pc.setPointerCapture(e.pointerId)
    drag={x:e.clientX,angle}
  })
  pc.addEventListener('pointermove',e=>{
    if(!e.isPrimary) return
    const rect=pc.getBoundingClientRect()
    const u=(e.clientX-rect.left)/rect.width-.5
    if (drag) {
      const x=e.clientX-drag.x
      if (Math.abs(x)>6) swiped=true
      if (swiped) turn(drag.angle-x/rect.width*50)
    } else if(e.pointerType==='mouse' && !reduced.matches) turn(15-u*16)
    if(project===-1 && !reduced.matches) greeting(Math.round(u*2),Math.round((e.clientY-rect.top)/rect.height*1.7-.75))
  })
  pc.addEventListener('lostpointercapture',()=>{drag=null})
  pc.addEventListener('pointercancel',()=>{ drag=null; swiped=false })
  pc.addEventListener('pointerleave',e=>{
    if (!drag && e.pointerType==='mouse' && !reduced.matches)turn(15)
    if(project===-1)greeting()
  })
  greeting()
  if (!reduced.matches) {
    for(const delay of [1300,3650]) {
      setTimeout(()=>{if (project===-1) greeting(0,0,true)},delay)
      setTimeout(()=>{if (project===-1) greeting()},delay+145)
    }
  }
})()
