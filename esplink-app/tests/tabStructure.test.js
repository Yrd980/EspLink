const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.join(__dirname, '..')
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'))

test('app.json exposes Devices, Market, Mall, and Me tabs', () => {
  assert.deepEqual(appJson.tabBar.list.map(item => item.pagePath), [
    'pages/index/index',
    'pages/market/index',
    'pages/mall/index',
    'pages/me/index',
  ])
})

test('tab page file groups exist', () => {
  for (const page of ['market/index', 'mall/index', 'me/index']) {
    for (const ext of ['js', 'json', 'wxml', 'wxss']) {
      assert.equal(fs.existsSync(path.join(root, 'pages', page + '.' + ext)), true)
    }
  }
})

test('device empty state links to bind, mall, and market paths', () => {
  const wxml = fs.readFileSync(path.join(root, 'pages', 'index', 'index.wxml'), 'utf8')
  const js = fs.readFileSync(path.join(root, 'pages', 'index', 'index.js'), 'utf8')
  assert.match(wxml, /绑定已有板子/)
  assert.match(wxml, /购买兼容板子/)
  assert.match(wxml, /浏览可运行案例/)
  assert.match(js, /wx\.switchTab\(\{\s*url:\s*'\/pages\/mall\/index'/)
  assert.match(js, /wx\.switchTab\(\{\s*url:\s*'\/pages\/market\/index'/)
})
