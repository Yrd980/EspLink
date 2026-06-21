const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const api = fs.readFileSync(path.join(__dirname, '..', 'utils', 'api.js'), 'utf8')

test('api wrapper exposes mini program commerce and market paths', () => {
  for (const pathLiteral of [
    '/api/market/cases',
    '/api/market/install',
    '/api/market/install-requests',
    '/api/mall/products',
    '/api/mall/orders',
    '/api/profile/me',
    '/api/profile/addresses',
  ]) {
    assert.match(api, new RegExp(pathLiteral.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }
})

test('market and mall public browse calls do not require auth', () => {
  assert.match(api, /request\('GET',\s*`\/api\/market\/cases\$\{query\}`,\s*null,\s*false\)/)
  assert.match(api, /request\('GET',\s*`\/api\/mall\/products\$\{query\}`,\s*null,\s*false\)/)
})

test('api wrapper uses the public CloudRun HTTPS endpoint', () => {
  assert.match(api, /wx\.request\(/)
  assert.match(api, /https:\/\/esplink-backend-273004-6-1320622889\.sh\.run\.tcloudbase\.com/)
  assert.doesNotMatch(api, /wx\.cloud\.callContainer\(/)
})
