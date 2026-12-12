const api = require('../../lib/api')

Page({
  data: { recent: [] },
  onShow() {
    this.setData({ recent: api.history().map(row => ({ ...row, date: api.dateText(row.createdAt) })) })
  },
  start() {
    wx.navigateTo({ url: '/pages/create/index' })
  },
  open(event) {
    wx.navigateTo({ url: '/pages/event/index?id=' + event.currentTarget.dataset.id })
  },
  onShareAppMessage() {
    return { title: '好运开箱 · 一起发个群抽奖', path: '/pages/home/index', imageUrl: '/assets/cover.png' }
  }
})
