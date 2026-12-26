// Open the same example from a screenshot, its summary or a direct link.
const examples = [...document.querySelectorAll('.try')]
function syncDemo(panel) {
  panel.closest('article').querySelector('.screen').setAttribute('aria-expanded', panel.open)
  if (!panel.open) {
    panel.querySelector('video')?.pause()
    return
  }
  const frame = panel.querySelector('iframe[data-src]')
  if (!frame) return
  // Hooklens permits embedding only on the live portfolio origin.
  if (panel.id === 'hooklens-demo' && location.origin !== 'https://lovjyotsingh.github.io') {
    const link = document.createElement('a')
    link.textContent = 'Open the live Hooklens inspector in a new tab'
    link.href = frame.dataset.src
    link.target = '_blank'
    link.rel = 'noopener'
    link.className = 'ex-body text-link'
    frame.replaceWith(link)
  } else {
    frame.src = frame.dataset.src
    delete frame.dataset.src
  }
}
for (const panel of examples) {
  const article = panel.closest('article')
  panel.addEventListener('toggle', () => {
    syncDemo(panel)
    if (panel.open) {
      history.replaceState(null, '', '#' + panel.id)
    } else if (location.hash === '#' + panel.id) {
      history.replaceState(null, '', '#' + article.id)
    }
  })
  article.querySelector('.screen').addEventListener('click', () => {
    panel.open = true
    panel.querySelector('summary').focus({preventScroll:true})
    panel.scrollIntoView({block:'start'})
    panel.querySelector('video')?.play().catch(() => {})
  })
}
function deepLink() {
  const panel = examples.find(el => '#' + el.id === location.hash)
  if (panel) {
    panel.open = true
    panel.scrollIntoView({block:'start',behavior:'instant'})
  }
}
addEventListener('hashchange',deepLink)
deepLink()
