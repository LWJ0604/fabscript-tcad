import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { examples } from '../src/examples.js'
import { catalog } from '../src/catalog.js'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  permissions: ['clipboard-write', 'clipboard-read'],
})
const page = await context.newPage()
const errors = []
page.setDefaultTimeout(3500)
page.on('pageerror', (err) => {
  errors.push(err)
  console.error(err.message)
})
const by = (name) => page.getByRole('button', { name, exact: true })
const label = (name) => page.getByLabel(name, { exact: true })
const click = async (name) => by(name).click()
const stages = page.locator('.stage')
const getCode = async () => {
  await click('복사')
  const text = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')
  return text
}
const source = async () =>
  page
    .locator('.cm-line')
    .allTextContents()
    .then((lines) => lines.join('\n'))
const log = console.log
try {
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:3000')
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await stages.count(), 6)
  await label('식각 깊이').fill('0.65')
  assert.match(await source(), /thickness=0.65 angle=88/)
  await click('습식 (Wet)')
  assert.match(await source(), /etch wet material=silicon thickness=0.65\n/)
  assert.equal(await label('측벽 각도').count(), 0)
  await click('건식 (Dry)')
  assert.equal(await label('측벽 각도').inputValue(), '90')
  await label('식각 재료').selectOption('oxide')
  assert.match(await source(), /etch dry angle=90 material=oxide/)
  await click('초기화')
  assert.equal(await label('측벽 각도').inputValue(), '88')
  assert.equal(await getCode(), examples[0].code)
  log('Toolbar changes, wet/dry, reset, clipboard OK')
  await stages.first().click()
  await label('격자 해상도').fill('0.001')
  await page.locator('.memory.warn').click()
  assert.match(await page.locator('.warnings').innerText(), /500 MB/)
  await click('권장 격자 적용')
  assert.equal(await page.locator('.memory.warn').count(), 0)
  await page.locator('.memory').click()
  await click('기판 설정 보기')
  await click('초기화')
  await page.locator('.cm-line').filter({ hasText: 'deposit conformal' }).click()
  assert.equal(await label('증착 두께').inputValue(), '0.12')
  await page.locator('.cm-content').press('Control+a')
  const paste =
    'go victoryprocess\ninit material=silicon from=0 to=1 depth=2 gasheight=1 resolution=0.02 flow.dim=2d_xz\ndeposit conformal material=oxide thickness=0.3\netch wet material=oxide thickness=0.2\nexport structure=test.str\nquit\n'
  await page.evaluate((t) => navigator.clipboard.writeText(t), paste)
  await page.keyboard.press('Control+v')
  await page.waitForTimeout(150)
  assert.equal(await stages.count(), 4)
  await stages.nth(2).click()
  assert.equal(await label('식각 깊이').inputValue(), '0.2')
  await label('식각 깊이').fill('0.15')
  await click('실행 취소')
  assert.equal(await label('식각 깊이').inputValue(), '0.2')
  await click('다시 실행')
  await stages.nth(2).click()
  assert.equal(await label('식각 깊이').inputValue(), '0.15')
  const [dl] = await Promise.all([page.waitForEvent('download'), click('.in 저장')])
  assert.equal(await readFile(await dl.path(), 'utf8'), paste.replace('0.2\nexport', '0.15\nexport'))
  log('Memory warning, paste, selection, undo/redo and export OK')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'hello.in', mimeType: 'text/plain', buffer: Buffer.from(paste) })
  assert.equal(await page.locator('h1').innerText(), 'hello')
  await click('예제 불러오기')
  assert.equal(await page.locator('.library button').count(), examples.length)
  await page.locator('.library button').filter({ hasText: 'CMP' }).click()
  assert.equal(await stages.count(), 8)
  await page.locator('.flowhead .link').click()
  assert.equal(await page.locator('.atlas-grid button').count(), catalog.length)
  await page.screenshot({ path: 'release/add.png' })
  await page.locator('.atlas-grid button').filter({ hasText: '잉곳' }).click()
  await page.locator('dialog .primary').click()
  assert.equal(await stages.count(), 9)
  assert.match(await page.locator('.params').innerText(), /그림 전용/)
  await click('단계 삭제')
  await click('삭제')
  assert.equal(await stages.count(), 8)
  await page.locator('.flowhead .link').click()
  await page.locator('.atlas-grid button').filter({ hasText: '건식 식각' }).click()
  await page.locator('dialog .primary').click()
  assert.equal(await label('측벽 각도').inputValue(), '88')
  log('File import, CMP example, catalog, annotations, step addition/removal OK')
  await click('다크 모드')
  await click('편집기 확대')
  await click('편집기 축소')
  await label('공정 요청').fill('트렌치 600 nm 85°')
  await click('코드 생성')
  await label('제공업체').selectOption('offline')
  await click('설정 적용 후 생성')
  assert.match(await page.locator('pre.preview').innerText(), /thickness=0.6 angle=85/)
  await click('편집기에 적용')
  await click('교체하기')
  assert.equal(await label('측벽 각도').inputValue(), '85')
  log('Theme, maximize and offline generation OK')
  if (!process.env.APP_URL) {
    let sent
    await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
      const req = route.request()
      sent = [req.headers().authorization, req.postDataJSON()]
      await route.fulfill({ json: { choices: [{ message: { content: examples[6].code } }] } })
    })
    await click('API 설정')
    await label('제공업체').selectOption('openai')
    await label('API 키').fill('test-token')
    await click('설정 적용')
    await click('코드 첨부')
    await label('공정 요청').fill('습식 산화')
    await click('코드 생성')
    await page.locator('pre.preview').waitFor()
    assert.equal(sent[0], 'Bearer test-token')
    assert.ok(sent[1].messages[1].content.includes('angle=85'))
    assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes('test-token')), false)
    await click('편집기에 적용')
    await click('교체하기')
    assert.match(await page.locator('.stage').nth(1).innerText(), /습식 산화/)
    log('Mocked provider request, attachment + result OK')
  }
  assert.equal(errors.length, 0)
} catch (err) {
  console.error((await page.locator('body').innerText()).slice(-1100))
  await page.screenshot({ path: 'release/failed.png' })
  throw err
} finally {
  await browser.close()
}
