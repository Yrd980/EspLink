const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.join(__dirname, '..')
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'))
const listJs = fs.readFileSync(path.join(root, 'pages', 'mall', 'index.js'), 'utf8')
const detailJs = fs.readFileSync(path.join(root, 'pages', 'mall', 'detail.js'), 'utf8')
const detailWxml = fs.readFileSync(path.join(root, 'pages', 'mall', 'detail.wxml'), 'utf8')

test('mall detail page is registered and receives product slug navigation', () => {
  assert.ok(appJson.pages.includes('pages/mall/detail'))
  assert.match(listJs, /\/pages\/mall\/detail\?slug=\$\{e\.currentTarget\.dataset\.slug\}/)
})

test('mall buy flow uses login, default address, and order intent only', () => {
  assert.match(detailJs, /ensureLogin\(\)/)
  assert.match(detailJs, /api\.getProfile\(\)/)
  assert.match(detailJs, /api\.createOrder\(\{\s*productId:\s*product\.id,\s*addressId:\s*address\.id,\s*quantity:\s*1\s*\}\)/)
  assert.doesNotMatch(detailJs, /pay|trade_no|payment_status/)
})

test('mall detail shows compatible cases and next actions after order intent', () => {
  assert.match(detailWxml, /支持案例/)
  assert.match(detailWxml, /提交订单意向/)
  assert.match(detailWxml, /查看兼容案例/)
  assert.match(detailWxml, /到货后绑定板子/)
  assert.match(detailWxml, /订单已提交/)
})
