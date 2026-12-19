// Kiểm thử đơn vị cho phần chuẩn hoá đơn thuốc (backend/medications.js).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const meds = require('../medications')

test('TC-UNIT-01 normalizeItems nhận dòng thuốc hợp lệ và lọc buổi uống lạ', () => {
  const { items, error } = meds.normalizeItems([{ drugName: ' Furosemide ', dose: '40 mg', slots: ['morning', 'midnight'], durationDays: 7 }])
  assert.equal(error, undefined)
  assert.deepEqual(items[0], { drugName: 'Furosemide', dose: '40 mg', slots: ['morning'], durationDays: 7, instructions: null })
})

test('TC-UNIT-02 normalizeItems từ chối thiếu tên thuốc, thiếu buổi uống, số ngày ngoài 1-365', () => {
  assert.match(meds.normalizeItems([{ drugName: '', slots: ['morning'] }]).error, /chưa nhập tên thuốc/)
  assert.match(meds.normalizeItems([{ drugName: 'A', slots: [] }]).error, /ít nhất một buổi/)
  assert.match(meds.normalizeItems([{ drugName: 'A', slots: ['noon'], durationDays: 0 }]).error, /1 đến 365/)
  assert.match(meds.normalizeItems('x').error, /không hợp lệ/)
})

test('TC-UNIT-03 addDays cộng ngày theo UTC, qua tháng', () => {
  assert.equal(meds.addDays('2026-12-30', 3), '2027-01-02')
  assert.equal(meds.addDays('2026-03-01', -1), '2026-02-28')
})
