import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDeck, inspect, field, changeField } from '../src/deck.js'
import { catalog, annotated } from '../src/catalog.js'
import { examples } from '../src/examples.js'
import { generate, checkedResponse, defaults, validate } from '../src/generate.js'
const report = (code) => inspect(parseDeck(code))
test('All decks have distinct example paths, valid field offsets and budget headroom', () => {
  assert.equal(new Set(examples.map((e) => e.id)).size, 22)
  for (const e of examples) {
    const d = parseDeck(e.code),
      r = inspect(d)
    assert.ok(d.steps[e.selected])
    assert.deepEqual(r.warnings, [], e.id)
    assert.ok(r.mb !== null && r.mb < 400)
    assert.equal(r.dim, 2)
    assert.equal(d.steps[0].cmd, 'init')
    assert.equal(d.steps.at(-1).cmd, 'export')
    for (const step of d.steps) {
      assert.equal(e.code.slice(step.start, step.end), step.text)
      for (const f of step.fields) assert.equal(e.code.slice(f.from, f.to), f.value)
    }
  }
})
test('35 pictograms round-trip from inserted statements or explicit annotations', () => {
  assert.equal(catalog.length, 35)
  for (const entry of catalog) {
    const code = annotated(entry)
    if (!entry.line) assert.match(code, /^#/)
    assert.deepEqual(
      parseDeck(code).steps.map((s) => s.icon),
      [entry.icon]
    )
  }
})
test('Keyword case, comments, quoted spans, continuations and angle edits', () => {
  const line = '  ETCH DRY material="silicon" \\\n    thick = .3 angle = "88"   # keep this angle=99'
  const step = parseDeck(line).steps[0]
  assert.equal(step.last, 2)
  assert.equal(field(step, 'thickness').value, '.3')
  const result = changeField(step, field(step, 'mode'), 'wet')
    .reverse()
    .reduce((s, c) => s.slice(0, c.from) + c.insert + s.slice(c.to), line)
  assert.match(result, /ETCH wet material="silicon"/)
  assert.match(result, /thick = .3   # keep this angle=99/)
  assert.equal(parseDeck(result).steps[0].icon, 'wet')
})
test('Budget diagnostics for mesh, variables, MC, 3D and incomplete decks', () => {
  const src = examples[0].code
  assert.ok(report(src.replace('0.02', '0.001')).mb > 500)
  assert.equal(
    report(src.replace('init', 'set dx=0.02\ninit').replace('resolution=0.02', 'resolution=$dx')).mb,
    152
  )
  assert.equal(report(src.replace('init', 'implant bca boron\ninit')).mb, null)
  assert.equal(report(src.replace('2d_xz', '3d')).dim, 3)
  assert.equal(report(src.replace('2d_xz', '3d')).mb, null)
  assert.equal(report('').mb, null)
  assert.ok(report(src.replace('0.7,1.3', '0.8,0.5')).warnings.length)
  assert.ok(report(src.replace('angle=88', 'angle=88\nsystem echo')).warnings.length)
})
test('Provider response filtering and offline conversion', async () => {
  const code = examples[0].code
  assert.equal(checkedResponse('```tcad\n' + code + '```'), code)
  for (const bad of [
    'system echo',
    'go atlas',
    'include foo',
    'exec cmd',
    'source xyz',
    'export structure="../test.str"',
  ]) {
    assert.throws(() => checkedResponse(code.replace('quit', bad + '\nquit')))
  }
  assert.throws(() => validate({ ...defaults(), key: 'x', url: 'http://unknown.invalid' }))
  const ex = await generate(defaults('offline'), '습식 산화 925°C 25분')
  assert.match(ex.code, /diffuse weto2 temperature=925 time=25/)
})
test('Suggested grid adjustment brings the estimate below 350 MB', () => {
  const src = examples[0].code.replace('0.02', '0.001')
  const { from, to, insert } = report(src).suggestion.change
  const updated = src.slice(0, from) + insert + src.slice(to)
  assert.ok(report(updated).mb <= 350)
})
