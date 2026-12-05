// 성서정과: 날짜 → 그날의 본문(content/lectionary.json). 2026~2027 두 해의 모든 날이 개역한글에서 읽혀야 한다.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseKey, toKey, weekdayOf } from '../src/core/date.ts';
import { resolve } from '../src/core/resolve.ts';
import { type BookText, versesOf } from '../src/data/bible.ts';
import { LECTIONARY_RANGE, lectionaryOf, lectionaryYear, monthCells, refLabel } from '../src/reading/lectionary.ts';

const refs = (date: string) => lectionaryOf(date)!.readings.map((r) => r.ref);

describe('그날의 본문', () => {
  test('평일은 시편·구약·신약 (2026-12-04 금)', () => {
    const day = lectionaryOf('2026-12-04')!;
    assert.equal(day.name, null);
    assert.deepEqual(refs('2026-12-04'), ['Ps 85:1-2,8-13', 'Jer 1:4-10', 'Acts 11:19-26']);
    assert.deepEqual(day.readings.map((r) => r.kind), ['psalm', 'ot', 'acts']);
    assert.deepEqual(day.readings.map((r) => refLabel(r.ref).long), [
      '시편 85편 1-2절, 8-13절',
      '예레미야 1장 4-10절',
      '사도행전 11장 19-26절',
    ]);
  });

  test('주일은 구약·시편·서신·복음, 날의 이름이 있다 (2026-12-06)', () => {
    const day = lectionaryOf('2026-12-06')!;
    assert.equal(day.name, '대림절 둘째 주일');
    assert.deepEqual(refs('2026-12-06'), ['Isa 40:1-11', 'Ps 85:1-2,8-13', '2Pet 3:8-15', 'Mark 1:1-8']);
    assert.deepEqual(day.readings.map((r) => r.kind), ['ot', 'psalm', 'epistle', 'gospel']);
  });

  test('목~토는 다가오는 주일을 준비한다: 같은 시편', () => {
    for (const date of ['2026-12-03', '2026-12-04', '2026-12-05']) assert.equal(refs(date)[0], refs('2026-12-06')[1], date);
  });

  test('절기의 날', () => {
    assert.equal(lectionaryOf('2026-12-24')!.name, '성탄 전야');
    assert.equal(lectionaryOf('2026-12-25')!.name, '성탄일');
    assert.equal(refs('2026-12-25')[3], 'John 1:1-14');
    assert.equal(lectionaryOf('2027-01-01')!.name, '새해 첫날');
    assert.equal(lectionaryOf('2027-02-10')!.name, '재의 수요일');
    assert.equal(lectionaryOf('2027-03-21')!.name, '종려주일');
    assert.equal(lectionaryOf('2027-03-26')!.name, '성금요일');
    assert.equal(lectionaryOf('2027-03-28')!.name, '부활주일');
    assert.equal(refs('2027-03-28')[0], 'Acts 10:34-43'); // 부활절기의 첫 본문은 사도행전
    assert.equal(lectionaryOf('2027-05-06')!.name, '승천일');
    assert.equal(lectionaryOf('2027-05-16')!.name, '성령강림주일');
    assert.equal(lectionaryOf('2027-05-23')!.name, '삼위일체 주일');
    assert.equal(lectionaryOf('2027-05-30')!.name, '성령강림 후 둘째 주일');
    assert.equal(lectionaryOf('2027-11-21')!.name, '왕이신 그리스도 주일');
  });

  test('교회력의 해가 바뀌는 대림절 직전 목~토는 새 해의 준비 본문', () => {
    assert.deepEqual(refs('2026-11-26'), ['Ps 80:1-7,17-19', 'Zech 13:1-9', 'Rev 14:6-13']);
    assert.equal(refs('2026-11-28')[0], refs('2026-11-29')[1]);
    assert.equal(refs('2027-11-27')[0], refs('2027-11-28')[1]);
  });

  test('본문이 있는 기간 밖은 null', () => {
    assert.deepEqual(LECTIONARY_RANGE, { from: '2026-01-01', to: '2027-12-31' });
    assert.equal(lectionaryOf('2025-12-31'), null);
    assert.equal(lectionaryOf('2028-01-01'), null);
  });
});

describe('두 해의 모든 날', () => {
  const books = new Map<string, BookText>();
  const book = (code: string) => {
    if (!books.has(code)) books.set(code, JSON.parse(readFileSync(new URL(`../public/bible/krv/${code}.json`, import.meta.url), 'utf8')));
    return books.get(code)!;
  };

  test('빈 날이 없고, 주일과 이름 있는 날은 넷, 그 밖은 셋', () => {
    for (let n = parseKey(LECTIONARY_RANGE.from); n <= parseKey(LECTIONARY_RANGE.to); n++) {
      const date = toKey(n);
      const day = lectionaryOf(date);
      assert.ok(day, date);
      if (weekdayOf(n) === 0) assert.ok(day.name, `${date} 주일에 이름이 없습니다`);
      assert.equal(day.readings.length, day.name ? 4 : 3, date);
    }
  });

  test('모든 본문이 개역한글에 있다', () => {
    for (let n = parseKey(LECTIONARY_RANGE.from); n <= parseKey(LECTIONARY_RANGE.to); n++) {
      for (const reading of lectionaryOf(toKey(n))!.readings) {
        for (const p of reading.passages) assert.ok(versesOf(book(p.book), p).length > 0, `${toKey(n)} ${reading.ref}`);
      }
    }
  });

  test('날의 이름은 절기(전례색)와 어긋나지 않는다', () => {
    assert.equal(resolve('2027-03-26').tone.id, 'goodfri');
    assert.equal(lectionaryOf('2027-03-26')!.name, resolve('2027-03-26').tone.name);
    assert.equal(resolve('2027-05-16').tone.color, 'red');
    for (const [date, season] of [['2026-12-06', '대림절'], ['2027-02-14', '사순절'], ['2027-04-04', '부활절']]) {
      assert.ok(lectionaryOf(date)!.name!.startsWith(season), date);
      assert.equal(resolve(date).tone.name, season, date);
    }
  });
});

describe('본문 이름', () => {
  test('장과 절', () => {
    assert.deepEqual(refLabel('Ps 85:1-2,8-13'), {
      book: '시편',
      ref: '85:1-2, 8-13',
      head: '시편 85편',
      tail: '1-2절, 8-13절',
      long: '시편 85편 1-2절, 8-13절',
      short: '시편 85:1-2, 8-13',
    });
    assert.equal(refLabel('Jer 1:4-10').long, '예레미야 1장 4-10절');
    assert.equal(refLabel('1Kgs 8:1,6,10-11,22-30,41-43').long, '열왕기상 8장 1절, 6절, 10-11절, 22-30절, 41-43절');
    assert.equal(refLabel('1Kgs 8:1,6,10-11,22-30,41-43').short, '열왕기상 8:1, 6, 10-11, 22-30, 41-43');
  });

  test('장 전체', () => {
    assert.deepEqual(refLabel('Ps 96'), { book: '시편', ref: '96편', head: '시편 96편', tail: '', long: '시편 96편', short: '시편 96편' });
    assert.equal(refLabel('Ps 42-43').long, '시편 42-43편');
  });

  test('장을 넘는 범위', () => {
    assert.equal(refLabel('Isa 61:10-62:3').long, '이사야 61장 10절-62장 3절');
    assert.equal(refLabel('Isa 61:10-62:3').short, '이사야 61:10-62:3');
    assert.equal(refLabel('Jas 3:13-4:3,7-8').long, '야고보서 3장 13절-4장 3절, 7-8절');
  });

  test('떨어진 두 곳', () => {
    assert.equal(refLabel('1Sam 8:4-20; 1Sam 11:14-15').long, '사무엘상 8장 4-20절, 11장 14-15절');
    assert.equal(refLabel('1Sam 8:4-20; 1Sam 11:14-15').short, '사무엘상 8:4-20; 11:14-15');
  });

  test('두 해의 모든 본문에 이름이 붙는다', () => {
    for (let n = parseKey(LECTIONARY_RANGE.from); n <= parseKey(LECTIONARY_RANGE.to); n++) {
      for (const r of lectionaryOf(toKey(n))!.readings) {
        const label = refLabel(r.ref);
        assert.ok(label.head && label.long && label.short && !/undefined|NaN/.test(label.long + label.short), `${toKey(n)} ${r.ref}`);
      }
    }
  });
});

describe('성서정과의 해', () => {
  test('대림절이 시작하는 해로 정한다: 2025 마태, 2026 마가, 2027 누가', () => {
    assert.deepEqual(lectionaryYear(2025), { cycle: 'A', gospel: '마태복음' });
    assert.deepEqual(lectionaryYear(2026), { cycle: 'B', gospel: '마가복음' });
    assert.deepEqual(lectionaryYear(2027), { cycle: 'C', gospel: '누가복음' });
    assert.deepEqual(lectionaryYear(2028), { cycle: 'A', gospel: '마태복음' });
  });

  test('대림절 첫째 주일의 복음서와 맞는다', () => {
    for (const [date, adventYear] of [['2026-11-29', 2026], ['2027-11-28', 2027]] as const) {
      const gospel = lectionaryOf(date)!.readings.find((r) => r.kind === 'gospel')!;
      assert.equal(refLabel(gospel.ref).book, lectionaryYear(adventYear).gospel, date);
    }
  });
});

describe('달력', () => {
  test('2026년 12월: 화요일에 시작, 주일과 절기의 날에 이름', () => {
    const cells = monthCells(2026, 12);
    assert.equal(cells.indexOf(cells.find((c) => c !== null)!), 2);
    assert.equal(cells.filter(Boolean).length, 31);
    const of = (d: string) => cells.find((c) => c?.date === d)!;
    assert.deepEqual(of('2026-12-04'), { date: '2026-12-04', has: true, name: null, sunday: false });
    assert.deepEqual(of('2026-12-06'), { date: '2026-12-06', has: true, name: '대림절 둘째 주일', sunday: true });
    assert.equal(of('2026-12-25').name, '성탄일');
  });

  test('기간 밖의 달은 본문이 없다', () => {
    assert.ok(monthCells(2028, 1).filter(Boolean).every((c) => !c!.has));
    assert.ok(monthCells(2025, 12).filter(Boolean).every((c) => !c!.has));
  });
});
