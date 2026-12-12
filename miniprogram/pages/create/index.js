const api = require('../../lib/api')
function prize(key) {
  return { key, name: '', count: 1, type: 'random' }
}

Page({
  data: {
    title: '', prizes: [prize(1)], focus: '', busy: false, total: 1, gifts: 0
  },
  serial: 1,
  focusField(e) { this.setData({ focus: e.currentTarget.dataset.field }) },
  blurField() { this.setData({ focus: '' }) },
  inputTitle(e) { this.setData({ title: e.detail.value }) },
  inputPrize(e) {
    const idx = e.currentTarget.dataset.index
    this.setData({ ['prizes[' + idx + '].name']: e.detail.value })
  },
  update(prizes, done) {
    this.setData({
      prizes,
      total: prizes.reduce((sum, p) => sum + p.count, 0),
      gifts: prizes.filter(p => p.type === 'gift').length
    }, done)
  },
  add() {
    if (this.data.prizes.length >= 10) return
    const next = prize(++this.serial)
    this.update([...this.data.prizes, next], () => {
      wx.pageScrollTo({ selector: '#prize' + next.key, duration: 200, offsetTop: -14 })
    })
  },
  remove(e) {
    if (this.data.prizes.length === 1) return
    const idx = Number(e.currentTarget.dataset.index)
    this.update(this.data.prizes.filter((p, i) => i !== idx))
  },
  change(e) {
    const { index, type, step } = e.currentTarget.dataset
    const prizes = this.data.prizes.slice()
    const p = { ...prizes[index] }
    if (type) p.type = type
    if (p.type === 'gift') p.count = 1
    else if (step) p.count = Math.max(1, Math.min(50, p.count + Number(step)))
    prizes[index] = p
    this.update(prizes)
  },
  async create() {
    if (this.data.busy) return
    const title = this.data.title.trim()
    if (!title) return api.notify('请填写活动名称')
    const prizes = this.data.prizes.map(p => ({ name: p.name.trim(), type: p.type, count: p.count }))
    const empty = prizes.findIndex(p => !p.name)
    if (empty >= 0) return api.notify('请填写奖品 ' + (empty + 1) + ' 的名称')
    this.setData({ busy: true })
    try {
      const data = await api.call('create', { title, prizes })
      wx.redirectTo({ url: '/pages/event/index?id=' + data.id })
    } catch (error) {
      this.setData({ busy: false })
      api.notify(error.message)
    }
  }
})
