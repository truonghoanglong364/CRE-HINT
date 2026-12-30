const { test } = require('node:test')
const assert = require('node:assert/strict')
const { DEFAULT_THRESHOLDS, normalizeThresholds, evaluateVitals } = require('../alerts')

const NORMAL = { weight: 90, systolic: 120, heartRate: 70, spo2: 97, dyspnea: 0, edema: 0, chestPain: 0 }
const codes = (reading, thresholds, previousWeight) => evaluateVitals({ ...NORMAL, ...reading }, thresholds, previousWeight).map((a) => a.code)

test('TC-UNIT-04 evaluateVitals: đúng tại biên của từng ngưỡng mặc định', () => {
  assert.deepEqual(codes({}), [])
  assert.deepEqual(codes({ systolic: 159, heartRate: 99, spo2: 94 }), [])
  assert.deepEqual(codes({ systolic: 160 }), ['SYSTOLIC_HIGH'])
  assert.deepEqual(codes({ heartRate: 100 }), ['HEART_RATE_HIGH'])
  assert.deepEqual(codes({ spo2: 93 }), ['SPO2_LOW'])
  assert.deepEqual(codes({ dyspnea: 1, edema: 1, chestPain: 1 }), ['DYSPNEA', 'EDEMA', 'CHEST_PAIN'])
  assert.deepEqual(evaluateVitals({ weight: null }), [])
})

test('TC-UNIT-05 evaluateVitals: cân nặng so với lần đo trước hoặc cân nặng mục tiêu', () => {
  assert.deepEqual(codes({ weight: 90 }, DEFAULT_THRESHOLDS, null), [])
  assert.deepEqual(codes({ weight: 91.9 }, DEFAULT_THRESHOLDS, 90), [])
  assert.deepEqual(codes({ weight: 68.6 }, DEFAULT_THRESHOLDS, 66.6), ['WEIGHT_GAIN'])
  assert.deepEqual(codes({ weight: 85 }, DEFAULT_THRESHOLDS, 90), [])
  const target = { ...DEFAULT_THRESHOLDS, baselineWeight: 86 }
  assert.deepEqual(codes({ weight: 88 }, target, 88), ['WEIGHT_GAIN'])
})

test('TC-UNIT-06 normalizeThresholds: bỏ trống dùng mặc định, ngoài khoảng bị từ chối', () => {
  assert.deepEqual(normalizeThresholds({ systolicHigh: '', spo2Low: '90' }).thresholds, { ...DEFAULT_THRESHOLDS, spo2Low: 90 })
  assert.match(normalizeThresholds({ heartRateHigh: 500 }).error, /nhịp tim/)
  assert.match(normalizeThresholds({ weightWindowDays: 2.5 }).error, /số nguyên/)
  assert.match(normalizeThresholds({ systolicHigh: 'abc' }).error, /huyết áp/)
})
