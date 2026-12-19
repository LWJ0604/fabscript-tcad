import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { catalog } from '../src/catalog.js'
import { examples } from '../src/examples.js'
const folder = 'release/FabScript-Kit'
await mkdir(folder + '/SVG', { recursive: true })
await mkdir(folder + '/Examples', { recursive: true })
for (const ex of examples) await writeFile(folder + '/Examples/' + ex.id + '.in', ex.code)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(process.env.APP_URL || 'http://127.0.0.1:3000/')
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(250)
await page.screenshot({ path: 'release/FabScript.png' })
await page.locator('.flowhead .link').click()
const cards = await page.locator('.atlas-grid button').evaluateAll((els) =>
  els.map((el) => {
    const graphic = el.querySelector('svg').cloneNode(true)
    graphic.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    graphic.setAttribute('width', '600')
    graphic.setAttribute('height', '400')
    return graphic.outerHTML
  })
)
assert.equal(cards.length, catalog.length)
for (const [i, svg] of cards.entries())
  await writeFile(
    folder + '/SVG/' + String(i + 1).padStart(2, '0') + '-' + catalog[i].icon + '.svg',
    svg
  )
const brand = await page.locator('.brand').innerHTML()
await page.setViewportSize({ width: 1200, height: 1500 })
const cols = catalog
  .map(
    (c, i) =>
      `<div class="cell"><div class="label">${String(i + 1).padStart(2, '0')}</div>${cards[i]}<b>${c.title}</b><span>${c.en}</span></div>`
  )
  .join('')
const css = `body{background:#f4f7fc;font-family:Inter,Pretendard,sans-serif;color:#152343;padding:40px 46px}#top{display:flex;justify-content:space-between;align-items:center;margin:0 0 30px}#top b{font-size:30px;letter-spacing:-1px}#top .brand{font-size:26px}#top span{font-size:16px;color:#526585;font-weight:530;margin-left:13px}#list{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}.cell{border:1px solid #e2e7f2;border-radius:14px;background:white;display:flex;align-items:center;justify-content:center;flex-direction:column;position:relative;height:176px;gap:3px}.cell svg{width:137px;height:91px;margin:0 0 3px;filter:drop-shadow(0 3px 4px #27437520)}.cell b{font-weight:670;font-size:18px;letter-spacing:-.35px}.cell span{font-size:13px;color:#5b7191}.label{position:absolute;left:14px;top:12px;font-size:12px;color:#8193b1;font-weight:630}#foot{display:flex;justify-content:space-between;font-size:13px;color:#657895;margin-top:20px}`
const poster = await browser.newPage()
await poster.setViewportSize({ width: 1200, height: 1480 })
const ttf = await page.evaluate(
  () => document.querySelector('style').textContent.split('*{box-sizing')[0]
)
await poster.setContent(
  `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><style>${ttf}*{box-sizing:border-box}body{margin:0}.brand{display:flex;align-items:center;gap:10px;font-weight:750;letter-spacing:-1px}${css}</style><body><div id="top"><div><b>반도체 공정 도감</b><span>35개 공정 및 덱 기호</span></div><div class="brand">${brand}</div></div><div id="list">${cols}</div><div id="foot"><span>공정 원리를 나타내는 개략도입니다. 실제 단면 형상과 크기는 공정 조건에 따라 달라집니다.</span><span>FabScript   /   Victory Process</span></div></body></html>`
)
await poster.evaluate(() => document.fonts.ready)
await poster.locator('body').screenshot({ path: folder + '/Process-Atlas.png' })
await browser.close()

import { dimensions, defaultsFor, experiments, zipCases } from '../src/experiments.js'
import { parseDeck } from '../src/deck.js'
const oxide = examples.find((e) => e.id === 'thermal_dry')
const dims = dimensions(parseDeck(oxide.code))
const factors = dims.filter((d) => d.s.cmd === 'diffuse')
const rows = factors.map((d) => ({ id: d.id, values: defaultsFor(d) }))
const trials = experiments(oxide.code, dims, rows, 1, 'oxidation')
assert.equal(trials.length, 18)
await writeFile(
  folder + '/Oxidation-DOE.zip',
  zipCases(
    trials,
    factors.map((d) => d.label),
    {}
  )
)
