'use strict'

const cloud = require('wx-server-sdk')
const { handle } = require('./service')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database({ throwOnNotFound: false })

exports.main = async event => handle(db, cloud.getWXContext().OPENID, event)
