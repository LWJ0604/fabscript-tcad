import { chromium } from 'playwright'
import { examples } from '../src/examples.js'
import { parseDeck } from '../src/deck.js'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
page.setDefaultTimeout(5000)
try {
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:3000')
  await page.evaluate(() => document.fonts.ready)
  for (const [i, ex] of examples.entries()) {
    await page.locator('.examples').click()
    await page.locator('.library button').nth(i).click()
    const d = parseDeck(ex.code)
    assert.equal(await page.locator('h1').innerText(), ex.name)
    assert.equal(await page.locator('.stage').count(), d.steps.length)
    assert.equal(await page.locator('.subhead strong').innerText(), d.steps[ex.selected].title)
    assert.equal(await page.locator('.memory.warn').count(), 0)
    assert.ok((await page.locator('.paramsbody input,.paramsbody select').count()) > 0)
  }
  await page.locator('.flowhead .link').click()
  await page.locator('.atlas-grid button').filter({ hasText: '화학 기계 연마' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'SVG 저장' }).click(),
  ])
  assert.equal(download.suggestedFilename(), 'plane.svg')
  await page.keyboard.press('Escape')
  for (const width of [1920, 1440, 1366, 1210, 1024, 900, 720, 390, 360]) {
    await page.setViewportSize({ width, height: width > 1024 ? 900 : 768 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      'overflow ' + width
    )
  }
  assert.deepEqual(errors, [])
  console.log('All 22 presets and SVG download passed. No horizontal page overflow in 9 viewports.')
} finally {
  await browser.close()
}
