import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import seasonsJson from '../content/seasons.json' with { type: 'json' };
import { dayNumber, parseKey, prayerDate, toKey } from '../src/core/date.ts';
import { planIndex, psalterIndex, resolve, seasonAnchors, seasonTurn, toneOf } from '../src/core/resolve.ts';

function days(from: string, to: string): string[] {
  const out: string[] = [];
  for (let n = parseKey(from); n <= parseKey(to); n++) out.push(toKey(n));
  return out;
}

describe('04:00 하루 경계 (Asia/Seoul)', () => {
  test('03:59는 전날, 04:00은 그날', () => {
    assert.equal(prayerDate(new Date('2026-11-01T18:59:59Z')), '2026-11-01'); // 서울 11/2 03:59:59
    assert.equal(prayerDate(new Date('2026-11-01T19:00:00Z')), '2026-11-02'); // 서울 11/2 04:00
  });

  test('새벽 1시에 연 밤 예식은 전날 밤', () => {
    assert.equal(prayerDate(new Date('2026-11-02T16:00:00Z')), '2026-11-02'); // 서울 11/3 01:00
  });

  test('해 넘김도 04:00에', () => {
    assert.equal(prayerDate(new Date('2026-12-31T18:59:00Z')), '2026-12-31'); // 서울 1/1 03:59
    assert.equal(prayerDate(new Date('2026-12-31T19:00:00Z')), '2027-01-01');
  });

  test('기기 시간대와 무관하게 서울 기준', () => {
    // 같은 순간이면 어느 시간대에서 만든 Date든 결과가 같다
    assert.equal(prayerDate(new Date(Date.UTC(2026, 10, 2, 3, 0))), '2026-11-02'); // 서울 12:00
  });
});

describe('날짜 문자열', () => {
  test('없는 날짜는 거절', () => {
    assert.throws(() => parseKey('2026-02-29'), /없는 날짜/);
    assert.throws(() => parseKey('2026-2-1'), /형식/);
    assert.equal(toKey(parseKey('2028-02-29')), '2028-02-29');
  });
});

describe('오늘(2026-11-02 월)', () => {
  test('resolve 전체', () => {
    assert.deepEqual(resolve('2026-11-02'), {
      date: '2026-11-02',
      weekday: 1,
      psalterDay: 124,
      missionIdx: dayNumber(2026, 11, 2) % 3,
      dayIndex: dayNumber(2026, 11, 2),
      planDay: 262,
      season: null,
      openingKey: null,
      collectId: null,
      tone: (({ id, name, color, desc }) => ({ id, name, color, desc }))(seasonsJson.tones.find((t) => t.id === 'ordinary')!),
    });
  });
});

describe('절기 색(전례색)', () => {
  const tone = (date: string) => {
    const t = resolve(date).tone;
    return [t.id, t.color];
  };

  test('2026~2027: 대림 파랑, 성탄·부활 흰색, 사순·고난주간 보라, 성금·성토 검정, 성령강림일 빨강, 그 밖 초록', () => {
    assert.deepEqual(tone('2026-11-28'), ['ordinary', 'green']);
    assert.deepEqual(tone('2026-11-29'), ['advent', 'blue']);
    assert.deepEqual(tone('2026-12-24'), ['advent', 'blue']);
    assert.deepEqual(tone('2026-12-25'), ['christmas', 'white']);
    assert.deepEqual(tone('2027-01-05'), ['christmas', 'white']);
    assert.deepEqual(tone('2027-01-06'), ['epiphany', 'green']);
    assert.deepEqual(tone('2027-02-09'), ['epiphany', 'green']);
    assert.deepEqual(tone('2027-02-10'), ['lent', 'violet']);
    assert.deepEqual(tone('2027-03-20'), ['lent', 'violet']);
    assert.deepEqual(tone('2027-03-21'), ['holyweek', 'violet']);
    assert.deepEqual(tone('2027-03-25'), ['holyweek', 'violet']);
    assert.deepEqual(tone('2027-03-26'), ['goodfri', 'black']);
    assert.deepEqual(tone('2027-03-27'), ['holysat', 'black']);
    assert.deepEqual(tone('2027-03-28'), ['easter', 'white']);
    assert.deepEqual(tone('2027-05-06'), ['easter', 'white']);
    assert.deepEqual(tone('2027-05-15'), ['easter', 'white']);
    assert.deepEqual(tone('2027-05-16'), ['pentecost', 'red']);
    assert.deepEqual(tone('2027-05-17'), ['ordinary', 'green']);
  });

  test('5년 동안 빈 날이 없고, 이름과 한 줄 설명이 있다', () => {
    for (let n = parseKey('2026-01-01'); n <= parseKey('2030-12-31'); n++) {
      const t = resolve(toKey(n)).tone;
      assert.ok(t.name && t.desc && t.color, toKey(n));
    }
  });

  test('성탄절은 해를 넘겨 1월 5일까지, 1월 6일부터 주현절 후', () => {
    for (const year of [2027, 2028, 2029, 2030]) {
      assert.equal(tone(`${year}-01-01`)[0], 'christmas');
      assert.equal(tone(`${year}-01-05`)[0], 'christmas');
      assert.equal(tone(`${year}-01-06`)[0], 'epiphany');
    }
  });
});

describe('절기가 바뀌는 날', () => {
  test('2026-11-29: 성령강림절 후에서 대림절로, 12월 24일까지', () => {
    const turn = seasonTurn('2026-11-29')!;
    assert.deepEqual(turn.from, resolve('2026-11-28').tone);
    assert.deepEqual(turn.to, resolve('2026-11-29').tone);
    assert.equal(turn.open, '오늘부터 대림절입니다');
    assert.equal(turn.until, '2026-12-24');
  });

  test('절기 안의 날은 null (해가 넘어가는 날도)', () => {
    for (const date of ['2026-11-28', '2026-11-30', '2026-12-04', '2026-12-24', '2027-01-01', '2027-01-05']) {
      assert.equal(seasonTurn(date), null, date);
    }
  });

  test('2026~2027 한 바퀴: 열 번, 하루뿐인 날은 그날이 끝', () => {
    const turns: [string, string, string, string][] = [
      ['2026-12-25', 'advent', 'christmas', '2027-01-05'],
      ['2027-01-06', 'christmas', 'epiphany', '2027-02-09'],
      ['2027-02-10', 'epiphany', 'lent', '2027-03-20'],
      ['2027-03-21', 'lent', 'holyweek', '2027-03-25'],
      ['2027-03-26', 'holyweek', 'goodfri', '2027-03-26'],
      ['2027-03-27', 'goodfri', 'holysat', '2027-03-27'],
      ['2027-03-28', 'holysat', 'easter', '2027-05-15'],
      ['2027-05-16', 'easter', 'pentecost', '2027-05-16'],
      ['2027-05-17', 'pentecost', 'ordinary', '2027-11-27'],
      ['2027-11-28', 'ordinary', 'advent', '2027-12-24'],
    ];
    for (const [date, from, to, until] of turns) {
      const turn = seasonTurn(date)!;
      assert.deepEqual([turn.from.id, turn.to.id, turn.until], [from, to, until], date);
    }
  });

  test('5년 동안 해마다 열 번, 하루뿐인 날은 "오늘은", 이어지는 절기는 "오늘부터"', () => {
    for (let year = 2026; year <= 2030; year++) {
      let count = 0;
      for (let n = dayNumber(year, 1, 1); n <= dayNumber(year, 12, 31); n++) {
        const date = toKey(n);
        const turn = seasonTurn(date);
        if (!turn) continue;
        count++;
        assert.ok(turn.until >= date, date);
        assert.ok(turn.open.startsWith(turn.until === date ? '오늘은 ' : '오늘부터 '), `${date}: ${turn.open}`);
        assert.ok(turn.open.endsWith('입니다'), `${date}: ${turn.open}`);
        assert.notEqual(resolve(toKey(parseKey(turn.until) + 1)).tone.id, turn.to.id, `${date}: ${turn.until} 다음 날`);
      }
      assert.equal(count, 10, String(year));
    }
  });

  test('toneOf는 resolve().tone과 같다', () => {
    for (let n = parseKey('2026-01-01'); n <= parseKey('2027-12-31'); n++) {
      assert.deepEqual(toneOf(toKey(n)), resolve(toKey(n)).tone, toKey(n));
    }
  });
});

describe('연·월 경계', () => {
  test('요일·선교 순환과 날 수는 해·달이 바뀌어도 끊기지 않는다', () => {
    for (const span of [['2026-12-28', '2027-01-04'], ['2027-01-29', '2027-02-02'], ['2028-02-27', '2028-03-02']]) {
      const list = days(span[0], span[1]).map(resolve);
      for (let i = 1; i < list.length; i++) {
        assert.equal(list[i].weekday, (list[i - 1].weekday + 1) % 7, list[i].date);
        assert.equal(list[i].missionIdx, (list[i - 1].missionIdx + 1) % 3, list[i].date);
        assert.equal(list[i].dayIndex, list[i - 1].dayIndex + 1, list[i].date);
      }
    }
  });

  test('2027-01-01은 금요일', () => {
    assert.equal(resolve('2027-01-01').weekday, 5);
  });
});

describe('시편 182일 주기', () => {
  test('1월 1일과 7월 2일에 1편부터', () => {
    assert.equal(psalterIndex('2026-01-01'), 1);
    assert.equal(psalterIndex('2026-07-01'), 182);
    assert.equal(psalterIndex('2026-07-02'), 1);
    assert.equal(psalterIndex('2026-12-30'), 182); // 364일째
  });

  test('364일을 넘는 날(평년 12/31)은 마지막 분량을 한 번 더', () => {
    assert.equal(psalterIndex('2026-12-31'), 182);
    assert.equal(psalterIndex('2027-01-01'), 1);
  });

  test('윤년: 7월 1일에 1편부터, 12/30·31은 181·182', () => {
    assert.equal(psalterIndex('2028-02-29'), 60);
    assert.equal(psalterIndex('2028-06-30'), 182);
    assert.equal(psalterIndex('2028-07-01'), 1);
    assert.equal(psalterIndex('2028-12-29'), 182);
    assert.equal(psalterIndex('2028-12-30'), 181);
    assert.equal(psalterIndex('2028-12-31'), 182);
  });

  test('5년 동안 늘 1~182', () => {
    for (const d of days('2026-01-01', '2030-12-31')) {
      const p = psalterIndex(d);
      assert.ok(p >= 1 && p <= 182, d);
    }
  });
});

describe('통독 일차', () => {
  test('1월 1일(목)에 시작, 주일은 쉼', () => {
    assert.equal(planIndex('2026-01-01'), 1);
    assert.equal(planIndex('2026-01-03'), 3);
    assert.equal(planIndex('2026-01-04'), null); // 주일
    assert.equal(planIndex('2026-01-05'), 4);
  });

  test('마지막 276일차 다음 날부터는 null', () => {
    const last = days('2026-01-01', '2026-12-31').find((d) => planIndex(d) === 276);
    assert.equal(last, '2026-11-18');
    assert.equal(planIndex('2026-11-19'), null);
    assert.equal(planIndex('2026-12-31'), null);
  });

  test('해가 바뀌면 다시 1일차(startDate 없음)', () => {
    assert.equal(planIndex('2027-01-01'), 1);
    assert.equal(planIndex('2027-01-03'), null); // 2027-01-03은 주일
  });

  test('시작일이 정해져 있으면 그 전날은 null', () => {
    const config = { startDate: '2026-03-02', restWeekdays: [0], totalDays: 276 };
    assert.equal(planIndex('2026-03-01', config), null);
    assert.equal(planIndex('2026-03-02', config), 1);
    assert.equal(planIndex('2026-03-07', config), 6);
    assert.equal(planIndex('2026-03-09', config), 7);
  });
});

describe('절기 기준일: seasons.json 검산표 5년', () => {
  for (const row of seasonsJson.check) {
    test(String(row.year), () => {
      const a = seasonAnchors(row.year);
      for (const key of ['advent1', 'ashWednesday', 'palmSunday', 'easter', 'ascension', 'pentecost'] as const) {
        assert.equal(a[key], row[key], `${row.year} ${key}`);
      }
    });
  }
});

describe('절기 경계', () => {
  const at = (d: string) => {
    const r = resolve(d);
    return [r.season, r.openingKey, r.collectId];
  };

  test('사순절·고난주간·부활절 (2026)', () => {
    assert.deepEqual(at('2026-02-17'), [null, null, null]);
    assert.deepEqual(at('2026-02-18'), ['lent', 'lent', 'ash']);
    assert.deepEqual(at('2026-02-21'), ['lent', 'lent', 'ash']);
    assert.deepEqual(at('2026-02-22'), ['lent', 'lent', 'lent1']);
    assert.deepEqual(at('2026-03-28'), ['lent', 'lent', 'lent5']);
    assert.deepEqual(at('2026-03-29'), ['holyweek', 'holyweek', 'palm']);
    assert.deepEqual(at('2026-04-01'), ['holyweek', 'holyweek', 'palm']);
    assert.deepEqual(at('2026-04-02'), ['holyweek', 'holyweek', 'maundy']);
    assert.deepEqual(at('2026-04-03'), ['holyweek', 'holyweek', 'goodfri']);
    assert.deepEqual(at('2026-04-04'), ['holyweek', 'holyweek', 'holysat']);
    assert.deepEqual(at('2026-04-05'), ['easter', 'easter', 'easter']);
    assert.deepEqual(at('2026-04-12'), ['easter', 'easter', 'easter2']);
    assert.deepEqual(at('2026-05-13'), ['easter', 'easter', 'easter6']);
    assert.deepEqual(at('2026-05-14'), ['easter', 'ascension', 'ascension']);
    assert.deepEqual(at('2026-05-17'), ['easter', 'ascension', 'easter7']);
    assert.deepEqual(at('2026-05-23'), ['easter', 'ascension', 'easter7']);
    assert.deepEqual(at('2026-05-24'), ['easter', 'pentecost', 'pentecost']);
    assert.deepEqual(at('2026-05-25'), [null, null, null]);
  });

  test('대림절과 성탄절 해 넘김 (2026→2027)', () => {
    assert.deepEqual(at('2026-11-28'), [null, null, null]);
    assert.deepEqual(at('2026-11-29'), ['advent', 'advent', 'adv1']);
    assert.deepEqual(at('2026-12-06'), ['advent', 'advent', 'adv2']);
    assert.deepEqual(at('2026-12-13'), ['advent', 'advent', 'adv3']);
    assert.deepEqual(at('2026-12-20'), ['advent', 'advent', 'adv4']);
    assert.deepEqual(at('2026-12-24'), ['advent', 'advent', 'adv4']);
    assert.deepEqual(at('2026-12-25'), ['christmas', 'christmas', 'christmas']);
    assert.deepEqual(at('2026-12-26'), ['christmas', 'christmas', 'christmas']);
    assert.deepEqual(at('2026-12-27'), ['christmas', 'christmas', 'christmas1']); // 주일
    assert.deepEqual(at('2027-01-01'), ['christmas', 'christmas', 'christmas1']);
    assert.deepEqual(at('2027-01-03'), ['christmas', 'christmas', 'christmas2']); // 주일
    assert.deepEqual(at('2027-01-05'), ['christmas', 'christmas', 'christmas2']);
    assert.deepEqual(at('2027-01-06'), [null, null, null]);
  });

  test('12/24가 주일인 해 (2028): 대림 4주는 하루, 성탄 후 둘째 주일 없음', () => {
    assert.equal(seasonAnchors(2028).advent1, '2028-12-03');
    assert.deepEqual(at('2028-12-02'), [null, null, null]);
    assert.deepEqual(at('2028-12-23'), ['advent', 'advent', 'adv3']);
    assert.deepEqual(at('2028-12-24'), ['advent', 'advent', 'adv4']);
    assert.deepEqual(at('2028-12-25'), ['christmas', 'christmas', 'christmas']);
    assert.deepEqual(at('2028-12-30'), ['christmas', 'christmas', 'christmas']);
    assert.deepEqual(at('2028-12-31'), ['christmas', 'christmas', 'christmas1']);
    assert.equal(seasonAnchors(2028).christmas2, null);
    assert.deepEqual(at('2029-01-05'), ['christmas', 'christmas', 'christmas1']);
    assert.deepEqual(at('2029-01-06'), [null, null, null]);
  });

  test('12/25가 주일인 해 (2022): 대림절 첫 주일은 11/27, 성탄 후 첫 주일은 1/1', () => {
    assert.equal(seasonAnchors(2022).advent1, '2022-11-27');
    assert.deepEqual(at('2022-12-24'), ['advent', 'advent', 'adv4']);
    assert.deepEqual(at('2022-12-31'), ['christmas', 'christmas', 'christmas']);
    assert.deepEqual(at('2023-01-01'), ['christmas', 'christmas', 'christmas1']);
    assert.deepEqual(at('2023-01-05'), ['christmas', 'christmas', 'christmas1']);
  });

  test('5년 동안 절기 기도는 절기 안에서만, 절기 안에서는 늘 있다', () => {
    for (const d of days('2026-01-01', '2030-12-31')) {
      const r = resolve(d);
      assert.equal(r.collectId === null, r.season === null, d);
      assert.equal(r.openingKey === null, r.season === null, d);
    }
  });

  test('절기 기도 26편이 5년 안에 모두 한 번 이상 쓰인다', () => {
    const used = new Set(days('2026-01-01', '2030-12-31').map((d) => resolve(d).collectId));
    for (const c of seasonsJson.collects) assert.ok(used.has(c.id), c.id);
  });
});
