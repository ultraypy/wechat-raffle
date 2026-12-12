const { env } = require('../config')
const HISTORY = 'raffle:history:' + env

function history() {
  const entries = wx.getStorageSync(HISTORY)
  return Array.isArray(entries) ? entries : []
}

function remember(event) {
  // 只在本机保留活动入口，不缓存报名名单、分配记录或身份信息。
  const { id, title, status, createdAt, isOwner, myMemberId, prizes } = event
  if (!isOwner && !myMemberId) return
  const entry = { id, title, status, createdAt, isOwner, cover: artwork(prizes[0].name) }
  try {
    const recent = history().filter(row => row.id !== id)
    wx.setStorageSync(HISTORY, [entry, ...recent].slice(0, 30))
  } catch (_) {
    // 存储空间不足时也应显示云端操作的真实结果。
  }
}

async function call(action, payload) {
  if (!env) throw new Error('请先在 config.js 填写云开发环境 ID')
  if (!wx.cloud) throw new Error('请更新微信后再试')
  let result
  try {
    const response = await wx.cloud.callFunction({ name: 'raffle', data: { ...payload, action } })
    result = response.result
  } catch (_) {
    throw new Error('未能连接云服务，请检查网络或云函数配置')
  }
  if (!result || !result.ok) throw new Error((result && result.error) || '操作失败，请重试')
  remember(result.data)
  return result.data
}

function artwork(name) {
  if (/咖啡|奶茶|茶饮|饮料|可乐|拿铁|美式|果汁|星巴克|瑞幸|杯/.test(name)) return 'cup'
  if (/蛋糕|甜品|甜点|甜甜圈|面包|点心|下午茶|零食/.test(name)) return 'cake'
  if (/券|卡|票|电影|会员/.test(name)) return 'ticket'
  return 'gift'
}

function dateText(time) {
  const date = new Date(time)
  const pad = n => n < 10 ? '0' + n : String(n)
  return (date.getMonth() + 1) + ' 月 ' + date.getDate() + ' 日 ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

function notify(message) {
  wx.showToast({ title: message, icon: 'none', duration: 2300 })
}

module.exports = { history, call, artwork, dateText, notify }
