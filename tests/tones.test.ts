// 절기 색 토큰(style.css [data-tone])의 명암비. 글자와 바탕의 쌍이 모두 WCAG AA(4.5:1)를 넘어야 한다.
// 디자인 원칙(design.md 8절): 명암비 AA, 강조는 색만으로 하지 않는다.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import seasonsJson from '../content/seasons.json' with { type: 'json' };
import { parseKey, toKey } from '../src/core/date.ts';
import { seasonTurn } from '../src/core/resolve.ts';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const TONES = [...new Set(seasonsJson.tones.map((t) => t.color))];

/** `selector {` 블록 안의 --md-sys-color-* 값 */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `style.css에 ${selector} 블록이 없습니다`);
  const end = css.indexOf('}', start);
  const out: Record<string, string> = {};
  for (const m of css.slice(start, end).matchAll(/--md-sys-color-([\w-]+):\s*(#[0-9a-f]{6})/gi)) out[m[1]] = m[2].toLowerCase();
  return out;
}

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** 반투명한 면(top을 t만큼)과 그 뒤(under)가 겹쳐 보이는 색 */
function mix(top: string, under: string, t: number): string {
  const channel = (hex: string, i: number): number => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(channel(top, i) * t + channel(under, i) * (1 - t)).toString(16).padStart(2, '0')).join('')}`;
}

/** 글자 토큰과 그 바탕 토큰 */
const PAIRS: [string, string][] = [
  ['primary', 'surface'],
  ['on-primary', 'primary'],
  ['on-primary-container', 'primary-container'],
  ['on-secondary-container', 'secondary-container'],
  ['on-surface', 'surface'],
  ['on-surface-variant', 'surface'],
  ['on-surface-variant', 'surface-container-high'],
];

function check(label: string, base: Record<string, string>, tone: Record<string, string>): void {
  const all = { ...base, ...tone };
  for (const [fg, bg] of PAIRS) {
    const ratio = contrast(all[fg], all[bg]);
    assert.ok(ratio >= 4.5, `${label}: ${fg} on ${bg} = ${ratio.toFixed(2)} (${all[fg]} / ${all[bg]})`);
  }
}

describe('절기 색 명암비', () => {
  const lightBase = tokens(':root');
  const darkBase = tokens(":root[data-theme='dark']");

  test('기본 팔레트', () => {
    check('light', lightBase, {});
    check('dark', darkBase, {});
  });

  for (const tone of TONES) {
    test(`${tone}: 밝음·어두움 모두 AA`, () => {
      const light = tokens(`:root[data-tone='${tone}']`);
      const dark = tokens(`:root[data-theme='dark'][data-tone='${tone}']`);
      assert.ok(light.primary && dark.primary, `${tone} 토큰이 없습니다`);
      check(`${tone} light`, lightBase, light);
      check(`${tone} dark`, darkBase, dark);
      // 자동 밝기(기기 설정)일 때도 같은 값으로 어두워져야 한다
      const auto = tokens(`:root:not([data-theme='light'])[data-tone='${tone}']`);
      assert.deepEqual(auto, dark, `${tone}: 자동 어둡게와 설정 어둡게의 토큰이 다릅니다`);
      // 밝음 블록이 정한 토큰은 어두움 블록도 모두 정해야 한다(아니면 어두운 화면에 밝은 값이 남는다)
      assert.deepEqual(Object.keys(dark).sort(), Object.keys(light).sort(), `${tone}: 밝음·어두움 토큰 목록이 다릅니다`);
    });
  }

  // 화면의 절기 색(뿌리의 data-tone) 안에, 다른 절기의 색을 가진 요소(data-tone을 붙인 띠·면)가 놓이는 자리들
  const themes = [
    { name: 'light', base: lightBase, of: (tone: string) => tokens(`:root[data-tone='${tone}']`) },
    { name: 'dark', base: darkBase, of: (tone: string) => tokens(`:root[data-theme='dark'][data-tone='${tone}']`) },
  ];

  test('달력의 절기 띠: 어느 절기의 화면에서든 대화창 면 위에서 3:1 이상', () => {
    for (const { name, base, of } of themes) {
      for (const screen of TONES) {
        // 대화창(md-dialog)의 면은 surface-container-high. 흰색·검정 절기는 면도 바꾼다
        const surface = { ...base, ...of(screen) }['surface-container-high'];
        for (const band of TONES) {
          const ratio = contrast(of(band).primary, surface);
          assert.ok(ratio >= 3, `${name}, ${screen} 화면의 ${band} 띠 = ${ratio.toFixed(2)}`);
        }
      }
    }
  });

  test('떠 있는 하단 탭(유리): 뒤에 무엇이 와도 탭 이름이 AA', () => {
    // .navbar의 면은 surface-container를 --app-glass-tint만큼만 깔고 나머지는 뒤가 비친다.
    // 뒤에 올 수 있는 면: 본문 글자색으로 꽉 찬 면(이론상 최악), 주색 면(인용 카드·채운 단추), 보통 면
    const tint = Number(/--app-glass-tint:\s*(\d+)%/.exec(css)?.[1]) / 100;
    assert.ok(tint > 0 && tint <= 1, 'style.css에 --app-glass-tint가 없습니다');
    for (const { name, base, of } of themes) {
      for (const tone of [null, ...TONES]) {
        const all = { ...base, ...(tone ? of(tone) : {}) };
        for (const behind of ['on-surface', 'primary', 'surface']) {
          const ratio = contrast(all['on-surface-variant'], mix(all['surface-container'], all[behind], tint));
          assert.ok(ratio >= 4.5, `${name}, ${tone ?? '기본'}, 뒤가 ${behind}: 탭 이름 = ${ratio.toFixed(2)}`);
        }
      }
    }
  });

  // 한 해에 실제로 일어나는 색의 넘어감(어제 → 오늘)
  const turns = new Map<string, [string, string]>();
  for (let n = parseKey('2026-01-01'); n <= parseKey('2030-12-31'); n++) {
    const turn = seasonTurn(toKey(n));
    if (turn) turns.set(`${turn.from.color}→${turn.to.color}`, [turn.from.color, turn.to.color]);
  }

  test('절기가 바뀌는 날의 첫 화면: 오늘의 글자색이 어제의 면 위에서도 AA', () => {
    // style.css의 --app-splash-bg / --app-on-splash: 밝게는 primary / on-primary, 어둡게는 primary-container / on-primary-container
    const splash = { light: ['primary', 'on-primary'], dark: ['primary-container', 'on-primary-container'] } as const;
    assert.ok(turns.size >= 8, `넘어감이 ${turns.size}가지뿐입니다`);
    for (const { name, base, of } of themes) {
      const [bg, fg] = splash[name as 'light' | 'dark'];
      for (const [label, [from, to]] of turns) {
        const ratio = contrast({ ...base, ...of(to) }[fg], { ...base, ...of(from) }[bg]);
        assert.ok(ratio >= 4.5, `${name}, ${label}: ${fg} on 어제의 ${bg} = ${ratio.toFixed(2)}`);
      }
    }
  });

  test('절기가 바뀌는 날의 홈 카드: 어제와 오늘의 띠가 카드 면(primary-container) 위에서 3:1 이상', () => {
    for (const { name, base, of } of themes) {
      for (const [label, [from, to]] of turns) {
        const card = { ...base, ...of(to) }['primary-container'];
        for (const bar of [from, to]) {
          const ratio = contrast(of(bar).primary, card);
          assert.ok(ratio >= 3, `${name}, ${label}: ${bar} 띠 on 오늘의 primary-container = ${ratio.toFixed(2)}`);
        }
      }
    }
  });
});
