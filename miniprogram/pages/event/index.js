const api = require('../../lib/api')

function display(event) {
  const members = event.members.map((m, i) => ({
    ...m, number: ('00' + (i + 1)).slice(-3), face: i % 8, mine: m.id === event.myMemberId
  }))
  const find = id => members.find(m => m.id === id)
  const prizes = event.prizes.map(p => ({
    ...p,
    kind: p.type === 'gift' ? '指定赠送' : '随机抽取',
    icon: api.artwork(p.name),
    recipient: p.memberId ? find(p.memberId).nickname : '',
    winners: event.winners.filter(w => w.prizeId === p.id).map(w => find(w.memberId))
  }))
  const mine = find(event.myMemberId)
  const win = prizes.find(p => p.winners.some(m => m.mine))
  const total = prizes.reduce((sum, p) => sum + p.count, 0)
  const gifts = prizes.filter(p => p.type === 'gift').length
  const drawn = event.status === 'drawn'
  return {
    id: event.id, title: event.title, owner: event.isOwner, mine: mine || null,
    drawn, drawnTime: drawn ? api.dateText(event.drawnAt) : '',
    members, preview: members.slice(0, 6), prizes, total, gifts,
    message: win ? '恭喜你获得「' + win.name + '」' : '这次没抽中，下次好运！'
  }
}

Page({
  data: {
    info: null, error: '', busy: '', sheet: '', nickname: '', focus: '',
    picked: '', selecting: null, keyword: '', matches: []
  },
  onLoad(options) {
    this.id = options.id
    this.request = 0
  },
  onShow() {
    this.visible = true
    this.load()
    clearInterval(this.timer)
    this.timer = setInterval(() => {
      const { info, busy, sheet } = this.data
      if (info && !info.drawn && !busy && !sheet && !this.fetching) this.load(true)
    }, 15000)
  },
  onHide() {
    this.visible = false
    clearInterval(this.timer)
  },
  onUnload() {
    this.onHide()
    this.request++
  },
  async onPullDownRefresh() {
    try { await this.load() } finally { wx.stopPullDownRefresh() }
  },
  retry() { this.load() },
  async load(silent) {
    if (this.data.busy) return
    if (!this.id) return this.setData({ error: '缺少活动编号，请从分享卡片重新进入' })
    const seq = ++this.request
    this.fetching = true
    if (!silent) this.setData({ error: '' })
    try {
      const event = await api.call('get', { id: this.id })
      if (seq !== this.request) return
      this.setData({ info: display(event), error: '' })
      if (event.status === 'drawn') {
        clearInterval(this.timer)
        this.close()
      } else if (this.data.sheet === 'members') {
        this.filter(this.data.keyword)
      }
    } catch (error) {
      if (seq !== this.request) return
      if (!this.data.info) this.setData({ error: error.message })
      else if (!silent) api.notify(error.message)
    } finally {
      if (seq === this.request) this.fetching = false
    }
  },
  async submit(action, fields, success) {
    if (this.data.busy) return
    const seq = ++this.request
    this.fetching = false
    this.setData({ busy: action })
    try {
      const result = await api.call(action, { ...fields, id: this.id })
      if (seq !== this.request) return
      this.setData({ info: display(result), busy: '', nickname: '' })
      this.close()
      if (result.status === 'drawn') {
        clearInterval(this.timer)
        wx.pageScrollTo({ scrollTop: 0, duration: 200 })
      }
      api.notify(success)
    } catch (error) {
      if (seq !== this.request) return
      this.setData({ busy: '' })
      api.notify(error.message)
      this.load(true)
    }
  },
  home() { wx.reLaunch({ url: '/pages/home/index' }) },
  onShareAppMessage() {
    const { info } = this.data
    // 禁止使用页面默认截图，避免管理视图随卡片分享。
    return {
      title: info ? info.title + (info.drawn ? ' · 查看开奖结果' : ' · 邀你参与') : '好运开箱',
      path: info ? '/pages/event/index?id=' + info.id : '/pages/home/index',
      imageUrl: '/assets/cover.png'
    }
  },
  focusField(e) { this.setData({ focus: e.currentTarget.dataset.field }) },
  blurField() { this.setData({ focus: '' }) },
  close() {
    if (!this.data.busy) this.setData({ sheet: '', focus: '', keyword: '', matches: [], selecting: null, picked: '' })
  },
  openJoin() { this.setData({ sheet: 'join' }) },
  inputName(e) { this.setData({ nickname: e.detail.value }) },
  join() {
    const nickname = this.data.nickname.trim()
    if (!nickname) return api.notify('请填写群昵称')
    this.submit('join', { nickname }, '报名成功')
  },
  showMembers() {
    this.setData({ sheet: 'members' })
    this.filter('')
  },
  search(e) { this.filter(e.detail.value) },
  filter(keyword) {
    const { info, selecting } = this.data
    const needle = keyword.trim().toLowerCase()
    const used = info.prizes.filter(p => selecting && p.id !== selecting.id && p.memberId).map(p => p.memberId)
    const matches = info.members
      .filter(m => m.nickname.toLowerCase().includes(needle) || m.number.includes(needle))
      .map(m => ({ ...m, taken: used.includes(m.id) }))
    this.setData({ keyword, matches })
  },
  choose(e) {
    const p = this.data.info.prizes.find(p => p.id === e.currentTarget.dataset.id)
    if (p) this.openPicker(p)
  },
  openPicker(prize) {
    if (!this.data.info.members.length) return api.notify('先邀请群友报名，再选收礼人')
    this.setData({ sheet: 'assign', selecting: prize, picked: prize.memberId || '' })
    this.filter('')
  },
  pick(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ picked: this.data.picked === id ? '' : id })
  },
  save() {
    const { selecting, picked } = this.data
    this.submit('assign', { prizeId: selecting.id, memberId: picked }, picked ? '收礼人已保存' : '已取消指定')
  },
  confirm() {
    const { info, busy } = this.data
    if (busy || !info.owner || info.drawn) return
    const pending = info.prizes.find(p => p.type === 'gift' && !p.memberId)
    if (pending) return this.openPicker(pending)
    if (info.members.length < info.total) return api.notify('还差 ' + (info.total - info.members.length) + ' 人报名才能开奖')
    wx.showModal({
      title: '确认现在开奖？',
      content: '共 ' + info.total + ' 份奖品，指定赠送 ' + info.gifts + ' 份，随机抽取 ' + (info.total - info.gifts) + ' 份。将按开奖时的报名名单发放，结果不可更改。',
      confirmText: '确认开奖', confirmColor: '#da4027', cancelText: '再等等',
      success: res => { if (res.confirm) this.submit('draw', {}, '开奖成功') }
    })
  }
})
