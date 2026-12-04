// 홈(design.md 1절): 오늘의 인용, 오늘의 기도, 오늘의 말씀. 앱을 열면 첫 화면 모션 뒤 여기로 온다.
import { type DateKey, formatKo } from '../core/date.ts';
import { OFFICE_IDS, type OfficeId, officeAt } from '../core/office.ts';
import { resolve } from '../core/resolve.ts';
import { discourseTitle, homeQuote, offices } from '../data/content.ts';
import * as store from '../data/store.ts';
import { lectionaryOf, refLabel } from '../reading/lectionary.ts';
import { h, icon, pressable } from '../ui.ts';

/** 시간대 타일의 선 아이콘: 해 뜸, 한낮의 해, 달 */
const GLYPH: Record<OfficeId, string> = { morning: 'wb_twilight', midday: 'sunny', evening: 'bedtime' };

export function renderHome(root: HTMLElement, date: DateKey): void {
  const r = resolve(date);
  // 절기 이름은 평상시에도 보인다(주현절 후·성령강림절 후). 칩의 색이 그날의 전례색이고, 아래 한 줄이 그 뜻.
  const dateLine = h('p', { class: 'date-line' }, formatKo(date), h('span', { class: 'season' }, r.tone.name));
  const seasonDesc = h('p', { class: 'season-desc' }, r.tone.desc);

  root.append(h('div', { class: 'home' }, dateLine, seasonDesc, quoteHero(date), prayerCard(date), readingCard(date)));
}

function quoteHero(date: DateKey): HTMLElement {
  const quote = homeQuote(date);
  return h(
    'section',
    { class: 'quote', 'aria-label': '오늘의 인용' },
    h('p', { class: 'quote-eyebrow' }, `매튜 헨리 · ${discourseTitle(quote)}`),
    h('blockquote', null, quote.ko),
    h('p', { class: 'quote-anchor' }, `${quote.anchor.krv} `, h('cite', null, `— ${quote.anchor.label}`)),
  );
}

function prayerCard(date: DateKey): HTMLElement {
  const now = officeAt();
  const slots = h('div', { class: 'slots' });
  for (const office of OFFICE_IDS) {
    const done = store.isChecked(date, office);
    const name = offices[office].name;
    const state = done ? '마침' : office === now ? '지금' : '';
    const slot = pressable(
      h(
        'a',
        {
          class: `slot${office === now ? ' now' : ''}${done ? ' done' : ''}`,
          href: `#/pray/${office}`,
          'aria-label': state ? `${name}, ${state}` : name,
        },
        done ? h('span', { class: 'badge' }, icon('check_circle')) : null,
        name,
        h('span', { class: 'glyph' }, icon(GLYPH[office])),
      ),
    );
    slots.append(slot);
  }
  return h('section', { class: 'card' }, h('h2', null, '오늘의 기도'), slots);
}

/** 오늘의 성서정과 본문을 한 줄씩. 주일·절기의 날에는 날의 이름을, 읽었으면 그것도 아래 한 줄에. */
function readingCard(date: DateKey): HTMLElement {
  const day = lectionaryOf(date);
  if (!day) {
    return h('section', { class: 'card' }, h('h2', null, '오늘의 말씀'), h('p', { class: 'card-meta' }, '오늘 본문은 아직 준비되지 않았습니다.'));
  }
  const lines = day.readings.map((r) => refLabel(r.ref).long);
  const meta = [day.name, store.isRead(date) ? '읽었습니다' : null].filter(Boolean).join(' · ');
  // 기도 카드의 타일처럼 카드 전체가 누르는 곳 하나. 낭독기는 링크 이름 한 줄로 읽는다.
  return pressable(
    h(
      'a',
      { class: 'card card-link', href: '#/read', 'aria-label': `오늘의 말씀, ${lines.join(', ')}${meta ? `, ${meta}` : ''}` },
      h('div', { class: 'card-head' }, h('h2', null, '오늘의 말씀'), icon('chevron_right')),
      h('ul', { class: 'card-readings' }, ...lines.map((line) => h('li', { class: 'card-reading' }, line))),
      meta ? h('p', { class: 'card-meta' }, meta) : null,
    ),
  );
}
