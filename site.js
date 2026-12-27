(() => {
  const $ = s => document.querySelector(s)
  const all = s => [...document.querySelectorAll(s)]
  const html = document.documentElement
  const theme = $('#theme')
  function updateTheme(dark) {
    html.dataset.theme = dark ? 'night' : 'day'
    theme.setAttribute('aria-pressed',String(dark))
    theme.title = dark ? 'Switch to light mode' : 'Switch to dark mode'
    $('meta[name=theme-color]').content = dark ? '#161615' : '#f7f6f1'
  }
  updateTheme(html.dataset.theme==='night')
  function changeTheme() {
    updateTheme(html.dataset.theme!=='night')
    try { localStorage.setItem('ls-theme',html.dataset.theme) } catch {}
  }
  theme.onclick = () => {
    if(!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return changeTheme()
    const box=theme.getBoundingClientRect()
    const x=box.left+box.width/2, y=box.top+box.height/2
    const transition=document.startViewTransition(changeTheme)
    transition.ready.then(()=>{
      const max=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))
      html.animate({clipPath:['circle(0 at '+x+'px '+y+'px)','circle('+max+'px at '+x+'px '+y+'px)']},
        {duration:550,easing:'cubic-bezier(.25,.75,.35,1)',pseudoElement:'::view-transition-new(root)'})
    }).catch(()=>{})
  }
  $('#mailKey').onclick = () => $('#copyMail').click()

  const projects = $('.projects')
  function layout(value) {
    projects.dataset.layout = value
    for (const button of all('[data-view]')) button.setAttribute('aria-pressed',String(button.dataset.view===value))
  }
  for (const button of all('[data-view]')) button.onclick = () => {
    layout(button.dataset.view)
    const url=new URL(location.href)
    if (button.dataset.view==='list') url.searchParams.set('view','list')
    else url.searchParams.delete('view')
    history.replaceState(history.state,'',url)
  }
  layout(new URLSearchParams(location.search).get('view')==='list'?'list':'gallery')

  for(const card of all('.art')) {
    card.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse')return
      const box=card.getBoundingClientRect()
      card.style.setProperty('--lean-x',((e.clientX-box.left)/box.width-.5)*8+'deg')
      card.style.setProperty('--lean-y',(.5-(e.clientY-box.top)/box.height)*7+'deg')
    })
  }

  function selectMode(button) {
    const dialog=button.closest('dialog')
    for(const option of dialog.querySelectorAll('.modes button')){
      option.setAttribute('aria-pressed',String(option===button))
      const panel=document.getElementById(option.getAttribute('aria-controls'))
      panel.hidden=option!==button
      if(panel.hidden) panel.querySelector('video')?.pause()
    }
    loadFrame(dialog)
  }
  for(const mode of all('.modes button')) mode.onclick=()=>selectMode(mode)

  function loadFrame(dialog) {
    const frame=dialog.querySelector('iframe[data-src]')
    if (frame && !frame.closest('[hidden]')) {
      if(dialog.id==='hooklens-demo' && location.origin!=='https://lovjyotsingh.github.io'){
        const a=document.createElement('a')
        a.href=frame.dataset.src
        a.className='text-link ex-body'
        a.textContent='Open Hooklens in a new tab'
        a.target='_blank'
        a.rel='noopener'
        frame.replaceWith(a)
      } else {
        frame.src=frame.dataset.src
        delete frame.dataset.src
      }
    }
  }
  function openPanel(dialog,autoplay) {
    if(dialog.open)return
    const firstMode=dialog.querySelector('.modes button')
    if(firstMode) selectMode(firstMode)
    else loadFrame(dialog)
    const video=dialog.querySelector('video')
    dialog.showModal()
    dialog.querySelector('.contents').scrollTop=0
    if(autoplay && video) video.play().catch(()=>{})
  }
  window.showProject=id=>{
    const dialog=document.getElementById(id+'-demo')
    if(!dialog || dialog.open)return
    history.pushState({fromPortfolio:true},'', '#'+dialog.id)
    openPanel(dialog,true)
  }
  for(const open of all('[data-show]')) open.onclick=()=>window.showProject(open.dataset.show)
  for(const dialog of all('.demo')) {
    dialog.querySelector('.exit').onclick=()=>dialog.close()
    dialog.addEventListener('click',e=>{
      if(e.target===dialog){
        const r=dialog.getBoundingClientRect()
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
      }
    })
    dialog.addEventListener('close',()=>{
      dialog.querySelector('video')?.pause()
      if(location.hash!=='#'+dialog.id)return
      if(history.state?.fromPortfolio)history.back()
      else{
        const id=dialog.id.slice(0,-5)
        history.replaceState(null,'','#'+id)
        document.getElementById(id).scrollIntoView({block:'center',behavior:'instant'})
      }
    })
  }
  function fromHash() {
    for(const dialog of all('.demo')){
      if('#'+dialog.id===location.hash)openPanel(dialog,false)
      else if(dialog.open)dialog.close()
    }
  }
  addEventListener('hashchange',fromHash)
  fromHash()
})()
