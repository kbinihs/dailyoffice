// 홈(design.md 1절): 오늘의 인용, 오늘의 기도, 오늘의 말씀. 앱을 열면 첫 화면 모션 뒤 여기로 온다.
import { type DateKey, formatKo } from '../core/date.ts';
import { OFFICE_IDS, type OfficeId, officeAt } from '../core/office.ts';
import { type SeasonTurn, resolve, seasonTurn } from '../core/resolve.ts';
import { discourseTitle, homeQuote, offices } from '../data/content.ts';
import * as store from '../data/store.ts';
import { lectionaryOf, lectionaryYear, refLabel } from '../reading/lectionary.ts';
import { h, icon, phrases, pressable } from '../ui.ts';

/** 시간대 타일의 선 아이콘: 해 뜸, 한낮의 해, 달 */
const GLYPH: Record<OfficeId, string> = { morning: 'wb_twilight', midday: 'sunny', evening: 'bedtime' };

export function renderHome(root: HTMLElement, date: DateKey): void {
  const r = resolve(date);
  // 절기 이름은 평상시에도 보인다(주현절 후·성령강림절 후). 칩의 색이 그날의 전례색이고, 아래 한 줄이 그 뜻.
  const dateLine = h('p', { class: 'date-line' }, formatKo(date), h('span', { class: 'season' }, r.tone.name));
  // 절기가 바뀌는 날 하루는 한 줄 설명 자리에 새 절기를 여는 카드가 놓인다
  const turn = seasonTurn(date);
  const season = turn ? turnCard(date, turn) : h('p', { class: 'season-desc' }, r.tone.desc);

  root.append(h('div', { class: 'home' }, dateLine, season, quoteHero(date), prayerCard(date), readingCard(date)));
}

/** 새 절기의 이름과 뜻, 언제까지인지. 절기 색을 켰으면 어제의 색에서 오늘의 색으로 번지는 띠도. */
function turnCard(date: DateKey, turn: SeasonTurn): HTMLElement {
  const [, month, day] = turn.until.split('-').map(Number);
  const card = h(
    'section',
    { class: 'turn', 'aria-label': '새 절기' },
    h('p', { class: 'turn-eyebrow' }, turn.until === date ? '오늘 하루' : `오늘부터 ${month}월 ${day}일까지`),
    h('h2', null, turn.to.name),
    h('p', { class: 'turn-desc' }, ...phrases(turn.to.desc)),
  );
  if (store.settings().seasonColor) {
    card.append(
      h(
        'div',
        { class: 'turn-band', role: 'img', 'aria-label': `${turn.from.name}에서 ${turn.to.name}로` },
        // 띠 전체가 오늘의 색, 그 위 왼쪽에 어제의 색이 옅어지며 얹힌다(색은 data-tone이 정한다)
        h('span', { class: 'turn-bar', 'data-tone': turn.to.color }, h('span', { class: 'turn-bar-was', 'data-tone': turn.from.color })),
        h('span', { class: 'turn-from' }, turn.from.name),
        h('span', { class: 'turn-to' }, turn.to.name),
      ),
    );
  }
  // 대림절 첫째 주일은 교회력의 새해: 성서정과의 해가 바뀐다
  if (turn.to.id === 'advent' && lectionaryOf(date)) {
    const { gospel } = lectionaryYear(Number(date.slice(0, 4)));
    card.append(h('p', { class: 'turn-note' }, `교회력의 새해가 시작됩니다. 이 한 해 주일에는 ${gospel}을 중심으로 읽습니다.`));
  }
  return card;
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
