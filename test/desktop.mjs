import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { chromium } from 'playwright'
import { examples } from '../src/examples.js'
import assert from 'node:assert/strict'
const server = createServer(async (req, res) => {
  let raw = ''
  for await (const chunk of req) raw += chunk
  const body = JSON.parse(raw)
  assert.equal(req.url, '/v1/chat/completions')
  assert.equal(body.model, 'test-model')
  assert.match(body.messages[0].content, /500 MB/)
  assert.match(body.messages[1].content, /건식 열산화/)
  assert.doesNotMatch(body.messages[1].content, /Current deck/)
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ choices: [{ message: { content: examples[5].code } }] }))
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const child = spawn('./release/FabScript-Linux-x64', ['--no-open'])
const [addr] = await once(child.stdout, 'data')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage()
  const errs = []
  page.on('pageerror', (err) => errs.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text())
  })
  page.setDefaultTimeout(5000)
  await page.goto(String(addr).trim())
  await page.getByRole('tab', { name: '사용법' }).click()
  await page.getByText('첫 공정 덱 만들기', { exact: true }).waitFor()
  await page.getByRole('tab', { name: '편집기' }).click()
  await page.getByRole('button', { name: 'API 설정' }).click()
  await page.getByLabel('제공업체').selectOption('local')
  await page
    .getByLabel('API 주소')
    .fill('http://127.0.0.1:' + server.address().port + '/v1/chat/completions')
  await page.getByLabel('모델 이름').fill('test-model')
  await page.getByRole('button', { name: '설정 적용' }).click()
  await page.getByLabel('공정 요청').fill('건식 열산화')
  await page.getByRole('button', { name: '코드 생성' }).click()
  await page.locator('pre.preview').waitFor()
  assert.match(await page.locator('pre.preview').innerText(), /diffuse dryo2/)
  await page.getByRole('button', { name: '편집기에 적용' }).click()
  await page.locator('.stage').nth(1).click()
  assert.equal(await page.getByLabel('온도', { exact: true }).inputValue(), '1050')
  assert.deepEqual(errs, [])
  console.log('Packaged Linux desktop tested end to end using local chat completions test server.')
} finally {
  await browser.close()
  child.kill()
  server.close()
}
