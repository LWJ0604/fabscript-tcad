import { parseDeck } from './deck.js'
import { annotated } from './catalog.js'

// Only move complete statements with their attached comment block. Preserve other lines byte-for-byte.
export function chunks(code, steps) {
  return steps.map((s, i) => {
    let start = s.start
    const limit = i ? steps[i - 1].end + 1 : 0
    while (start > limit) {
      const pos = code.lastIndexOf('\n', start - 2) + 1
      if (pos < limit || !/^\s*#(?!\s*@(?:fab|off))/.test(code.slice(pos, start))) break
      start = pos
    }
    return { start, end: s.end, text: code.slice(start, s.end) }
  })
}
export function sequence(code, steps, index, kind, target) {
  const blocks = chunks(code, steps),
    current = blocks[index],
    s = steps[index]
  const order = steps.map((_, i) => i)
  let next = index,
    change
  if (kind === 'move') {
    if (index === target || !blocks[target]) return
    next = target
    order.splice(target, 0, order.splice(index, 1)[0])
    const lo = Math.min(index, target),
      hi = Math.max(index, target)
    let insert = ''
    for (let i = lo; i <= hi; i++) {
      if (i > lo) insert += code.slice(blocks[i - 1].end, blocks[i].start)
      insert += blocks[order[i]].text
    }
    change = { from: blocks[lo].start, to: blocks[hi].end, insert }
  } else if (kind === 'toggle') {
    change = {
      from: s.start,
      to: s.end,
      insert: s.disabled
        ? s.original
        : s.text
            .split('\n')
            .map((line) => '# @off ' + line)
            .join('\n'),
    }
  } else if (kind === 'clone') {
    next = index + 1
    order.splice(next, 0, index)
    change = { from: s.end, to: s.end, insert: '\n\n' + current.text }
  } else if (kind === 'insert') {
    const pos =
      blocks[index]?.start ??
      blocks.at(-1)?.end ??
      parseDeck(code).statements.find((x) => x.cmd === 'quit')?.start ??
      code.length
    const trailing = !blocks[index] && blocks.length > 0
    const prefix = trailing ? '\n\n' : pos && code[pos - 1] !== '\n' ? '\n' : ''
    change = { from: pos, to: pos, insert: prefix + annotated(target) + (trailing ? '' : '\n\n') }
    order.splice(index, 0, -1)
  } else if (kind === 'remove') {
    next = Math.max(0, index - 1)
    order.splice(index, 1)
    change = {
      from: current.start,
      to: s.end + (code.slice(s.end).match(/^\n{1,2}/)?.[0].length || 0),
      insert: '',
    }
  }
  const text = code.slice(0, change.from) + change.insert + code.slice(change.to)
  return { change, order, next, text }
}
