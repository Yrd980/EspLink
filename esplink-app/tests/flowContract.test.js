const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.join(__dirname, '..')

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8')
}

test('market and mall tabs render public list data before login enrichment', () => {
  const market = read('pages/market/index.js')
  const mall = read('pages/mall/index.js')
  assert.doesNotMatch(market, /ensureLogin/)
  assert.doesNotMatch(mall, /ensureLogin/)
  assert.match(market, /api\.listCases\(/)
  assert.match(mall, /api\.listProducts\(/)
})

test('me tab has a recoverable login failure state', () => {
  const js = read('pages/me/index.js')
  const wxml = read('pages/me/index.wxml')
  assert.match(js, /ensureLogin\(\)\.then/)
  assert.match(js, /catch\(\(e\) =>/)
  assert.match(js, /error:\s*e\.message\s*\|\|\s*'登录失败'/)
  assert.match(wxml, /wx:elif="\{\{error\}\}"/)
})

test('market and mall pages expose loading, error, and empty-capable list states', () => {
  for (const page of ['market', 'mall']) {
    const js = read(`pages/${page}/index.js`)
    const wxml = read(`pages/${page}/index.wxml`)
    assert.match(js, /loading:\s*true/)
    assert.match(js, /error:\s*''/)
    assert.match(wxml, /wx:if="\{\{loading\}\}"/)
    assert.match(wxml, /wx:elif="\{\{error\}\}"/)
    assert.match(wxml, /wx:else/)
  }
})
