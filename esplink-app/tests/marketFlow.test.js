const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.join(__dirname, '..')
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'))
const listJs = fs.readFileSync(path.join(root, 'pages', 'market', 'index.js'), 'utf8')
const detailJs = fs.readFileSync(path.join(root, 'pages', 'market', 'detail.js'), 'utf8')
const detailWxml = fs.readFileSync(path.join(root, 'pages', 'market', 'detail.wxml'), 'utf8')

test('market detail page is registered and receives case slug navigation', () => {
  assert.ok(appJson.pages.includes('pages/market/detail'))
  assert.match(listJs, /\/pages\/market\/detail\?slug=\$\{e\.currentTarget\.dataset\.slug\}/)
})

test('market install only sends case id and selected device id', () => {
  assert.match(detailJs, /api\.installCase\(detail\.id,\s*selectedDeviceId\)/)
  assert.doesNotMatch(detailJs, /artifact_url|sha256|firmware_version|payload/)
})

test('market detail exposes bind and buy alternatives when install is unavailable', () => {
  assert.match(detailWxml, /没有可安装的兼容设备/)
  assert.match(detailWxml, /bindtap="onBindBoard"/)
  assert.match(detailWxml, /bindtap="onBuyBoard"/)
  assert.match(detailWxml, /安装状态/)
})
