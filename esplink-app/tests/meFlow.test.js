const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.join(__dirname, '..')
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'))

test('me flow registers address and order pages', () => {
  assert.ok(appJson.pages.includes('pages/address/edit'))
  assert.ok(appJson.pages.includes('pages/order/detail'))
})

test('address editor creates a default address without owner fields', () => {
  const js = fs.readFileSync(path.join(root, 'pages', 'address', 'edit.js'), 'utf8')
  assert.match(js, /api\.createAddress\(\{\s*name,\s*phone,\s*detail,\s*is_default:\s*true\s*\}\)/)
  assert.doesNotMatch(js, /openid|user_id|wechat_user_id/)
})

test('me page links to address and order intent pages', () => {
  const js = fs.readFileSync(path.join(root, 'pages', 'me', 'index.js'), 'utf8')
  const wxml = fs.readFileSync(path.join(root, 'pages', 'me', 'index.wxml'), 'utf8')
  assert.match(js, /\/pages\/address\/edit/)
  assert.match(js, /\/pages\/order\/detail/)
  assert.match(wxml, /收货地址/)
  assert.match(wxml, /订单意向/)
})

test('order page keeps wx:else adjacent to loading/error branch', () => {
  const wxml = fs.readFileSync(path.join(root, 'pages', 'order', 'detail.wxml'), 'utf8')
  assert.doesNotMatch(wxml, /wx:for="\{\{orders\}\}"[^>]*wx:else/)
  assert.match(wxml, /wx:elif="\{\{error\}\}"/)
  assert.match(wxml, /<view wx:else>/)
})
