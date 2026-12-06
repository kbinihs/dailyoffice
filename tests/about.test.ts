// 화면 설명(content/about.json): 홈·기도·말씀의 정보 단추가 띄우는 글. 글이 규칙과 다른 데이터에 어긋나지 않는지 본다.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import aboutJson from '../content/about.json' with { type: 'json' };
import seasonsJson from '../content/seasons.json' with { type: 'json' };
import { parseRefs } from '../src/core/ref.ts';
import { type BookText, versesOf } from '../src/data/bible.ts';

type Block = string | { terms: { term: string; text: string }[] };
const SCREENS = ['home', 'pray', 'read'] as const;
const about = aboutJson as unknown as Record<(typeof SCREENS)[number], { label: string; title: string; body: Block[] }>;

/** 화면에 보이는 글 전부(제목, 문단, 목록의 이름과 뜻) */
function texts(id: (typeof SCREENS)[number]): string[] {
  const { title, body } = about[id];
  return [title, ...body.flatMap((b) => (typeof b === 'string' ? [b] : b.terms.flatMap((t) => [t.term, t.text])))];
}

describe('화면 설명', () => {
  test('홈·기도·말씀에 단추 이름과 제목, 글이 있다', () => {
    for (const id of SCREENS) {
      assert.ok(about[id].label.endsWith(' 설명'), `${id}: ${about[id].label}`);
      assert.ok(about[id].title, id);
      assert.ok(about[id].body.length >= 3, id);
      for (const text of texts(id)) assert.ok(text.trim() === text && text.length > 0, `${id}: "${text}"`);
    }
  });

  test('가족을 가리키는 말을 쓰지 않는다(CLAUDE.md 규칙 4)', () => {
    for (const id of SCREENS) for (const text of texts(id)) assert.doesNotMatch(text, /가족|가정|부모|자녀|배우자|아이/, `${id}: ${text}`);
  });

  test('교회력의 절기 이름은 seasons.json과 같고, 한 해의 차례대로다', () => {
    const terms = about.home.body.flatMap((b) => (typeof b === 'string' ? [] : b.terms.map((t) => t.term)));
    const names = new Set(seasonsJson.tones.map((t) => t.name));
    for (const term of terms) assert.ok(names.has(term), `seasons.json에 없는 절기 이름: ${term}`);
    assert.deepEqual(terms, ['대림절', '성탄절', '주현절 후', '사순절', '고난주간', '부활절', '성령강림일', '성령강림절 후']);
  });

  test('따옴표로 옮긴 성경은 개역한글 그대로다(규칙 5)', () => {
    const psalms: BookText = JSON.parse(readFileSync(new URL('../public/bible/krv/Ps.json', import.meta.url), 'utf8'));
    const quoted = about.pray.body.filter((b) => typeof b === 'string').join(' ').match(/"([^"]+)"[^(]*\(시편 55:17\)/);
    assert.ok(quoted, '시편 55:17 인용을 찾지 못했습니다');
    const verse = versesOf(psalms, parseRefs('Ps 55:17')[0]).map((v) => v.text).join(' ');
    assert.ok(verse.includes(quoted[1]), `개역한글 시편 55:17("${verse}")에 없는 말: ${quoted[1]}`);
  });

  test('정보 단추의 아이콘이 글꼴 요청에 들어 있다', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const names = /icon_names=([a-z_,]+)/.exec(html)![1].split(',');
    assert.ok(names.includes('info'));
    assert.deepEqual(names, [...names].sort(), 'icon_names는 알파벳 순');
  });
});
