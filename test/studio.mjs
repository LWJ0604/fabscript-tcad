import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { examples } from '../src/examples.js'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e)
  console.error(e.message)
})
const app = process.env.APP_URL || 'http://127.0.0.1:3000'
page.setDefaultTimeout(5000)
const by = (name) => page.getByRole('button', { name, exact: true })
const label = (name) => page.getByLabel(name, { exact: true })
const click = async (name) => by(name).click()
const stage = (n) => page.locator('.stage').nth(n)
const chart = async () =>
  page
    .locator('.cross canvas')
    .first()
    .evaluate((el) => el.toDataURL())
const deck = async () => {
  const [d] = await Promise.all([page.waitForEvent('download'), click('.in 저장')])
  return readFile(await d.path(), 'utf8')
}
const open = async (code) => {
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'vp.in', mimeType: 'text/plain', buffer: Buffer.from(code) })
}
const shot = (name) => page.screenshot({ path: 'release/' + name + '.png' })
try {
  await page.goto(app)
  await page.evaluate(() => document.fonts.ready)
  const initial = await chart()
  await label('식각 깊이').fill('0.74')
  await page.waitForTimeout(120)
  const deeper = await chart()
  assert.ok(initial !== deeper)
  assert.match(await deck(), /0.74 angle/)
  await stage(3).dragTo(stage(2))
  assert.match(await stage(2).innerText(), /건식 식각/)
  const moved = await deck()
  assert.ok(moved.indexOf('0.74 angle') < moved.indexOf('# Pattern opening'))
  assert.ok((await chart()) !== deeper)
  await stage(2).dragTo(stage(3))
  await page.waitForTimeout(140)
  assert.ok((await chart()) === deeper)
  await click('단계 비활성화')
  assert.match(await deck(), /# @off etch dry material=silicon/)
  assert.ok((await chart()) !== deeper)
  await click('단계 활성화')
  await click('단면 비교 및 확대')
  assert.equal(await page.locator('dialog canvas').count(), 2)
  await page.waitForTimeout(120)
  await shot('compare')
  await click('닫기')
  await click('팔레트')
  await label('공정 팔레트 분류').selectOption('증착·배선')
  await page.locator('.palette button').filter({ hasText: '질화막 증착' }).dragTo(stage(4))
  assert.equal(await page.locator('.stage').count(), 7)
  assert.match(await deck(), /deposit conformal material=nitride/)
  await click('단계 복제')
  assert.equal(await page.locator('.stage').count(), 8)
  await click('실행 취소')
  assert.equal(await page.locator('.stage').count(), 7)
  await click('팔레트')
  console.log('Live plot and deck update from drag, deactivation, palette, edits and undo OK')
  await open(examples[5].code)
  await stage(1).click()
  await click('실험 설계')
  await click('변수 추가')
  await click('변수 추가')
  assert.equal(await page.locator('tbody tr').count(), 18)
  await label('vp_001 진행 상태').selectOption('완료')
  await label('vp_001 결과 메모').fill('25nm')
  await shot('sweep')
  const [zip] = await Promise.all([page.waitForEvent('download'), click('덱 + 조건표 ZIP 저장')])
  const files = unzipSync(new Uint8Array(await readFile(await zip.path())))
  assert.equal(Object.keys(files).length, 19)
  assert.match(strFromU8(files['conditions.csv']), /25nm/)
  await click('닫기')
  await click('실험 설계')
  assert.equal(await label('vp_001 결과 메모').inputValue(), '25nm')
  await click('닫기')
  console.log('DOE 18 independent conditions, notes and ZIP download OK')
  await open(examples[0].code.replace('0.02', '0.001'))
  await click('메모리 최적화')
  await click('절약 · 250 MB')
  await page.locator('.records').first().locator('summary').click()
  await label('실제 최대 MB').fill('30000')
  await click('기록 추가')
  await shot('budget')
  await click('최적화 적용')
  assert.ok(+(await page.locator('.memory b').innerText()).split(' ')[0] <= 250)
  assert.match(await deck(), /# @fab-grid/)
  console.log('Memory optimization and measured correction OK')
  await open(examples[0].code.replace('deposit conformal', 'depost conformal'))
  await page.locator('.validate').click()
  await page.locator('textarea').fill('Error at line 9: unknown keyword')
  await by('9행').first().click()
  assert.ok((await page.locator('.flagged').count()) >= 1)
  await page.locator('.validate').click()
  await click('자동 수정안 1건')
  await click('수정안 적용')
  assert.match(await deck(), /deposit conformal/)
  await page.locator('.validate').click()
  await click('AI 수정용 API 설정')
  await label('API 키').fill('fixture')
  await click('설정 적용')
  await page.locator('textarea').fill('Error at line 15: invalid angle')
  let sent = false
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    const data = route.request().postDataJSON().messages[1].content
    sent = data.includes('invalid angle') && data.includes('angle=88')
    await route.fulfill({
      json: { choices: [{ message: { content: examples[0].code.replace('angle=88', 'angle=86') } }] },
    })
  })
  await click('AI 수정 요청')
  await page.locator('.diff').waitFor()
  assert.ok(sent)
  await shot('repair')
  await click('수정안 적용')
  assert.match(await deck(), /angle=86/)
  assert.equal(errors.length, 0)
  console.log('Log jump, diagnostics, local and mocked AI repairs OK')
} catch (err) {
  await shot('problem')
  console.error((await page.locator('body').innerText()).slice(-800))
  throw err
} finally {
  await browser.close()
}
