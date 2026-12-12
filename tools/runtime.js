// Local-only demo. Never packaged under miniprogram/ or cloudfunctions/.
function loadModule(source) {
  const m = { exports: {} }
  source(m, () => ({ env: 'preview' }))
  return m.exports
}
function esc(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
const el = id => document.getElementById(id)
const host = el('container')
const root = host.attachShadow({ mode: 'open' })
root.innerHTML = '<style></style><div class="viewport"></div>'
const area = root.querySelector('.viewport')
const role = el('role')
const modal = el('modal')
const docs = new Map()
const cache = new Map()
let route, page, user = 'host', sampleId, toastTimer, serial=0
const randomInt = max => {
  const buf = new Uint32Array(1)
  const ceiling = 2 ** 32 - 2 ** 32 % max
  do { crypto.getRandomValues(buf) } while (buf[0] >= ceiling)
  return buf[0] % max
}
function simulate(data, openid) {
  const id = data.action === 'create' ? (++serial).toString(16).padStart(32, '0') : data.id
  const result = core.execute(docs.get(id), data, { id, openid, randomInt, now: Date.now() })
  docs.set(id,result.doc)
  return result.data
}
function example() {
  if (sampleId) {
    docs.delete(sampleId)
    for (const [key, rows] of cache) cache.set(key, rows.filter(r => r.id !== sampleId))
  }
  user = 'host'
  sampleId = simulate({action:'create',title:'周五下午茶',prizes:[
    { name:'咖啡兑换券', type:'random', count:2 },
    { name:'草莓小蛋糕', type:'gift', count:1 }
  ]}, user).id
  const names = ['阿橘', '小满', '熊仔', '豆豆', '团子', '米粒']
  names.forEach((nickname, i) => simulate({action:'join',id:sampleId,nickname},'demo'+i))
  navigate('/pages/event/index?id='+sampleId)
}
function showRoleOptions() {
  const doc = docs.get(route.id)
  const next = new Map()
  const owner = doc ? doc.owner : 'host'
  next.set(owner, '发起人')
  if (doc) {
    let guest = 1
    while (doc.members.some(m=>m.identity === 'guest'+guest) || owner === 'guest'+guest) guest++
    if (doc.status === 'open') next.set('guest'+guest,'群友 · 未报名')
    else next.set('visitor','群友 · 访客')
    doc.members.forEach(m => { if (m.identity !== owner) next.set(m.identity,'群友 · '+m.nickname) })
  }
  if (!next.has(user)) next.set(user,'群友 · 访客')
  role.replaceChildren(...Array.from(next, ([id,text])=>new Option(text, id, false, id===user)))
  role.disabled = !doc
}
const style = `
.viewport {height:100%;position:absolute;inset:0;overflow:auto;scrollbar-width:none;overscroll-behavior:contain}
.viewport:has(.sheet){overflow:hidden}
view,scroll-view {display:block}
scroll-view{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
button{cursor:pointer}
button:disabled{cursor:default}
button[loading]::before{content:"";width:14px;height:14px;border:2px solid #fff9;border-top-color:#fff;border-radius:50%;margin-right:8px;animation:spin .8s infinite linear}
@keyframes spin{to{transform:rotate(360deg)}}
input{font:inherit;outline:0}
input::placeholder{color:#a38d80}
`
function size(){
  host.style.setProperty('--unit', host.clientWidth/750+'px')
  host.style.setProperty('--vh', host.clientHeight/100+'px')
}
new ResizeObserver(size).observe(host)
function sync(actual, next) {
  // Preserve active inputs, CJK composition and scroll position while patching lists.
  for (let i=0; i<next.childNodes.length; i++) {
    const a = actual.childNodes[i]
    const b = next.childNodes[i]
    if (!a) { actual.appendChild(b.cloneNode(true)); continue }
    if (a.nodeName !== b.nodeName) { a.replaceWith(b.cloneNode(true)); continue }
    if (a.nodeType === 3) {
      if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue
      continue
    }
    for (const attr of Array.from(a.attributes)) {
      if (!b.hasAttribute(attr.name)) a.removeAttribute(attr.name)
    }
    for (const attr of b.attributes) {
      if (a.getAttribute(attr.name) !== attr.value) a.setAttribute(attr.name,attr.value)
    }
    if (a.nodeName === 'INPUT' && a.value !== b.value) a.value = b.value
    sync(a,b)
  }
  while (actual.childNodes.length > next.childNodes.length) actual.lastChild.remove()
}
function render() {
  const fragment = document.createElement('template')
  fragment.innerHTML = pages[route.name].render(page.data)
  for (const image of fragment.content.querySelectorAll('img')) image.setAttribute('src',assets[image.dataset.asset])
  sync(area,fragment.content)
}
function navigate(url) {
  if (page && page.onUnload) page.onUnload()
  clearTimeout(toastTimer)
  el('toast').textContent = ''
  const [path, query] = url.split('?')
  route = { name:path.split('/')[2], id:new URLSearchParams(query).get('id') }
  const def = pages[route.name]
  el('navTitle').textContent = def.title
  el('back').hidden = route.name === 'home'
  root.querySelector('style').textContent = def.style + style
  area.replaceChildren()
  def.init(definition => { page = definition }, () => api)
  page.setData = function(values, done) {
    if (this !== page) return
    for (const [field,value] of Object.entries(values)) {
      const keys = field.split(/[.\[\]]+/).filter(Boolean)
      let cur = page.data
      for (const part of keys.slice(0,-1)) cur = cur[part]
      cur[keys.at(-1)] = value
    }
    render()
    done?.()
  }
  page.onLoad?.({ id:route.id })
  showRoleOptions()
  render()
  area.scrollTop = 0
  page.onShow?.()
}
function asGuest() {
  const guest = Array.from(role.options).find(o => o.value.startsWith('guest') || o.value === 'visitor')
  if (!guest) return
  user = guest.value
  navigate('/pages/event/index?id='+route.id)
}
const wx = {
  cloud: { async callFunction({data}) {
    const current = user
    if (data.action !== 'get') await new Promise(resolve=>setTimeout(resolve,160))
    try {
      const payload = simulate(data, current)
      showRoleOptions()
      return { result:{ ok:true, data:payload } }
    } catch(error) { return { result:{ ok:false, error:error.message } } }
  } },
  getStorageSync: key=>cache.get(user+':'+key),
  setStorageSync: (key,value)=>cache.set(user+':'+key,value),
  showToast({ title, duration }) {
    clearTimeout(toastTimer)
    el('toast').textContent = title
    toastTimer = setTimeout(()=>{ el('toast').textContent='' },duration)
  },
  showModal({ title, content, confirmText, cancelText, success }) {
    modal.querySelector('h3').textContent = title
    modal.querySelector('p').textContent = content
    el('yes').textContent = confirmText
    el('no').textContent = cancelText
    el('yes').onclick = () => {modal.close();success({confirm:true})}
    el('no').onclick = () => {modal.close();success({confirm:false})}
    modal.showModal()
  },
  navigateTo:({url})=>navigate(url),
  redirectTo:({url})=>navigate(url),
  reLaunch:({url})=>navigate(url),
  pageScrollTo({selector, scrollTop, offsetTop=0}) {
    const y = selector ? (root.querySelector(selector)?.offsetTop || area.scrollHeight)+offsetTop : scrollTop
    area.scrollTo({top:y,behavior:'smooth'})
  }
}
for (const [type, binding] of Object.entries({click:'tap', input:'input',focusin:'focus',focusout:'blur',keydown:'confirm'})) {
  area.addEventListener(type, event=>{
    if (type === 'keydown' && (event.key !== 'Enter' || event.isComposing)) return
    if (type === 'click' && event.target.closest('[open-type=share]')) {
      const card = page.onShareAppMessage()
      wx.showModal({title:'预览分享卡片',content:card.title+'。本地演示不会发送到微信，可切换身份模拟群友打开卡片。',confirmText:'切换群友',cancelText:'关闭',success:res=>{if(res.confirm)asGuest()}})
      return
    }
    const item = event.target.closest('[bind'+binding+']')
    if (!item || item.disabled) return
    const fn = page[item.getAttribute('bind'+binding)]
    if (fn) fn.call(page,{currentTarget:item,detail:{value:item.value}})
  })
}
role.onchange = () => {
  if (page.data.busy) {role.value=user;return}
  user = role.value
  navigate('/pages/event/index?id='+route.id)
}
el('back').onclick = () => navigate('/pages/home/index')
el('new').onclick = () => { user='host';navigate('/pages/create/index') }
el('sample').onclick = example
size()
example()
