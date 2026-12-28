import assert from 'node:assert/strict'
import { CLASSICAL_EXAMPLES, computeCast } from '../src/lib/meihua'
import { HEXAGRAMS, changedHexagram } from '../src/lib/iching'
import { relationName } from '../src/lib/interpret'

for (const example of CLASSICAL_EXAMPLES) {
  const result = computeCast(example.input)
  assert.equal(result.calendar.yearNumber, example.expected.year)
  assert.equal(result.calendar.monthNumber, example.expected.month)
  assert.equal(result.calendar.dayNumber, example.expected.day)
  assert.equal(result.calendar.timeNumber, example.expected.time)
  assert.equal(result.hexagram.fullName, example.expected.hexagram)
  assert.equal(result.nuclear.fullName, example.expected.nuclear)
  assert.equal(result.changed.fullName, example.expected.changed)
  assert.equal(result.movingLine, example.expected.movingLine)
  assert.equal(result.body?.name, example.expected.body)
  assert.equal(result.use?.name, example.expected.use)
  console.log(`${example.name}：${result.hexagram.fullName} → 动第 ${result.movingLine} 爻 → ${result.changed.fullName}；互卦 ${result.nuclear.fullName}；${result.body?.name}为体、${result.use?.name}为用（${relationName(result)}）。`)
}

assert.equal(HEXAGRAMS.length, 64)
let singleChanges = 0
for (const hexagram of HEXAGRAMS) {
  for (let line = 1; line <= 6; line++) {
    const changed = changedHexagram(hexagram, [line])
    changed.lines.forEach((bit, index) => assert.equal(bit, index === line - 1 ? 1 - hexagram.lines[index] : hexagram.lines[index]))
    singleChanges++
  }
}
console.log(`已核对 ${HEXAGRAMS.length} 卦与 ${singleChanges} 种单爻变化。`)
console.log('古籍算例校验通过。这不表示现实事件的预测必然准确。')
