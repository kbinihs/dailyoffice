// 성서정과를 날짜별 본문 목록(content/lectionary.json)으로 만든다. 해가 바뀌어 범위를 늘릴 때만 다시 돌린다.
//   node scripts/build-lectionary.mjs <받아 둔 원천 HTML 폴더> [시작일] [끝일]      (기본 2026-01-01 ~ 2027-12-31)
//
// 원천: 밴더빌트 신학도서관 Revised Common Lectionary (https://lectionary.library.vanderbilt.edu)
//   평일   /daily-readings/?y=<해 id>          교회력 한 해의 날마다 본문(RCL Daily Readings). 주일·절기의 날은 이름만 있다.
//   주일   /calendar/<YYYY-YY>/?season=all     그 해 글자(A·B·C)의 주일·절기 본문 표(Revised Common Lectionary).
// 두 가지를 받아 한 폴더에 두면 된다(파일 이름은 상관없다. 내용으로 가린다). 주일 표는 A·B·C가 하나씩 있으면
// 어느 해든 쓸 수 있고, 평일 쪽은 만들려는 날짜를 덮는 해가 있어야 한다. 2026-12-04에 받은 것으로 처음 만들었다.
// 본문 범위(인용)만 쓴다. 그 페이지의 성경 본문(NRSV)·기도문·그림은 쓰지 않는다. 권리는 docs/rights.md.
//
// 정한 것(meta.rules에도 적는다):
//   - 성령강림 후 기간에는 두 갈래 가운데 "이어 읽기(semi-continuous)"를 쓴다(원천의 첫째 본문).
//   - "또는"으로 갈리면 첫째 것, 그것이 외경이면 정경인 것.
//   - 괄호 속 선택 구절은 넣어 읽고, 절의 앞뒤 반쪽 표시(a·b·c)는 떼고 그 절을 다 읽는다.
//   - 개역한글에 없는 절은 그 장의 마지막 절로 줄인다(이때 알린다).
//   - 미국·캐나다 추수감사절은 쓰지 않는다. 그날은 평일 본문을 쓴다.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOOKS } from '../src/core/books.ts';
import { parseRefs } from '../src/core/ref.ts';

const root = new URL('../', import.meta.url);
const [dir, FROM = '2026-01-01', TO = '2027-12-31'] = process.argv.slice(2);
if (!dir) {
  console.error('쓰는 법: node scripts/build-lectionary.mjs <원천 HTML 폴더> [시작일] [끝일]');
  process.exit(1);
}

// ── 책 이름 ─────────────────────────────────────────────
const ENGLISH = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
  '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalm', 'Proverbs',
  'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Matthew',
  'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians',
  'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter',
  '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
];
const CODE = new Map(ENGLISH.map((name, i) => [name, BOOKS[i].code]));
CODE.set('Psalms', 'Ps');
CODE.set('Song of Songs', 'Song');
const ONE_CHAPTER = new Set(BOOKS.filter((b) => b.chapters === 1).map((b) => b.code));

const errors = [];
const warnings = [];
const warn = (text) => warnings.push(text);

// ── 인용 → 앱의 범위 문법(src/core/ref.ts) ─────────────────
const bibles = new Map();
function chapterOf(code, ch) {
  if (!bibles.has(code)) bibles.set(code, JSON.parse(readFileSync(new URL(`public/bible/krv/${code}.json`, root), 'utf8')));
  return bibles.get(code).chapters[String(ch)];
}
const lastVerse = (code, ch) => Math.max(...Object.keys(chapterOf(code, ch)).map(Number));

/** 원천의 오타(2026-12-04에 받은 2027-28년 평일 페이지). 같은 사이트의 인용 색인(daily-citations)으로 확인했다. */
const TYPOS = {
  'Romans:18-30': 'Romans 8:18-30',
  '2 Chronicales 1:7-13': '2 Chronicles 1:7-13',
};

/** "Psalm 80:1-7, 17-19" → "Ps 80:1-7,17-19". 정경에 없는 책이면 null */
function toRef(citation) {
  const clean = (TYPOS[citation] ?? citation)
    .replace(/[–—]/g, '-')
    .replace(/\*/g, '')
    // 괄호 속 선택 구절: "2:(1-7), 8-20", "58:1-9a (9b-12)" → 쉼표로 이은 범위
    .replace(/:\s*\(/g, ':')
    .replace(/:\s+/g, ':')
    .replace(/\s*[()]\s*/g, ',')
    .replace(/,(\s*,)+/g, ',')
    .replace(/,\s*(;|$)/g, '$1')
    .replace(/\s+and\s+/g, '; ')
    .replace(/(\d)[a-c]\b/g, '$1')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    // 원천의 오타: "Proverbs: 19:24-29"
    .replace(/^((?:[1-3] )?[A-Za-z][A-Za-z ]*?):\s*(?=\d)/, '$1 ')
    // "2 Peter1:16-21"
    .replace(/([a-z])(\d)/, '$1 $2')
    .trim();
  const m = /^((?:[1-3] )?[A-Za-z][A-Za-z ]*?) (\d.*)$/.exec(clean);
  if (!m) throw new Error(`인용을 읽을 수 없습니다: "${citation}"`);
  const code = CODE.get(m[1]);
  if (!code) return null;
  const single = ONE_CHAPTER.has(code);

  // 조각: { c1, v1, c2, v2 }. v1·v2가 null이면 장 전체.
  const segs = [];
  for (const part of m[2].split(';')) {
    let ch = null; // 쉼표 뒤에 절만 올 때 이어 갈 장
    for (const raw of part.split(',')) {
      const t = raw.trim();
      if (!t) continue;
      let x;
      if ((x = /^(\d+):(\d+)-(\d+):(\d+)$/.exec(t))) segs.push({ c1: +x[1], v1: +x[2], c2: +x[3], v2: +x[4] });
      else if ((x = /^(\d+):(\d+)-(\d+)$/.exec(t))) segs.push({ c1: +x[1], v1: +x[2], c2: +x[1], v2: +x[3] });
      else if ((x = /^(\d+):(\d+)$/.exec(t))) segs.push({ c1: +x[1], v1: +x[2], c2: +x[1], v2: +x[2] });
      else if ((x = /^(\d+)-(\d+):(\d+)$/.exec(t)) && (ch ?? (single ? 1 : null)) !== null)
        segs.push({ c1: ch ?? 1, v1: +x[1], c2: +x[2], v2: +x[3] });
      else if ((x = /^(\d+)(?:-(\d+))?$/.exec(t))) {
        const a = +x[1];
        const b = +(x[2] ?? x[1]);
        if (single) segs.push({ c1: 1, v1: a, c2: 1, v2: b });
        else if (ch !== null) segs.push({ c1: ch, v1: a, c2: ch, v2: b });
        else segs.push({ c1: a, v1: null, c2: b, v2: null });
      } else throw new Error(`인용을 읽을 수 없습니다: "${citation}" (${t})`);
      const last = segs.at(-1);
      ch = last.v1 === null ? null : last.c2;
    }
  }

  // 개역한글에 있는 범위로 맞춘다.
  for (const s of segs) {
    for (let c = s.c1; c <= s.c2; c++) if (!chapterOf(code, c)) throw new Error(`개역한글에 없는 장입니다: "${citation}"`);
    if (s.v1 === null) continue;
    if (!(String(s.v1) in chapterOf(code, s.c1))) throw new Error(`개역한글에 없는 절에서 시작합니다: "${citation}"`);
    const max = lastVerse(code, s.c2);
    if (s.v2 > max) {
      warn(`${citation}: ${code} ${s.c2}장은 ${max}절까지라 ${s.v2}절을 ${max}절로 줄임`);
      s.v2 = max;
    }
  }

  // 괄호를 떼면 이어지는 범위는 하나로(2:1-7, 8-20 → 2:1-20)
  const merged = [];
  for (const s of segs) {
    const p = merged.at(-1);
    if (p && p.v1 !== null && s.v1 !== null && p.c2 === s.c1 && s.v1 >= p.v1 && s.v1 <= p.v2 + 1) {
      if (s.c2 > p.c2 || s.v2 > p.v2) Object.assign(p, { c2: s.c2, v2: s.v2 });
    } else merged.push({ ...s });
  }

  const groups = [];
  let end = null; // 앞 묶음이 절로 끝난 장
  for (const s of merged) {
    const verses = s.v1 === s.v2 && s.c1 === s.c2 ? `${s.v1}` : s.c1 === s.c2 ? `${s.v1}-${s.v2}` : null;
    if (s.v1 === null) groups.push(`${code} ${s.c1 === s.c2 ? s.c1 : `${s.c1}-${s.c2}`}`);
    else if (verses !== null && end === s.c1) groups[groups.length - 1] += `,${verses}`;
    else groups.push(`${code} ${s.c1}:${verses ?? `${s.v1}-${s.c2}:${s.v2}`}`);
    end = s.v1 === null ? null : s.c2;
  }
  const ref = groups.join('; ');
  parseRefs(ref); // 앱이 읽을 수 있는 꼴인지
  return ref;
}

/** "또는"으로 갈린 것 가운데 정경에서 읽을 수 있는 첫째 */
function pick(options, where) {
  for (const option of options) {
    try {
      const ref = toRef(option);
      if (ref) return ref;
    } catch (e) {
      // 한 번에 다 보고 고칠 수 있게 모아 둔다.
      errors.push(`${where}: ${e.message}`);
      return null;
    }
  }
  if (options.length) warn(`${where}: 정경 본문이 없어 뺌 (${options.join(' / ')})`);
  return null;
}

// ── 원천 읽기 ───────────────────────────────────────────
const text = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&ndash;|&#8211;/g, '-')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
// 한 칸에 세 본문이 쉼표로 함께 든 날이 있다("Psalm 113, Genesis 30:1-24, Romans 8:18-30"). 책 이름 앞의 쉼표에서 가른다.
const titles = (html) =>
  [...html.matchAll(/data-actual-title="([^"]*)"/g)].flatMap((m) => m[1].split(/,\s+(?=(?:[1-3]\s)?[A-Z][a-z]+)/)).map((t) => t.trim());

/** 평일 본문이나 주일과 겹치면 물러나는 날: 날짜가 붙박인 축일, 같은 날의 다른 예식(성탄 새벽, 부활 전야·저녁, 종려 행진), 추수감사절 */
const OPTIONAL =
  /^(Presentation of the Lord|Annunciation of the Lord|Visitation of Mary to Elizabeth|Holy Cross|All Saints Day|Holy Name of Jesus|Nativity of the Lord - Proper II|Liturgy of the Palms|Easter Vigil|Easter Evening|.*Thanksgiving.*)$/;

const dailies = []; // { letter, first, days: Map<date, { name } | { cites }> }
const sundays = new Map(); // letter → Map<이름, { first, psalm, second, gospel }>

for (const file of readdirSync(dir).filter((f) => f.endsWith('.html')).sort()) {
  const html = readFileSync(join(dir, file), 'utf8');
  if (html.includes('class="daily-readings-list"')) {
    const letter = /<strong>Year ([ABC])<\/strong>/.exec(html)?.[1];
    if (!letter) throw new Error(`${file}: 해 글자를 찾지 못했습니다`);
    const days = new Map();
    for (const [, id, body] of html.matchAll(/<li class="reading" id="(\d{8})">([\s\S]*?)<\/li>/g)) {
      const date = `${id.slice(4)}-${id.slice(0, 2)}-${id.slice(2, 4)}`;
      const name = /liturgical-day-name">([\s\S]*?)<\/span>/.exec(body)?.[1];
      // 성령강림 후에는 이어 읽기(semi-continuous)가 먼저, 맞춰 읽기(complementary)가 뒤에 온다.
      const cites = titles(body.split('complementary-verse')[0]);
      if (!name && !cites.length) throw new Error(`${file} ${date}: 본문도 이름도 없습니다`);
      // 한 날에 여럿이 걸리면 하나만 쓴다: 평일 본문이나 주일이 먼저, 겹쳐 오는 축일·다른 시간의 예식(OPTIONAL)은 뒤로.
      const entry = name ? { name: text(name) } : { cites };
      const held = days.get(date);
      if (!held || (OPTIONAL.test(held.name ?? '') && !OPTIONAL.test(entry.name ?? ''))) days.set(date, entry);
    }
    dailies.push({ letter, first: [...days.keys()].sort()[0], days });
  } else if (html.includes('First reading')) {
    const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1].replace(/title="[^"]*"/g, ''));
    const letter = /All Seasons Year ([ABC])/.exec(text(rows[0] ?? ''))?.[1];
    if (!letter) throw new Error(`${file}: 해 글자를 찾지 못했습니다`);
    const table = new Map();
    for (const row of rows) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
      const name = /<a [^>]*>([\s\S]*?)<\/a>/.exec(cells[0] ?? '')?.[1];
      if (cells.length < 5 || !name) continue;
      // 칸 → 본문 묶음(빈 줄로 나뉨) → 갈래("or"로 나뉨)
      const groups = (cell) =>
        cell
          .split(/<br>\s*<br>/)
          .map((g) => g.split(/<strong>\s*or\s*<\/strong>/).map(text).map((t) => t.replace(/^\*\s*/, '')).filter(Boolean))
          .filter((g) => g.length);
      const [c1, c2, c3, c4] = cells.slice(1, 5).map(groups);
      // 성령강림 후에는 첫 칸에 구약과 시편이 함께 있고(이어 읽기), 둘째 칸은 맞춰 읽기 쪽이다.
      const entry = c1.length >= 2 ? { first: c1[0], psalm: c1[1] } : { first: c1[0] ?? [], psalm: c2[0] ?? [] };
      Object.assign(entry, { second: c3[0] ?? [], gospel: c4[0] ?? [] });
      const key = text(name);
      if (!table.has(key)) table.set(key, entry);
    }
    sundays.set(letter, table);
  }
}
for (const letter of 'ABC') if (!sundays.has(letter)) throw new Error(`주일 본문 표가 없습니다: ${letter}해`);
dailies.sort((a, b) => (a.first < b.first ? -1 : 1));

// ── 날의 이름 ───────────────────────────────────────────
const ORDINALS = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째'];
function ordinal(n) {
  if (n <= 10) return ORDINALS[n - 1];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  if (ones === 0) return tens === 2 ? '스무째' : `${['', '열', '스물'][tens]}째`;
  return `${['', '열', '스물'][tens]}${['', '한', '두', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'][ones]}째`;
}
const NTH = { First: 1, Second: 2, Third: 3, Fourth: 4, Fifth: 5, Sixth: 6, Seventh: 7, Eighth: 8, Ninth: 9 };
const NAMES = {
  'Nativity of the Lord - Proper I': '성탄 전야',
  'Nativity of the Lord - Proper II': '성탄일',
  'Nativity of the Lord - Proper III': '성탄일',
  'Holy Name of Jesus': '새해 첫날 · 예수의 이름',
  "New Year's Day": '새해 첫날',
  'Epiphany of the Lord': '주현절',
  'Baptism of the Lord': '주님의 세례 주일',
  'Presentation of the Lord': '주님의 봉헌',
  'Transfiguration Sunday': '산상변모 주일',
  'Ash Wednesday': '재의 수요일',
  'Annunciation of the Lord': '주님의 탄생 예고',
  'Liturgy of the Palms': '종려주일',
  'Liturgy of the Passion': '종려주일',
  'Sixth Sunday in Lent': '종려주일',
  'Monday of Holy Week': '고난주간 월요일',
  'Tuesday of Holy Week': '고난주간 화요일',
  'Wednesday of Holy Week': '고난주간 수요일',
  'Maundy Thursday': '성목요일',
  'Good Friday': '성금요일',
  'Holy Saturday': '성토요일',
  'Resurrection of the Lord': '부활주일',
  'Ascension of the Lord': '승천일',
  'Day of Pentecost': '성령강림주일',
  'Trinity Sunday': '삼위일체 주일',
  'Visitation of Mary to Elizabeth': '마리아의 엘리사벳 방문',
  'Holy Cross': '성 십자가의 날',
  'All Saints Day': '모든 성도의 날',
  'Reign of Christ - Proper 29 (34)': '왕이신 그리스도 주일',
};
const dayNumber = (date) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8)) / 86_400_000;

function koreanName(name, date, year) {
  if (NAMES[name]) return NAMES[name];
  let m;
  if ((m = /^(\w+) Sunday of Advent$/.exec(name))) return `대림절 ${ordinal(NTH[m[1]])} 주일`;
  if ((m = /^(\w+) Sunday after Christmas Day$/.exec(name))) return `성탄 후 ${ordinal(NTH[m[1]])} 주일`;
  if ((m = /^(\w+) Sunday after the Epiphany$/.exec(name))) return `주현절 후 ${ordinal(NTH[m[1]])} 주일`;
  if ((m = /^(\w+) Sunday in Lent$/.exec(name))) return `사순절 ${ordinal(NTH[m[1]])} 주일`;
  if ((m = /^(\w+) Sunday of Easter$/.exec(name))) return `부활절 ${ordinal(NTH[m[1]])} 주일`;
  if (/^Proper \d+ \(\d+\)$/.test(name)) {
    const pentecost = [...year.days].find(([, d]) => d.name === 'Day of Pentecost')?.[0];
    if (!pentecost) throw new Error(`성령강림주일을 찾지 못했습니다: ${date}`);
    return `성령강림 후 ${ordinal((dayNumber(date) - dayNumber(pentecost)) / 7)} 주일`;
  }
  throw new Error(`날의 이름을 옮기지 못했습니다: "${name}" (${date})`);
}

// ── 날짜별로 모으기 ─────────────────────────────────────
const SKIP = /Thanksgiving/;
const out = {};
let named = 0;
for (let n = dayNumber(FROM); n <= dayNumber(TO); n++) {
  const date = new Date(n * 86_400_000).toISOString().slice(0, 10);
  // 교회력 두 해가 겹치는 날(대림절 직전 목~토)은 새 해의 준비 본문이 맞다. 뒤의 해부터 본다.
  const hits = dailies.filter((y) => y.days.has(date) && !SKIP.test(y.days.get(date).name ?? '')).reverse();
  const year = hits.find((y) => y.days.get(date).cites) && hits[0].days.get(date).name ? hits.find((y) => y.days.get(date).cites) : hits[0];
  if (!year) throw new Error(`${date}: 원천에 이 날이 없습니다. 이 날을 덮는 해의 평일 페이지를 받아 두세요.`);
  const day = year.days.get(date);

  if (day.cites) {
    out[date] = { r: day.cites.map((c) => pick([c], date)).filter(Boolean) };
  } else {
    // 종려주일은 수난 예식의 본문을 쓴다(구약·시편·서신·복음이 다 있는 쪽).
    const key = /Palms|Sixth Sunday in Lent/.test(day.name) ? 'Liturgy of the Passion' : day.name;
    const entry = sundays.get(year.letter).get(key);
    if (!entry) throw new Error(`${date}: 주일 표에 "${day.name}"이 없습니다 (${year.letter}해)`);
    const r = ['first', 'psalm', 'second', 'gospel'].map((slot) => pick(entry[slot], `${date} ${slot}`)).filter(Boolean);
    out[date] = { n: koreanName(day.name, date, year), r };
    named++;
  }
  if (out[date].r.length < 2) errors.push(`${date}: 본문이 ${out[date].r.length}개뿐입니다`);
}

if (errors.length) {
  for (const e of errors) console.error(`오류: ${e}`);
  console.error(`오류 ${errors.length}건. content/lectionary.json은 그대로 둡니다.`);
  process.exit(1);
}

const data = {
  meta: {
    title: '매일, 함께 — 성서정과(날짜별 본문)',
    source:
      'Revised Common Lectionary (1992)와 Revised Common Lectionary Daily Readings (2005), Consultation on Common Texts. 밴더빌트 신학도서관 lectionary.library.vanderbilt.edu에서 본문 범위만 옮김(2026-12-04).',
    copyright: 'Revised Common Lectionary Daily Readings, copyright © 2005 Consultation on Common Texts. Augsburg Fortress.',
    range: { from: FROM, to: TO },
    shape: 'days[날짜] = { n: 주일·절기의 날 이름(평일에는 없음), r: 본문 범위(src/core/ref.ts 문법) }. 평일은 시편·구약·신약, 주일과 절기의 날은 구약(부활절기에는 사도행전)·시편·서신·복음 순.',
    rules: [
      '성령강림 후 기간은 이어 읽기(semi-continuous) 갈래.',
      '"또는"으로 갈린 본문은 첫째 것, 외경이면 정경인 것.',
      '괄호 속 선택 구절은 넣어 읽고, 절의 반쪽 표시(a·b·c)는 떼고 그 절을 다 읽는다.',
      '한 날에 여럿이 걸리면 평일 본문이나 주일을 쓴다: 종려주일은 수난 예식, 성탄일은 낮 예식(요 1장), 부활주일은 낮 예식, 1월 1일은 새해 첫날. 날짜가 붙박인 축일(주님의 봉헌·탄생 예고·마리아의 방문·성 십자가·모든 성도의 날)과 추수감사절(미국·캐나다)은 쓰지 않는다.',
      '손으로 고치지 않는다. scripts/build-lectionary.mjs로 다시 만든다.',
    ],
  },
  days: out,
};
writeFileSync(new URL('content/lectionary.json', root), JSON.stringify(data, null, 1) + '\n');

for (const w of warnings) console.log(`주의: ${w}`);
const counts = Object.values(out).reduce((c, d) => ((c[d.r.length] = (c[d.r.length] ?? 0) + 1), c), {});
console.log(`content/lectionary.json: ${Object.keys(out).length}일 (${FROM} ~ ${TO}), 주일·절기의 날 ${named}일, 본문 수별 ${JSON.stringify(counts)}`);
