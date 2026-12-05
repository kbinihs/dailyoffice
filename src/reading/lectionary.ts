// 성서정과(design.md 5.5): 날짜 → 그날의 본문. 목록은 content/lectionary.json에 날짜별로 있다(날짜로 정한다, 규칙 2).
// 평일은 시편·구약·신약 셋, 주일과 절기의 날은 구약(부활절기에는 사도행전)·시편·서신·복음 넷.
import lectionaryJson from '../../content/lectionary.json' with { type: 'json' };
import { BOOKS, bookOf } from '../core/books.ts';
import { type DateKey, dayNumber, toKey, weekdayOf } from '../core/date.ts';
import { type Passage, parseRefs } from '../core/ref.ts';

export type LectionKind = 'psalm' | 'ot' | 'gospel' | 'acts' | 'epistle';

export interface Lection {
  /** content/lectionary.json의 범위(src/core/ref.ts 문법): 'Ps 85:1-2,8-13' */
  ref: string;
  kind: LectionKind;
  passages: Passage[];
}

export interface LectionaryDay {
  date: DateKey;
  /** 주일·절기의 날 이름("대림절 둘째 주일"). 평일에는 null */
  name: string | null;
  readings: Lection[];
}

const days = lectionaryJson.days as Record<string, { n?: string; r: string[] }>;

/** 본문이 있는 기간. 이 밖의 날짜는 lectionaryOf가 null */
export const LECTIONARY_RANGE: { from: DateKey; to: DateKey } = lectionaryJson.meta.range;

export function lectionaryOf(date: DateKey): LectionaryDay | null {
  const day = days[date];
  if (!day) return null;
  return {
    date,
    name: day.n ?? null,
    readings: day.r.map((ref) => {
      const passages = parseRefs(ref);
      return { ref, kind: kindOf(passages[0].book), passages };
    }),
  };
}

const CYCLE = [
  { cycle: 'A', book: 'Matt' },
  { cycle: 'B', book: 'Mark' },
  { cycle: 'C', book: 'Luke' },
] as const;

/** 성서정과의 해(3년 주기)와 그해 주일에 중심이 되는 복음서. 대림절 첫째 주일에 바뀐다. `adventYear`는 그 대림절이 시작하는 해. */
export function lectionaryYear(adventYear: number): { cycle: 'A' | 'B' | 'C'; gospel: string } {
  const { cycle, book } = CYCLE[adventYear % 3];
  return { cycle, gospel: bookOf(book)!.ko };
}

const GOSPELS = new Set(['Matt', 'Mark', 'Luke', 'John']);
const FIRST_NT = BOOKS.findIndex((b) => b.code === 'Matt');

function kindOf(code: string): LectionKind {
  if (code === 'Ps') return 'psalm';
  if (GOSPELS.has(code)) return 'gospel';
  if (code === 'Acts') return 'acts';
  return BOOKS.findIndex((b) => b.code === code) < FIRST_NT ? 'ot' : 'epistle';
}

export interface RefLabel {
  /** 책 이름: "시편" */
  book: string;
  /** 책 이름을 뺀 줄인 범위(탭의 아랫줄): "85:1-2, 8-13", 장 전체면 "96편" */
  ref: string;
  /** 책과 첫 장: "시편 85편", "예레미야 1장" */
  head: string;
  /** 절: "1-2절, 8-13절". 장 전체면 빈 문자열 */
  tail: string;
  /** 이어 쓴 것: "시편 85편 1-2절, 8-13절" */
  long: string;
  /** 줄여 쓴 것: "시편 85:1-2, 8-13" */
  short: string;
}

const ITEM = /^(\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?$/;

/** 범위를 사람이 읽는 이름으로. 'Ps 85:1-2,8-13' → 시편 85편 1-2절, 8-13절 */
export function refLabel(ref: string): RefLabel {
  let book = '';
  let head = '';
  const tail: string[] = [];
  const short: string[] = [];
  for (const [g, group] of ref.split(';').entries()) {
    const [code, body] = group.trim().split(/\s+/);
    const unit = code === 'Ps' ? '편' : '장';
    book ||= bookOf(code)!.ko;
    for (const [i, item] of body.split(',').entries()) {
      const [a, b, c, d] = ITEM.exec(item)!.slice(1);
      if (i > 0) {
        // 쉼표 뒤는 같은 장의 절
        const verses = b === undefined && c !== undefined ? `${a}-${c}` : a;
        tail.push(`${verses}절`);
        short.push(`, ${verses}`);
        continue;
      }
      const chapter = b === undefined && c !== undefined ? `${a}-${c}${unit}` : `${a}${unit}`;
      const verses = b === undefined ? '' : d !== undefined ? `${b}절-${c}${unit} ${d}절` : c !== undefined ? `${b}-${c}절` : `${b}절`;
      if (g === 0) head = `${book} ${chapter}`;
      else tail.push(verses ? `${chapter} ${verses}` : chapter);
      if (g === 0 && verses) tail.push(verses);
      const plain = b === undefined ? chapter : `${a}:${b}${d !== undefined ? `-${c}:${d}` : c !== undefined ? `-${c}` : ''}`;
      short.push(g === 0 ? plain : `; ${plain}`);
    }
  }
  const tailText = tail.join(', ');
  const refText = short.join('');
  return { book, ref: refText, head, tail: tailText, long: tailText ? `${head} ${tailText}` : head, short: `${book} ${refText}` };
}

export interface CalendarCell {
  date: DateKey;
  /** 본문이 있는 날인지(기간 밖이면 false) */
  has: boolean;
  /** 주일·절기의 날 이름. 평일이면 null */
  name: string | null;
  sunday: boolean;
}

/** 한 달 달력. 일요일부터 시작하고, 1일 앞의 빈칸은 null. */
export function monthCells(year: number, month: number): (CalendarCell | null)[] {
  const first = dayNumber(year, month, 1);
  const next = month === 12 ? dayNumber(year + 1, 1, 1) : dayNumber(year, month + 1, 1);
  const cells: (CalendarCell | null)[] = Array.from({ length: weekdayOf(first) }, () => null);
  for (let n = first; n < next; n++) {
    const date = toKey(n);
    cells.push({ date, has: date in days, name: days[date]?.n ?? null, sunday: weekdayOf(n) === 0 });
  }
  return cells;
}
