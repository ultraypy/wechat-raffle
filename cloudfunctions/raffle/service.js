'use strict'

const { createHash, randomBytes, randomInt } = require('crypto')
const { execute, RaffleError } = require('./core')

async function run(db, openid, event) {
  if (typeof openid !== 'string' || !openid) throw new RaffleError('请在微信中重新打开活动')
  const creating = event && event.action === 'create'
  const id = creating ? randomBytes(16).toString('hex') : event && event.id
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) {
    throw new RaffleError('活动链接无效')
  }

  // 同一个微信身份在不同活动中使用不同标识，数据库不保存原始 OpenID。
  const identity = createHash('sha256').update(id + ':' + openid).digest('hex')
  const apply = current => execute(current, event, { openid: identity, id, now: Date.now(), randomInt })
  if (creating) {
    const { doc, data } = apply(null)
    await db.collection('raffles').add({ data: { _id: id, ...doc } })
    return data
  }
  if (event.action === 'get') {
    const result = await db.collection('raffles').doc(id).get()
    return apply(result.data).data
  }

  // SDK 在冲突时重新读取最新状态。只有事务成功提交后才返回结果。
  return db.runTransaction(async transaction => {
    const ref = transaction.collection('raffles').doc(id)
    const { data: current } = await ref.get()
    const { doc, data } = apply(current)
    const { _id, ...fields } = doc
    await ref.set({ data: fields })
    return data
  })
}

async function handle(db, openid, event) {
  try {
    return { ok: true, data: await run(db, openid, event) }
  } catch (error) {
    if (error instanceof RaffleError) return { ok: false, error: error.message }
    console.error('raffle', error && (error.errCode || error.code || error.name))
    return { ok: false, error: '服务暂时不可用，请刷新活动后重试' }
  }
}

module.exports = { handle }
