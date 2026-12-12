// Compile the project's WXML subset to escaped HTML. The offline preview ships
// with the same Page handlers and draw logic, without runtime downloads.
const fs = require('node:fs')
const path = require('node:path')
const { parseDocument } = require('htmlparser2')
const base = path.join(__dirname, '..')
const read = file => fs.readFileSync(path.join(base, file), 'utf8')
const mini = file => read('miniprogram/' + file)
const quote = JSON.stringify
const expr = v => v.replace(/^\{\{|\}\}$/g, '')
function value(v) {
  return v.split(/(\{\{.*?\}\})/g).filter(Boolean).map(part =>
    part.startsWith('{{') ? 'esc(' + expr(part) + ')' : quote(part)
  ).join('+') || '""'
}
function compile(nodes) {
  const output = []
  const emit = x => output.push(x)
  for (const node of nodes) {
    if (node.type === 'text') {
      if (node.data.trim()) emit('out.push('+value(node.data)+')')
      continue
    }
    const a = node.attribs
    if (!a) continue
    if (a['wx:for']) emit('('+expr(a['wx:for'])+').forEach(('+ (a['wx:for-item'] || 'item') +',index)=>{')
    if (a['wx:if']) emit('if ('+expr(a['wx:if'])+'){')
    if (a['wx:elif']) emit('else if ('+expr(a['wx:elif'])+'){')
    if ('wx:else' in a) emit('else {')
    const tag = node.name === 'image' ? 'img' : node.name
    if (tag !== 'block') {
      emit('out.push("<'+tag+'")')
      for (const [k,v] of Object.entries(a)) {
        if (k.startsWith('wx:')) continue
        if (k === 'disabled' || k === 'loading') {
          emit('if ('+expr(v)+') out.push(" '+k+'")')
          continue
        }
        const attr = k === 'src' ? 'data-asset' : k
        emit('out.push('+quote(' '+attr+'="')+','+value(v)+','+quote('"')+')')
      }
      emit('out.push(">")')
    }
    emit(compile(node.children))
    if (!['input','img','block'].includes(tag)) emit('out.push("</'+tag+'>")')
    if (a['wx:if'] || a['wx:elif'] || 'wx:else' in a) emit('}')
    if (a['wx:for']) emit('})')
  }
  return output.filter(Boolean).map(line=>line.endsWith('{') || line==='}' ? line : line+';').join('\n')
}
const pages = {}
const js = []
const css = file => mini(file).replace(/(-?[.\d]+)rpx/g, 'calc(var(--unit) * $1)').replace(/([.\d]+)vh/g, 'calc(var(--vh) * $1)').replace(/^page /gm, '.viewport ').replace(/\bimage\b/g, 'img')
for (const p of ['home','create','event']) {
  const file = 'pages/'+p+'/index'
  const xml = parseDocument(mini(file+'.wxml'), {xmlMode:true,recognizeSelfClosing:true})
  const render = 'function(data){const out=[];with(data){\n'+compile(xml.children)+'\n}return out.join("")}'
  new Function('return '+render)
  pages[p] = { title: JSON.parse(mini(file+'.json')).navigationBarTitleText, style:css('app.wxss')+'\n'+css(file+'.wxss') }
  const page = 'function(Page,require){\n'+mini(file+'.js')+'\n}'
  js.push('pages.'+p+'.render='+render+';\npages.'+p+'.init='+page+';')
}
const assets = {}
for (const f of fs.readdirSync(path.join(base,'miniprogram/assets'))) {
  if (f === 'cover.png') continue
  assets['/assets/'+f] = 'data:image/png;base64,'+fs.readFileSync(path.join(base,'miniprogram/assets',f)).toString('base64')
}
const source = [
  'const assets='+quote(assets)+',pages='+quote(pages)+';',
  'const core = loadModule(function(module){\n'+read('cloudfunctions/raffle/core.js')+'\n});',
  'const api = loadModule(function(module,require){\n'+mini('lib/api.js')+'\n});',
  js.join('\n'),
  read('tools/runtime.js')
].join('\n')
fs.writeFileSync(path.join(base,'preview.html'),read('tools/shell.html').replace('/*PROGRAM*/',()=>source))
console.log('Built preview.html')
