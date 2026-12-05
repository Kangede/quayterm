const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')
function load(file) {
  const filename = path.resolve(__dirname, '../src/lib/' + file + '.ts')
  const loaded = new Module(filename, module)
  loaded._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText,
    filename
  )
  return loaded.exports
}
const { compareFiles } = load('file-sort')
const { recentHosts } = load('hosts')
test('all file columns sort both ways with directories first and numeric names', () => {
  const entries = [
    { name: 'item10.txt', size: 1, modified: 30 },
    { name: 'item2.log', size: 3, modified: 10 },
    { name: 'item1.md', size: 2, modified: 20 },
    { name: 'folder', isDirectory: true, size: 0, modified: 0 }
  ].map((e) => ({ isDirectory: false, ...e, path: '/' + e.name }))
  const expected = {
    name: ['item1.md', 'item2.log', 'item10.txt'],
    date: ['item2.log', 'item1.md', 'item10.txt'],
    size: ['item10.txt', 'item1.md', 'item2.log'],
    type: ['item2.log', 'item1.md', 'item10.txt']
  }
  for (const [sort, order] of Object.entries(expected)) {
    assert.deepEqual(
      [...entries].sort(compareFiles(sort, 'asc')).map((e) => e.name),
      ['folder', ...order]
    )
    assert.deepEqual(
      [...entries].sort(compareFiles(sort, 'desc')).map((e) => e.name),
      ['folder', ...order.toReversed()]
    )
  }
})
test('recent hosts sorts newest successful connection first without mutating inputs; legacy and ties are deterministic', () => {
  const hosts = [
    { id: 'a', name: 'A', createdAt: 10, lastConnectedAt: 100 },
    { id: 'b', name: 'B', createdAt: 20, lastConnectedAt: 300 },
    { id: 'c', name: 'C', createdAt: 30, lastConnectedAt: 200 },
    { id: 'd', name: 'D', createdAt: 40 },
    { id: 'e', name: 'E', createdAt: 50, lastConnectedAt: 0 }
  ]
  assert.deepEqual(
    recentHosts(hosts).map((h) => h.id),
    ['b', 'c', 'a', 'e', 'd']
  )
  assert.deepEqual(
    hosts.map((h) => h.id),
    ['a', 'b', 'c', 'd', 'e']
  )
})
