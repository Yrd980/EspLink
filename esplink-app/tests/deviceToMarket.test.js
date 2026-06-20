const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.join(__dirname, '..')

test('device detail opens compatible market cases by board type', () => {
  const js = fs.readFileSync(path.join(root, 'pages', 'device', 'device.js'), 'utf8')
  const wxml = fs.readFileSync(path.join(root, 'pages', 'device', 'device.wxml'), 'utf8')
  assert.match(js, /wx\.setStorageSync\('pendingMarketBoardType',\s*device\.board_type\)/)
  assert.match(js, /wx\.switchTab\(\{\s*url:\s*'\/pages\/market\/index'/)
  assert.match(wxml, /查看兼容案例/)
  assert.match(js, /getDevicePage\(device\.capabilities\)/)
})

test('market consumes pending board type as a board_type query', () => {
  const js = fs.readFileSync(path.join(root, 'pages', 'market', 'index.js'), 'utf8')
  assert.match(js, /pendingMarketBoardType/)
  assert.match(js, /\?board_type=\$\{pendingBoardType\}/)
  assert.match(js, /api\.listCases\(query\)/)
})
