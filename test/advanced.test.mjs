import test from 'node:test'
import assert from 'node:assert/strict'
import { examples } from '../src/examples.js'
import { parseDeck, inspect, field } from '../src/deck.js'
import { diagnose, patch, previewIssues, logChecks } from '../src/checks.js'
import { section } from '../src/geometry.js'
import { sequence } from '../src/sequence.js'
import { calibration, optimize, calibrated } from '../src/budget.js'
import { experiments, zipCases, dimensions, defaultsFor } from '../src/experiments.js'
import { unzipSync, strFromU8 } from 'fflate'
const main = examples[0].code
const run = (text, i) => section(parseDeck(text).steps, i)
const transform = (code, idx, action, to) => sequence(code, parseDeck(code).steps, idx, action, to).text
function at(b, x, z) {
  return b.pixels[(Math.floor(z / b.pitch) + b.zero) * b.w + Math.floor((x - b.left) / b.pitch)]
}
test('All initial examples have understandable geometry and clean diagnostics', () => {
  for (const e of examples) {
    const d = parseDeck(e.code)
    assert.deepEqual(diagnose(e.code, d, inspect(d)), [], e.id)
    assert.deepEqual(previewIssues(d.steps), [], e.id)
    const b = section(d.steps).board
    assert.ok(b && b.pixels.some(Boolean))
  }
})
test('Trench, angled dry walls, undercut, CMP and live parameters', () => {
  const before = run(main, 2).board,
    after = run(main, 3).board
  assert.equal(at(before, 1, 0.2), 1)
  assert.equal(at(after, 1, 0.2), 0)
  assert.equal(at(after, 1, 0.51), 1)
  assert.equal(at(after, 0.3, -0.05), 2)
  assert.equal(at(run(main.replace('0.5 angle', '0.75 angle'), 3).board, 1, 0.51), 0)
  assert.equal(at(run(main.replace('angle=88', 'angle=65'), 3).board, 0.75, 0.25), 1)
  assert.equal(at(after, 0.75, 0.25), 0)
  const wet = run(examples[2].code, 4).board
  assert.equal(at(wet, 0.63, -0.11), 0)
  assert.equal(at(wet, 0.63, -0.21), 3)
  const cmp = run(examples.find((e) => e.id === 'oxide_cmp').code).board
  assert.equal(at(cmp, 0.5, -0.06), 0)
  assert.equal(at(cmp, 0.5, -0.04), 2)
})
test('Moving, disabling, cloning and re-enabling multiline statements is lossless', () => {
  const text = transform(main, 3, 'move', 2)
  assert.ok(text.indexOf('# Trench profile') < text.indexOf('# Pattern opening'))
  assert.ok(run(text).warnings.length)
  assert.equal(at(run(text).board, 1, 0.2), 1)
  assert.equal(transform(text, 2, 'move', 3), main)
  const off = transform(main, 0, 'toggle')
  assert.ok(!run(off).board)
  assert.equal(inspect(parseDeck(off)).mb, null)
  assert.equal(transform(off, 0, 'toggle'), main)
  const cloned = transform(main, 1, 'clone')
  assert.equal(parseDeck(cloned).steps.length, 7)
  assert.equal(transform(cloned, 2, 'remove'), main)
  const withVar = main
    .replace('init material', 'set t=0.3\ninit material')
    .replace('0.5 angle', '$t angle')
  assert.equal(at(run(withVar).board, 1, 0.35), 1)
})
test('DOE outputs all independent decks, unique structures and valid CSV including notes', () => {
  const code = examples[5].code,
    dims = dimensions(parseDeck(code))
  const rows = dims
    .filter((d) => d.s.cmd === 'diffuse')
    .map((d) => ({ id: d.id, values: defaultsFor(d) }))
  const cases = experiments(code, dims, rows, 1, 'study')
  assert.equal(cases.length, 18)
  assert.equal(new Set(cases.map((c) => c.outputs[0])).size, 18)
  const zip = unzipSync(
    zipCases(
      cases,
      rows.map((x) => x.id),
      { study_001: { status: '완료', memo: 'verified' } }
    )
  )
  assert.equal(Object.keys(zip).length, 19)
  assert.match(strFromU8(zip['study_018.in']), /diffuse weto2 temperature=1000 time=30/)
  assert.match(strFromU8(zip['conditions.csv']), /완료.*verified/)
  assert.throws(() => experiments(code, dims, [...rows, rows[0]], 1, ''))
  assert.throws(() => experiments(code, dims, [{ ...rows[0], values: 'system' }], 1, ''))
})
test('Line diagnostics and fixes do not mutate original until applied', () => {
  const text = main
    .replace('deposit', 'deposit')
    .replace('deposit conformal', 'depost conformal')
    .replace('quit', '')
  const issues = diagnose(text, parseDeck(text), inspect(parseDeck(text)))
  const result = patch(text, issues.map((x) => x.fix).filter(Boolean))
  assert.match(result, /deposit conformal/)
  assert.match(result, /quit\n$/)
  assert.equal(logChecks('error at line 15: unknown field', text)[0].line, 15)
  const wrong = main.replace('victoryprocess', 'athena')
  assert.ok(
    diagnose(wrong, parseDeck(wrong), inspect(parseDeck(wrong))).some((i) => i.msg.includes('ATHENA'))
  )
})
test('Memory plans respect 250/350/450 and measured calibration, preserve user lines', () => {
  const code = main.replace('0.02', '0.001')
  assert.ok(calibrated(parseDeck(code)).mb > 500)
  const ratio = calibration([{ base: 100, actual: 120 }])
  assert.equal(ratio, 1.2)
  for (const target of [250, 350, 450]) {
    const r = optimize(code, target, ratio, true, true)
    assert.ok(r.report.mb <= target)
    assert.ok(r.trim && r.local > 0)
    assert.match(r.code, /^line z location=0 /m)
    assert.equal(optim(r.code), r.code)
    function optim(s) {
      return optimize(s, target, ratio, true, true).code
    }
  }
  assert.ok(
    optimize(code.replace('# Film', 'line z location=0 spacing=0.00001\n# Film'), 350, 1, false, true)
      .error
  )
})
