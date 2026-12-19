import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
const p = await b.newPage()
p.on('pageerror', console.error)
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text())
})
await p.goto('http://127.0.0.1:3000/')
await p.evaluate(() => document.fonts.ready)
for (const [width, height] of [
  [1440, 900],
  [1280, 768],
  [390, 844],
]) {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(250)
  await p.screenshot({ path: 'release/look' + width + '.png', fullPage: true })
}
await b.close()
