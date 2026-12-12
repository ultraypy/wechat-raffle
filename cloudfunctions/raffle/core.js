'use strict'

class RaffleError extends Error {}

function check(condition, message) {
  if (!condition) throw new RaffleError(message)
}

function text(value, label, max) {
  const s = typeof value === 'string' ? value.trim() : ''
  check(s && !/[\u0000-\u001f\u007f-\u009f\u200b\u2028-\u202e\u2066-\u2069]/.test(s),
    '请填写有效的' + label)
  check(Array.from(s).length <= max, label + '不能超过 ' + max + ' 个字')
  return s
}

function create(event, ctx) {
  const title = text(event.title, '活动标题', 24)
  check(Array.isArray(event.prizes) && event.prizes.length >= 1 && event.prizes.length <= 10,
    '请设置 1 至 10 个奖项')
  const prizes = event.prizes.map((prize, index) => {
    check(prize && (prize.type === 'gift' || prize.type === 'random'), '请选择有效的奖项类型')
    const { type, count } = prize
    check(Number.isInteger(count) && count >= 1 && count <= 50, '每项奖品限 1 至 50 份')
    check(type !== 'gift' || count === 1, '每个指定赠送奖项限 1 份')
    return { id: 'p' + (index + 1), name: text(prize.name, '奖品名称', 20), type, count }
  })
  return {
    id: ctx.id, title, owner: ctx.openid, status: 'open',
    createdAt: ctx.now, drawnAt: null, prizes, members: [], winners: []
  }
}

function join(doc, event, openid) {
  check(!doc.members.some(m => m.identity === openid), '你已报名，请刷新活动')
  check(doc.members.length < 500, '报名人数已达 500 人上限')
  const nickname = text(event.nickname, '昵称', 12)
  const key = s => s.normalize('NFKC').toLowerCase().replace(/[\u200c\u200d\ufe0e\ufe0f]/g, '')
  const normalized = key(nickname)
  check(normalized.trim(), '请填写有效的昵称')
  check(!doc.members.some(m => key(m.nickname) === normalized), '这个昵称已有人使用，请换一个')
  const member = { id: 'm' + (doc.members.length + 1), nickname, identity: openid }
  return { ...doc, members: doc.members.concat(member) }
}

function assign(doc, { prizeId, memberId }) {
  const prize = doc.prizes.find(p => p.id === prizeId)
  check(prize && prize.type === 'gift', '只能为指定赠送奖项选择收礼人')
  if (memberId !== '') {
    check(doc.members.some(m => m.id === memberId), '请选择已报名的成员')
    check(!doc.prizes.some(p => p.id !== prizeId && p.memberId === memberId),
      '该成员已获其他赠送奖项，每人限领一份')
  }
  const prizes = doc.prizes.map(p => p === prize ? { ...p, memberId } : p)
  return { ...doc, prizes }
}

function draw(doc, ctx) {
  const gifts = doc.prizes.filter(p => p.type === 'gift')
  check(gifts.every(p => p.memberId), '请先选好所有指定赠送奖项的收礼人')
  const total = doc.prizes.reduce((sum, p) => sum + p.count, 0)
  check(doc.members.length >= total, '还差 ' + (total - doc.members.length) + ' 人报名才能开奖')

  // 先保留全部赠送名额，奖项的排列顺序不会影响随机池。
  const reserved = new Set(gifts.map(p => p.memberId))
  const pool = doc.members.map(m => m.id).filter(id => !reserved.has(id))
  const winners = []
  for (const p of doc.prizes) {
    if (p.type === 'gift') {
      winners.push({ prizeId: p.id, memberId: p.memberId })
      continue
    }
    for (let i = 0; i < p.count; i++) {
      const index = ctx.randomInt(pool.length)
      winners.push({ prizeId: p.id, memberId: pool[index] })
      pool[index] = pool[pool.length - 1]
      pool.pop()
    }
  }
  return { ...doc, status: 'drawn', drawnAt: ctx.now, winners }
}

// 只返回公开字段。身份标识和其他人的赠送安排不能随活动文档发到客户端。
function view(doc, openid) {
  const isOwner = doc.owner === openid
  const me = doc.members.find(m => m.identity === openid)
  return {
    id: doc.id, title: doc.title, status: doc.status,
    createdAt: doc.createdAt, drawnAt: doc.drawnAt,
    isOwner, myMemberId: me ? me.id : '',
    prizes: doc.prizes.map(({ id, name, type, count, memberId }) => {
      const p = { id, name, type, count }
      if (isOwner && type === 'gift') p.memberId = memberId || ''
      return p
    }),
    members: doc.members.map(({ id, nickname }) => ({ id, nickname })),
    winners: doc.winners.map(({ prizeId, memberId }) => ({ prizeId, memberId }))
  }
}

function execute(previousDoc, event, ctx) {
  check(ctx && typeof ctx.openid === 'string' && ctx.openid, '请在微信中重新打开活动')
  check(event && ['create', 'get', 'join', 'assign', 'draw'].includes(event.action), '无效的活动操作')
  let doc = previousDoc
  if (event.action === 'create') {
    check(!doc && ctx.id, '活动创建失败，请重试')
    doc = create(event, ctx)
  } else {
    check(doc && doc.id === event.id, '活动不存在，请检查分享链接')
    if (event.action !== 'get') {
      check(doc.status === 'open', '活动已开奖，结果不可更改')
      if (event.action === 'join') {
        doc = join(doc, event, ctx.openid)
      } else {
        check(doc.owner === ctx.openid, '仅活动发起人可操作')
        doc = event.action === 'assign' ? assign(doc, event) : draw(doc, ctx)
      }
    }
  }
  return { doc, data: view(doc, ctx.openid) }
}

module.exports = { execute, RaffleError }
