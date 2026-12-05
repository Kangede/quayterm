const { test, expect, _electron: electron } = require('@playwright/test')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { nativeProbe } = require('./native-probe.cjs')
let app, page, directory, local, hosts, probes, errors
const extraFiles = {
  '/native/folder/child.txt': 'child',
  '/native/item1.md': 'aa',
  '/native/item2.log': 'bbb',
  '/native/item10.txt': 'a'
}
test.beforeEach(async () => {
  errors = []
  probes = [await nativeProbe({ extraFiles }), await nativeProbe({ extraFiles })]
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'quayterm-sftp-iteration-'))
  local = path.join(directory, 'files')
  fs.mkdirSync(local)
  fs.mkdirSync(path.join(local, 'folder'))
  for (const [name, size, stamp] of [
    ['item1.md', 2, 20],
    ['item2.log', 3, 10],
    ['item10.txt', 1, 30]
  ]) {
    const file = path.join(local, name)
    fs.writeFileSync(file, 'x'.repeat(size))
    fs.utimesSync(file, new Date(stamp * 1000), new Date(stamp * 1000))
  }
  const executable = process.env.QUAYTERM_TEST_EXECUTABLE
  app = await electron.launch({
    chromiumSandbox: Boolean(executable),
    ...(executable ? { executablePath: path.resolve(executable) } : {}),
    args: executable
      ? []
      : [path.resolve(__dirname, '..'), ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: { ...process.env, QUAYTERM_DATA_DIR: directory }
  })
  page = await app.firstWindow()
  page.on('pageerror', (error) => errors.push(error.message))
  if (executable) {
    expect(await app.evaluate(({ app }) => app.isPackaged)).toBe(true)
    expect(await app.evaluate(({ app }) => app.commandLine.hasSwitch('no-sandbox'))).toBe(false)
  }
  await page.getByRole('button', { name: '远程主机', exact: true }).waitFor()
  hosts = []
  for (const [i, name] of ['Alpha', 'Beta'].entries())
    hosts.push(
      await page.evaluate((host) => window.quay.invoke('hostSave', host), {
        name,
        address: '127.0.0.1',
        port: probes[i].port,
        username: 'tester',
        password: 'native-fixture-not-a-secret',
        rememberPassword: false
      })
    )
  await page.reload()
  await expect(page.locator('.host-card')).toHaveCount(2)
})
test.afterEach(async ({}, info) => {
  if (page && info.status !== info.expectedStatus)
    await page.screenshot({ path: info.outputPath('sftp-iteration-failed.png') }).catch(() => {})
  if (app) {
    await app.evaluate(({ app }) => app.exit()).catch(() => {})
    await app.close().catch(() => {})
  }
  for (const probe of probes || []) await probe.close()
  if (directory) fs.rmSync(directory, { recursive: true, force: true })
  expect(errors).toEqual([])
})
async function trust(index = 0, changed = false) {
  const modal = page
    .getByRole('dialog')
    .filter({ hasText: changed ? 'SSH 主机指纹已改变' : '确认 SSH 主机指纹' })
  await expect(modal).toContainText(probes[index].fingerprint)
  await modal.getByRole('button', { name: changed ? '替换指纹并连接' : '信任并连接', exact: true }).click()
  await expect(modal).toHaveCount(0)
}
async function terminal(index, first = true) {
  await page.getByRole('button', { name: '主机', exact: true }).click()
  await page.getByTestId(`host-${hosts[index].id}`).dblclick()
  if (first) await trust(index)
  await expect(page.locator('.terminal-pane.focused .xterm-rows')).toContainText('Native SSH ready')
}
async function sftp() {
  await page.getByRole('button', { name: 'SFTP', exact: true }).click()
  return page.locator('.sftp-screen')
}
async function choose(screen, side, name, first = true) {
  const pane = screen.locator('.file-pane').nth(side)
  if (await pane.locator('.endpoint-label').count()) await pane.locator('.endpoint-label').click()
  else await pane.getByRole('button', { name: '选择主机', exact: true }).click()
  await screen.locator('.endpoint-host').filter({ hasText: name }).click()
  if (first) await trust(name === 'Alpha' ? 0 : 1)
  return screen.locator('.file-pane').nth(side)
}
async function localPane() {
  const screen = await sftp()
  const pane = screen.locator('.file-pane').first()
  await pane.getByRole('textbox', { name: '文件路径', exact: true }).fill(local)
  await pane.getByRole('textbox', { name: '文件路径', exact: true }).press('Enter')
  await expect(pane.locator('.file-row[data-path$="item1.md"]')).toBeVisible()
  return pane
}
async function installDelays() {
  await app.evaluate(({ app }) => {
    const { Files } = process
      .getBuiltinModule('node:module')
      .createRequire(app.getAppPath() + '/package.json')('./electron/files.cjs')
    const original = Files.prototype.list
    global.__heldPaths = []
    global.__pendingLists = []
    Files.prototype.list = async function (endpoint, requested) {
      const outcome = await original.call(this, endpoint, requested).then(
        (value) => ({ value }),
        (error) => ({ error })
      )
      if (endpoint !== 'local' && global.__heldPaths.includes(requested ?? '<home>'))
        await new Promise((resolve) => global.__pendingLists.push({ path: requested ?? '<home>', resolve }))
      if (outcome.error) throw outcome.error
      return outcome.value
    }
  })
}
async function hold(paths) {
  await app.evaluate((_, paths) => {
    global.__heldPaths = paths
  }, paths)
}
async function release(requested) {
  await expect
    .poll(() => app.evaluate((_, p) => global.__pendingLists.some((item) => item.path === p), requested))
    .toBe(true)
  await app.evaluate((_, p) => {
    const index = global.__pendingLists.findIndex((item) => item.path === p)
    global.__pendingLists.splice(index, 1)[0].resolve()
  }, requested)
}

test('SFTP loading dims only its pane through initial load, navigation, refresh, failure and stale responses', async () => {
  await installDelays()
  await hold(['<home>'])
  const screen = await sftp()
  const pane = await choose(screen, 1, 'Alpha')
  const spinner = pane.getByRole('status', { name: '正在加载文件列表', exact: true })
  await expect(spinner).toBeVisible()
  await expect(screen.locator('.file-pane').first().getByRole('status')).toHaveCount(0)
  expect(await spinner.evaluate((el) => getComputedStyle(el).backgroundColor)).toMatch(/0\.18/)
  await page.screenshot({ path: test.info().outputPath('loading-initial.png') })
  await release('<home>')
  await expect(spinner).toHaveCount(0)
  await hold(['/native/folder'])
  await pane.locator('.file-row[data-path$="folder"]').dblclick()
  await expect(spinner).toBeVisible()
  await expect(pane.locator('.file-rows')).toHaveAttribute('inert', '')
  await release('/native/folder')
  await expect(spinner).toHaveCount(0)
  await expect(pane.locator('.file-row[data-path$="child.txt"]')).toBeVisible()
  await pane.getByRole('button', { name: '刷新文件', exact: true }).click()
  await expect(spinner).toBeVisible()
  await release('/native/folder')
  await expect(spinner).toHaveCount(0)
  // An older result must neither replace the new path nor clear its loading state.
  await hold(['/native', '/missing'])
  const field = pane.getByRole('textbox', { name: '文件路径', exact: true })
  await field.fill('/native')
  await field.press('Enter')
  await expect(spinner).toBeVisible()
  await field.fill('/missing')
  await field.press('Enter')
  await release('/native')
  await expect(spinner).toBeVisible()
  await expect(pane.locator('.file-row[data-path$="child.txt"]')).toHaveCount(1)
  await release('/missing')
  await expect(spinner).toHaveCount(0)
  await expect(pane.locator('.file-error')).toBeVisible()
  await hold([])
  await field.fill('/native')
  await field.press('Enter')
  await expect(pane.locator('.file-row[data-path$="folder"]')).toBeVisible()
  await expect(pane.locator('.file-error')).toHaveCount(0)
})

test('two connected SFTP panes resize by pointer and keyboard without reconnecting or losing their paths', async () => {
  const screen = await sftp()
  const left = await choose(screen, 0, 'Alpha')
  await expect(left.locator('.file-row[data-path$="folder"]')).toBeVisible()
  const right = await choose(screen, 1, 'Beta')
  await expect(right.locator('.file-row[data-path$="folder"]')).toBeVisible()
  await left.locator('.file-row[data-path$="folder"]').dblclick()
  await expect(left.getByRole('textbox', { name: '文件路径', exact: true })).toHaveValue('/native/folder')
  const divider = screen.getByRole('separator', { name: '调整 SFTP 面板宽度', exact: true })
  const before = await left.boundingBox(),
    rect = await divider.boundingBox()
  await page.mouse.move(rect.x + rect.width / 2, rect.y + 160)
  await page.mouse.down()
  await page.mouse.move(rect.x + 160, rect.y + 160, { steps: 12 })
  await page.mouse.up()
  expect((await left.boundingBox()).width).toBeGreaterThan(before.width + 140)
  await expect(left.getByRole('textbox', { name: '文件路径', exact: true })).toHaveValue('/native/folder')
  await expect(right.getByRole('textbox', { name: '文件路径', exact: true })).toHaveValue('/native')
  const width = (await left.boundingBox()).width
  await page.getByRole('button', { name: '主机', exact: true }).click()
  await sftp()
  expect(Math.abs((await left.boundingBox()).width - width)).toBeLessThan(2)
  await divider.press('Home')
  await expect(divider).toHaveAttribute('aria-valuenow', '20')
  await divider.press('End')
  await expect(divider).toHaveAttribute('aria-valuenow', '80')
  await divider.press('Enter')
  await expect(divider).toHaveAttribute('aria-valuenow', '50')
  expect(probes.map((p) => p.authentications.length)).toEqual([1, 1])
  expect(await screen.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('tree expansion shows loading and switching endpoints discards the pending directory response', async () => {
  await terminal(0)
  const side = page.locator('.terminal-files')
  await expect(side.locator('.file-row[data-path$="folder"]')).toBeVisible()
  await installDelays()
  await hold(['/native/folder'])
  await side.getByRole('button', { name: '展开 folder', exact: true }).click()
  await expect(side.getByRole('status', { name: '正在加载文件列表', exact: true })).toBeVisible()
  await release('/native/folder')
  await expect(side.getByRole('status')).toHaveCount(0)
  await expect(side.locator('.file-row[data-path$="child.txt"]')).toBeVisible()
  const screen = await sftp()
  const pane = await choose(screen, 1, 'Alpha', false)
  await expect(pane.locator('.file-row[data-path$="folder"]')).toBeVisible()
  await pane.locator('.file-row[data-path$="folder"]').dblclick()
  await expect(pane.getByRole('status')).toBeVisible()
  await pane.locator('.endpoint-label').click()
  await screen.locator('.endpoint-picker').getByRole('button', { name: '本地', exact: true }).click()
  await expect(pane.locator('.endpoint-label')).toHaveText('本地')
  const field = pane.getByRole('textbox', { name: '文件路径', exact: true })
  await field.fill(local)
  await field.press('Enter')
  await expect(pane.locator('.file-row[data-path$="item1.md"]')).toBeVisible()
  await release('/native/folder')
  await expect(pane.getByRole('status')).toHaveCount(0)
  await expect(field).toHaveValue(fs.realpathSync.native(local))
  await expect(pane.locator('.file-row[data-path$="child.txt"]')).toHaveCount(0)
})

test('file column widths drag independently, align with contents and retain both directions of sorting', async () => {
  const pane = await localPane()
  const row = pane.locator('.file-row[data-path$="item1.md"]')
  const columns = pane.locator('.file-column')
  const sizes = () => columns.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
  const before = await sizes()
  const grip = pane.getByRole('separator', { name: '调整名称列宽', exact: true })
  const rect = await grip.boundingBox()
  await page.mouse.move(rect.x + 3, rect.y + rect.height / 2)
  await page.mouse.down()
  await page.mouse.move(rect.x + 93, rect.y + rect.height / 2, { steps: 10 })
  await page.mouse.up()
  const after = await sizes()
  expect(after[0] - before[0]).toBeGreaterThan(85)
  expect(after.slice(1)).toEqual(before.slice(1))
  await expect(columns.first()).toHaveAttribute('aria-sort', 'ascending')
  for (const name of ['修改日期', '大小', '类型']) {
    const resize = pane.getByRole('separator', { name: `调整${name}列宽`, exact: true })
    await resize.press('ArrowRight')
  }
  const alignment = await row.evaluate((el) => {
    const headers = Array.from(el.closest('.file-table').querySelectorAll('.file-column'))
    return Array.from(el.children).map((cell, i) =>
      Math.abs(cell.getBoundingClientRect().x - headers[i].getBoundingClientRect().x)
    )
  })
  expect(alignment.every((x) => x < 1)).toBe(true)
  const widths = await sizes()
  await pane.getByRole('button', { name: '刷新文件', exact: true }).click()
  await expect(pane.getByRole('status')).toHaveCount(0)
  expect(await sizes()).toEqual(widths)
  await pane.getByRole('button', { name: '名称', exact: true }).click()
  await expect(columns.first()).toHaveAttribute('aria-sort', 'descending')
  await pane.getByRole('button', { name: '名称', exact: true }).click()
  await expect(columns.first()).toHaveAttribute('aria-sort', 'ascending')
  const expected = {
    名称: ['item1.md', 'item2.log', 'item10.txt'],
    修改日期: ['item2.log', 'item1.md', 'item10.txt'],
    大小: ['item10.txt', 'item1.md', 'item2.log'],
    类型: ['item2.log', 'item1.md', 'item10.txt']
  }
  const names = () =>
    pane
      .locator('.file-row[data-path]')
      .evaluateAll((els) => els.map((el) => el.querySelector('.file-name [title]').textContent))
  for (const [name, order] of Object.entries(expected)) {
    if (name !== '名称') await pane.getByRole('button', { name, exact: true }).click()
    await expect.poll(names).toEqual(['folder', ...order])
    await pane.getByRole('button', { name, exact: true }).click()
    await expect.poll(names).toEqual(['folder', ...order.toReversed()])
  }
  await pane.locator('.file-row[data-path$="item10.txt"]').click()
  await pane.locator('.file-row[data-path$="item2.log"]').click({ modifiers: ['Shift'] })
  await expect(pane.locator('.file-row.selected')).toHaveCount(3)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(980, 720))
  await expect(pane.getByRole('columnheader', { name: /类型/ })).toHaveCount(1)
  expect(await pane.locator('.file-rows').evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: test.info().outputPath('resizable-columns.png') })
})

test('host lists and both SFTP pickers follow successful connection recency and retain it after reload', async () => {
  await terminal(0)
  await terminal(1)
  const checkHosts = async (expected) => {
    await page.getByRole('button', { name: '主机', exact: true }).click()
    await expect.poll(() => page.locator('.host-card strong').allTextContents()).toEqual(expected)
  }
  await checkHosts(['Beta', 'Alpha'])
  await terminal(0, false)
  await checkHosts(['Alpha', 'Beta'])
  // A failed newer attempt must not move Beta ahead of the successful Alpha.
  await page.evaluate(async (id) => {
    window.__failedRecency = false
    const off = window.quay.onEvent((event) => {
      if (
        event.id === 'failed-recency-attempt' &&
        event.type === 'session-status' &&
        event.state === 'error'
      ) {
        window.__failedRecency = true
        off()
      }
    })
    await window.quay.invoke('sessionStart', {
      id: 'failed-recency-attempt',
      hostId: id,
      password: 'wrong-fixture-password',
      sftpOnly: true
    })
  }, hosts[1].id)
  await expect.poll(() => page.evaluate(() => window.__failedRecency)).toBe(true)
  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.quay.invoke('bootstrap'))).hosts.find((h) => h.id === hosts[0].id)
          .lastConnectedAt >
        (await page.evaluate(() => window.quay.invoke('bootstrap'))).hosts.find((h) => h.id === hosts[1].id)
          .lastConnectedAt
    )
    .toBe(true)
  await page.reload()
  await expect.poll(() => page.locator('.host-card strong').allTextContents()).toEqual(['Alpha', 'Beta'])
  const screen = await sftp()
  await screen.locator('.file-pane').first().locator('.endpoint-label').click()
  await expect.poll(() => screen.locator('.endpoint-host b').allTextContents()).toEqual(['Alpha', 'Beta'])
  await screen.getByRole('button', { name: '返回文件列表', exact: true }).click()
  await screen.getByRole('button', { name: '选择主机', exact: true }).click()
  await expect.poll(() => screen.locator('.endpoint-host b').allTextContents()).toEqual(['Alpha', 'Beta'])
  await page.getByRole('button', { name: '主机', exact: true }).click()
  await page.getByRole('button', { name: '排序', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Z–a', exact: true }).click()
  await expect.poll(() => page.locator('.host-card strong').allTextContents()).toEqual(['Beta', 'Alpha'])
  await page.getByRole('button', { name: '排序', exact: true }).click()
  await page.getByRole('menuitem', { name: '最近连接优先', exact: true }).click()
  await expect.poll(() => page.locator('.host-card strong').allTextContents()).toEqual(['Alpha', 'Beta'])
})

test('changed SSH fingerprints show old and new values; cancel preserves trust and explicit replacement connects', async () => {
  await terminal(0)
  const old = probes[0].fingerprint,
    port = probes[0].port
  await probes[0].close()
  probes[0] = await nativeProbe({ extraFiles, port })
  const screen = await sftp()
  await screen.getByRole('button', { name: '选择主机', exact: true }).click()
  await screen.locator('.endpoint-host').filter({ hasText: 'Alpha' }).click()
  const dialog = page.getByRole('dialog').filter({ hasText: 'SSH 主机指纹已改变' })
  await expect(dialog).toContainText(old)
  await expect(dialog).toContainText(probes[0].fingerprint)
  expect(probes[0].authentications).toEqual([])
  // Wait for the opening motion before capturing the visible confirmation.
  await dialog.getByRole('button', { name: '取消连接', exact: true }).hover()
  await page.screenshot({ path: test.info().outputPath('changed-fingerprint.png'), animations: 'disabled' })
  await dialog.getByRole('button', { name: '取消连接', exact: true }).click()
  await expect(screen.locator('.file-pane').nth(1)).toContainText('连接不可用')
  expect((await page.evaluate(() => window.quay.invoke('knownList'))).map((h) => h.fingerprint)).toEqual([
    old
  ])
  await choose(screen, 1, 'Alpha', false)
  await trust(0, true)
  await expect(screen.locator('.file-pane').nth(1).locator('.file-row[data-path$="info.txt"]')).toBeVisible()
  expect(probes[0].authentications).toHaveLength(1)
  const known = await page.evaluate(() => window.quay.invoke('knownList'))
  expect(known.map((h) => h.fingerprint)).toEqual([probes[0].fingerprint])
  const disk = JSON.parse(fs.readFileSync(path.join(directory, 'quayterm.json'), 'utf8'))
  expect(disk.knownHosts.map((h) => h.fingerprint)).toEqual([probes[0].fingerprint])
  await terminal(0, false)
  expect(probes[0].authentications).toHaveLength(2)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
