const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { utils } = require('@electerm/ssh2')
const { Store } = require('../electron/store.cjs')
const { KnownHosts, fingerprint } = require('../electron/known-hosts.cjs')
const { Sessions } = require('../electron/sessions.cjs')
const { nativeProbe } = require('./native-probe.cjs')
const key = () =>
  utils
    .parseKey(
      crypto
        .generateKeyPairSync('rsa', { modulusLength: 2048 })
        .privateKey.export({ type: 'pkcs1', format: 'pem' })
    )
    .getPublicSSH()

test('explicit replacement updates plain and hashed records for just that endpoint and survives reload', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quayterm-trust-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const store = new Store(dir),
    known = new KnownHosts(store)
  const old = key(),
    next = key()
  const first = known.trust('localhost', 22, old)
  const salt = crypto.randomBytes(20)
  const hashed =
    '|1|' +
    salt.toString('base64') +
    '|' +
    crypto.createHmac('sha1', salt).update('localhost').digest('base64')
  known.import(`${hashed} ${first.algorithm} ${old.toString('base64')}`)
  const other = known.trust('localhost', 2222, old)
  const unrelated = known.trust('another.invalid', 22, old)
  const before = structuredClone(known.list())
  assert.throws(() => known.trust('localhost', 22, next), /指纹已改变/)
  assert.throws(() => known.replace('localhost', 22, next, ['outdated']), /已更新/)
  assert.deepEqual(known.list(), before)
  const entry = known.replace('localhost', 22, next, [fingerprint(old)])
  assert.equal(entry.fingerprint, fingerprint(next))
  assert.deepEqual(
    known.list().map((h) => h.id),
    [other.id, unrelated.id, entry.id]
  )
  assert.equal(new KnownHosts(new Store(dir)).check('localhost', 22, next).state, 'trusted')
  assert.equal(known.check('localhost', 22, old).state, 'changed')
  assert.equal(known.replace('localhost', 22, next, [fingerprint(old)]).id, entry.id)
})

test('failed persistence or a concurrent trust edit cannot silently overwrite the saved key', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quayterm-trust-error-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const store = new Store(dir),
    known = new KnownHosts(store)
  const old = key(),
    next = key(),
    third = key()
  known.trust('localhost', 22, old)
  const before = fs.readFileSync(store.file, 'utf8')
  const save = store.save
  store.save = () => {
    throw new Error('fixture write failure')
  }
  assert.throws(() => known.replace('localhost', 22, next, [fingerprint(old)]), /write failure/)
  assert.equal(known.check('localhost', 22, old).state, 'trusted')
  assert.equal(fs.readFileSync(store.file, 'utf8'), before)
  store.save = save
  known.replace('localhost', 22, third, [fingerprint(old)])
  assert.throws(() => known.replace('localhost', 22, next, [fingerprint(old)]), /已更新/)
  assert.equal(known.check('localhost', 22, third).state, 'trusted')
})

test('connection recency records successful authentication only, preserves metadata edits and reloads', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quayterm-recency-'))
  const probe = await nativeProbe()
  const store = new Store(dir),
    sessions = new Sessions(store, new KnownHosts(store))
  t.after(async () => {
    sessions.closeAll()
    await probe.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const host = store.upsert({
    name: 'test',
    address: '127.0.0.1',
    port: probe.port,
    username: 'tester',
    password: 'native-fixture-not-a-secret',
    rememberPassword: false
  })
  const events = []
  sessions.on('event', (event) => {
    events.push(event)
    if (event.type === 'host-verification') sessions.respond(event.challengeId, true)
  })
  async function connect(password, state) {
    const id = crypto.randomUUID()
    const done = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        sessions.off('event', listen)
        reject(new Error('connection timeout'))
      }, 10000)
      function listen(event) {
        if (event.id === id && event.type === 'session-status' && ['ready', 'error'].includes(event.state)) {
          clearTimeout(timer)
          sessions.off('event', listen)
          try {
            assert.equal(event.state, state)
            resolve()
          } catch (error) {
            reject(error)
          }
        }
      }
      sessions.on('event', listen)
    })
    sessions.start({ id, hostId: host.id, password, sftpOnly: true })
    await done
    sessions.close(id)
  }
  await connect('wrong-fixture-password', 'error')
  assert.equal(store.get(host.id).lastConnectedAt, 0)
  assert.equal(events.filter((e) => e.type === 'host-connected').length, 0)
  await connect(undefined, 'ready')
  const stamp = store.get(host.id).lastConnectedAt
  assert.ok(stamp > 0)
  assert.equal(events.filter((e) => e.type === 'host-connected').length, 1)
  assert.equal(events.find((e) => e.type === 'host-connected').host.secret, undefined)
  store.upsert({ ...store.list()[0], note: 'metadata', lastConnectedAt: 1 })
  assert.equal(new Store(dir).get(host.id).lastConnectedAt, stamp)
  await connect('wrong-fixture-password', 'error')
  assert.equal(store.get(host.id).lastConnectedAt, stamp)
})
