// 체크 하나를 기기의 기록에 적용하는 함수. 다른 탭·창이 남긴 기록을 지우지 않아야 한다.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { withCheck, withReadDate } from '../src/data/records.ts';
import type { Checks, ReadDates } from '../src/data/store.ts';

describe('기도 체크', () => {
  test('기기에 이 탭이 모르는 날의 체크가 있어도 지우지 않는다', () => {
    const onDevice: Checks = { '2026-11-01': { evening: true } };
    assert.deepEqual(withCheck(onDevice, '2026-11-02', 'midday', true), {
      '2026-11-01': { evening: true },
      '2026-11-02': { midday: true },
    });
  });

  test('같은 날 다른 시간대 체크도 지키고, 해제하면 그 시간대만 빠진다', () => {
    const onDevice: Checks = { '2026-11-02': { morning: true, evening: true } };
    assert.deepEqual(withCheck(onDevice, '2026-11-02', 'evening', false), { '2026-11-02': { morning: true } });
    assert.deepEqual(withCheck({ '2026-11-02': { evening: true } }, '2026-11-02', 'evening', false), {});
  });

  test('기기에 아무것도 없을 때', () => {
    assert.deepEqual(withCheck(undefined, '2026-11-02', 'morning', true), { '2026-11-02': { morning: true } });
  });

  test('원래 객체는 바꾸지 않는다', () => {
    const onDevice: Checks = { '2026-11-01': { evening: true } };
    withCheck(onDevice, '2026-11-01', 'morning', true);
    assert.deepEqual(onDevice, { '2026-11-01': { evening: true } });
  });
});

describe('말씀 체크', () => {
  test('다른 날의 기록을 지우지 않고, 해제하면 그날만 빠진다', () => {
    const onDevice: ReadDates = { '2026-12-03': true };
    assert.deepEqual(withReadDate(onDevice, '2026-12-04', true), { '2026-12-03': true, '2026-12-04': true });
    assert.deepEqual(withReadDate(onDevice, '2026-12-03', false), {});
    assert.deepEqual(withReadDate(undefined, '2026-12-04', true), { '2026-12-04': true });
    assert.deepEqual(onDevice, { '2026-12-03': true });
  });
});
