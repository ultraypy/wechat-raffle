'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { execute } = require('../core')
const { handle } = require('../service')

const id = 'a'.repeat(32)
const owner = 'organizer-private'
const random = { name: '咖啡券', type: 'random', count: 2 }
const gift = { name: '纪念杯', type: 'gift', count: 1 }
const create = { action: 'create', title: '冬日聚会', prizes: [random, gift] }
const assign = { action: 'assign', prizeId: 'p2', memberId: 'm1' }
const draw = { action: 'draw' }
const get = { action: 'get' }
const join = nickname => ({ action: 'join', nickname })

function call(doc, event, openid = owner, randomInt = () => 0) {
  return execute(doc, { id, ...event }, { id, openid, now: doc ? 1234 : 123, randomInt })
}

function enrolled(count, prizes = create.prizes) {
  let { doc } = call(null, { ...create, prizes })
  for (let i = 1; i <= count; i++) {
    doc = call(doc, join('成员' + i), 'secret-' + i).doc
  }
  return doc
}

test('创建时忽略客户端传入的身份、奖项编号、指定名单及开奖状态', () => {
  const { data } = call(null, {
    ...create, id: 'forged', owner: 'other', status: 'drawn', winners: [assign],
    prizes: [{ ...random, id: 'fake', memberId: 'm1' }, { ...gift, memberId: 'm2' }]
  })
  assert.deepEqual(data, {
    id, title: create.title, status: 'open', createdAt: 123, drawnAt: null,
    isOwner: true, myMemberId: '', members: [], winners: [],
    prizes: [{ ...random, id: 'p1' }, { ...gift, id: 'p2', memberId: '' }]
  })
})

test('限制标题、奖品数量和类型，赠送奖项只能设一份', () => {
  for (const prizes of [
    [], Array(11).fill(random), [null], [{ ...gift, count: 2 }], [{ ...random, count: 0 }],
    [{ ...random, count: 1.5 }], [{ ...random, count: 51 }], [{ ...random, count: '2' }],
    [{ ...gift, type: 'other' }], [{ ...gift, name: '杯'.repeat(21) }]
  ]) {
    assert.throws(() => call(null, { ...create, prizes }), /奖/)
  }
  for (const title of ['  ', '多'.repeat(25), '换\n行']) {
    assert.throws(() => call(null, { ...create, title }), /标题/)
  }
})

test('发起人可以报名，同一身份和重复昵称不能重复报名', () => {
  const { doc, data } = call(enrolled(1), join('  Alice  '))
  assert.equal(data.myMemberId, 'm2')
  assert.equal(data.members[1].nickname, 'Alice')
  assert.throws(() => call(doc, join('另一位')), /已报名/)
  for (const name of ['Ａlice', 'alice', 'Alice ', 'A\u200dlice', ' ', '长'.repeat(13)]) {
    assert.throws(() => call(doc, join(name), 'another'), /昵称/)
  }
  assert.throws(() => call(doc, get, ''), /微信/)
  assert.throws(() => call(doc, { ...get, id: 'missing' }), /不存在/)
  assert.throws(() => call(doc, { action: 'reset' }), /无效/)
})

test('只有发起人能指定，参与人只能看到奖品类型、份数和自己的报名编号', () => {
  const doc = enrolled(3)
  for (const event of [assign, draw]) {
    assert.throws(() => call(doc, { ...event, openid: owner, isOwner: true }, 'secret-1'), /发起人/)
  }
  assert.throws(() => call(doc, { ...assign, prizeId: 'p1' }), /指定赠送/)
  assert.throws(() => call(doc, { ...assign, memberId: 'm4' }), /已报名/)
  const updated = call(doc, assign)
  assert.equal(updated.data.prizes[1].memberId, 'm1')
  assert.equal(doc.prizes[1].memberId, undefined)
  for (const openid of ['secret-1', 'secret-2', 'visitor']) {
    const { data } = call(updated.doc, get, openid)
    assert.equal(data.isOwner, false)
    assert.equal(data.myMemberId, openid === 'visitor' ? '' : 'm' + openid.slice(-1))
    assert.deepEqual(data.prizes[1], { ...gift, id: 'p2' })
    assert.deepEqual(data.winners, [])
    assert.doesNotMatch(JSON.stringify(data), /organizer-private|secret-|identity|openid/)
  }
})

test('每人只领一份，可撤销和改选，缺少收礼人或报名不足不能开奖', () => {
  let doc = enrolled(3, [random, gift, gift])
  assert.throws(() => call(doc, draw), /收礼人/)
  doc = call(doc, assign).doc
  const assignThird = { ...assign, prizeId: 'p3' }
  assert.throws(() => call(doc, assignThird), /每人/)
  doc = call(doc, { ...assign, memberId: '' }).doc
  doc = call(doc, assignThird).doc
  doc = call(doc, { ...assign, memberId: 'm2' }).doc
  assert.throws(() => call(doc, draw), /还差 1 人/)
})

test('随机池预先剔除指定者，按剩余池大小均匀抽取，结果公开且锁定', () => {
  const doc = call(enrolled(4), assign).doc
  const bounds = []
  const result = call(doc, { ...draw, winners: [assign], memberId: 'm2' }, owner, max => {
    bounds.push(max)
    return max - 1
  })
  assert.deepEqual(bounds, [3, 2])
  assert.equal(result.data.drawnAt, 1234)
  assert.equal(result.data.status, 'drawn')
  assert.deepEqual(result.data.winners, [
    { prizeId: 'p1', memberId: 'm4' }, { prizeId: 'p1', memberId: 'm3' },
    { prizeId: 'p2', memberId: 'm1' }
  ])
  assert.deepEqual(call(result.doc, get, 'visitor').data.winners, result.data.winners)
  for (const event of [draw, assign, join('迟到')]) {
    assert.throws(() => call(result.doc, event), /已开奖/)
  }
})

test('500 人满员时可一次抽出 500 个不同名额', () => {
  const doc = enrolled(500, Array(10).fill({ ...random, count: 50 }))
  assert.throws(() => call(doc, join('超额')), /上限/)
  const { data } = call(doc, draw)
  assert.equal(data.winners.length, 500)
  assert.equal(new Set(data.winners.map(w => w.memberId)).size, 500)
})

// 模拟云数据库的文档接口和串行事务，校验云函数的身份边界与并发读改写流程。
function database() {
  const docs = new Map()
  const collection = name => {
    assert.equal(name, 'raffles')
    return {
      add: ({ data }) => docs.set(data._id, data),
      doc: key => ({ get: () => ({ data: docs.get(key) || null }) })
    }
  }
  let queue = Promise.resolve()
  const runTransaction = fn => {
    const next = queue.then(() => fn({
      collection: name => ({
        doc: key => ({
          ...collection(name).doc(key),
          set: ({ data }) => {
            assert.ok(!('_id' in data))
            docs.set(key, { _id: key, ...data })
          }
        })
      })
    }))
    queue = next.catch(() => {})
    return next
  }
  return { docs, collection, runTransaction }
}

test('云端只使用可信身份，随机生成活动 ID，跨活动隔离身份，拒绝无效链接', async () => {
  const db = database()
  const forged = { ...create, openid: owner, id }
  assert.equal((await handle(db, '', forged)).ok, false)
  const a = (await handle(db, owner, forged)).data
  const b = (await handle(db, owner, forged)).data
  assert.match(a.id, /^[a-f0-9]{32}$/)
  assert.notEqual(a.id, id)
  assert.notEqual(a.id, b.id)
  assert.notEqual(db.docs.get(a.id).owner, owner)
  assert.notEqual(db.docs.get(a.id).owner, db.docs.get(b.id).owner)
  for (const badId of [null, {}, 'bad', id]) {
    assert.equal((await handle(db, owner, { ...get, id: badId })).ok, false)
  }
})

test('云端在事务内读取最新报名状况，两个开奖请求只有一个成功', async () => {
  const db = database()
  const { data } = await handle(db, owner, create)
  const run = (event, user = owner) => handle(db, user, { ...event, id: data.id, openid: owner })
  const joins = await Promise.all([1, 2, 3].map(i => run(join('成员' + i), 'secret-' + i)))
  assert.ok(joins.every(r => r.ok))
  assert.equal((await run(assign, 'secret-1')).ok, false)
  assert.equal((await run(assign)).ok, true)
  assert.equal((await run(get, 'secret-1')).data.prizes[1].memberId, undefined)
  const [first, second] = await Promise.all([run(draw), run(draw)])
  assert.equal(first.ok, true)
  assert.equal(second.ok, false)
  assert.match(second.error, /已开奖/)
  assert.deepEqual((await run(get, 'visitor')).data.winners, first.data.winners)
})
