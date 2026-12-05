// 말씀 화면(design.md 6.2): 그날의 성서정과 본문.
// 위의 탭은 그날 본문들의 이름이고, 본문은 한 스크롤에 이어 싣는다. 탭을 누르면 그 본문으로 건너뛰고, 읽어 내려가면 탭이 따라온다.
// 상단 바의 달력 단추로 다른 날을 고른다. #/read (오늘)  #/read/YYYY-MM-DD (고른 날)
import { type DateKey, WEEKDAYS_KO, dayNumber, formatKo, parseKey, toKey, weekdayOf } from '../core/date.ts';
import type { Passage } from '../core/ref.ts';
import { type Tone, resolve, toneOf } from '../core/resolve.ts';
import type { PassageText } from '../data/bible.ts';
import * as store from '../data/store.ts';
import { LECTIONARY_RANGE, type Lection, type LectionaryDay, lectionaryOf, monthCells, refLabel } from '../reading/lectionary.ts';
import { OTHER_VERSIONS, otherVersionUrl } from '../reading/versions.ts';
import { doneFab, fillPassages, h, icon, linkItem, openDialog, pressable } from '../ui.ts';

/** 주소가 가리키는 날. 날짜가 아니거나 없는 날짜면(옛 주소 #/read/missed 등) 오늘 */
function viewedDate(today: DateKey, params: string[]): DateKey {
  const [candidate] = params;
  try {
    parseKey(candidate ?? '');
    return candidate;
  } catch {
    return today;
  }
}

const hrefOf = (date: DateKey, today: DateKey) => (date === today ? '#/read' : `#/read/${date}`);

export function renderRead(root: HTMLElement, today: DateKey, params: string[] = []): void {
  const date = viewedDate(today, params);
  const day = lectionaryOf(date);
  if (!day) {
    renderEmpty(root, today, date);
    return;
  }

  const sections = day.readings.map(lection);
  root.append(tabs(day, sections), ...head(today, date, day), h('div', { class: 'scripture' }, ...sections));

  const todays = date === today ? null : lectionaryOf(today);
  if (todays) {
    root.append(h('div', { class: 'after' }, linkItem('#/read', '오늘의 말씀', todays.readings.map((r) => refLabel(r.ref).head).join(' · '))));
  }
  root.append(
    doneFab(
      '읽었습니다',
      () => store.isRead(date),
      (done) => store.setRead(date, done),
    ),
  );
}

/** 상단 바의 달력 단추(말씀 화면에서만, 설정 단추 왼쪽) */
export function calendarButton(today: DateKey, params: string[]): HTMLElement {
  const button = h('md-icon-button', { 'aria-label': '달력에서 날짜 고르기', 'aria-haspopup': 'dialog' }, icon('calendar_month'));
  button.addEventListener('click', () => openCalendar(today, viewedDate(today, params)));
  return button;
}

/** 날짜와 날의 이름(주일·절기의 날) 또는 절기 이름. 오늘이 아니면 오늘로 돌아가는 단추가 앞선다. */
function head(today: DateKey, date: DateKey, day: LectionaryDay | null): HTMLElement[] {
  const nodes: HTMLElement[] = [];
  if (date !== today) {
    nodes.push(h('p', { class: 'back' }, h('md-text-button', { href: '#/read' }, icon('arrow_back', 'icon'), '오늘 말씀으로')));
  }
  nodes.push(dateLine(date, day?.name ?? resolve(date).tone.name));
  return nodes;
}

/** 날짜 줄과 칩. 낭독기에는 둘 사이를 끊어 읽힌다("…금요일, 대림절"). */
function dateLine(date: DateKey, name: string): HTMLElement {
  return h('h2', { class: 'date-line read-date', 'aria-label': `${formatKo(date)}, ${name}` }, formatKo(date), h('span', { class: 'season' }, name));
}

/**
 * 본문 이름 탭. 윗줄은 책, 아랫줄은 장과 절("시편" / "85:1-2, 8-13"). 낭독기에는 이어 쓴 이름("시편 85편 1-2절, 8-13절")으로 읽힌다.
 * 탭은 화면을 갈아 끼우지 않고 그 본문으로 건너뛴다. 스크롤을 따라 지금 읽는 본문의 탭이 켜진다.
 */
function tabs(day: LectionaryDay, sections: HTMLElement[]): HTMLElement {
  const bar = h('md-tabs', { class: 'lections', 'aria-label': '이날의 본문' });
  // 건너뛰는 동안에는 지나가는 본문마다 탭이 깜박이지 않게 따라가기를 멈춘다.
  let pausedUntil = 0;

  const jump = (index: number) => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const title = sections[index].querySelector('h3')!;
    pausedUntil = performance.now() + (reduced ? 100 : 900);
    if (index === 0) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    else title.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    title.focus({ preventScroll: true });
  };

  day.readings.forEach((reading, index) => {
    const label = refLabel(reading.ref);
    const tab = h(
      'md-primary-tab',
      { 'aria-label': label.long, ...(index === 0 ? { active: '' } : {}) },
      h('span', { class: 'tab-label' }, h('span', { class: 'tab-book' }, label.book), h('span', { class: 'tab-ref' }, label.ref)),
    );
    // md-tabs의 change는 코드로 탭을 바꿀 때도 나므로, 건너뛰기는 누를 때에만 한다(켜진 탭을 다시 눌러도 그 본문 처음으로).
    tab.addEventListener('click', () => jump(index));
    bar.append(tab);
  });

  const follow = () => {
    // 화면을 떼는 신호가 따로 없다. 다시 그려져 이 탭 줄이 문서에서 빠졌으면 스스로 그만둔다.
    if (!bar.isConnected) {
      window.removeEventListener('scroll', follow);
      return;
    }
    if (performance.now() < pausedUntil) return;
    const line = bar.getBoundingClientRect().bottom + 24;
    let current = 0;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= line) current = index;
    });
    // 마지막 본문이 짧으면 꼭대기까지 못 올라온다. 바닥에 닿으면 마지막 탭.
    const page = document.documentElement;
    if (window.scrollY > 0 && window.innerHeight + window.scrollY >= page.scrollHeight - 2) current = sections.length - 1;
    if (bar.activeTabIndex !== current) bar.activeTabIndex = current;
  };
  window.addEventListener('scroll', follow, { passive: true });
  return bar;
}

/** 본문 하나: 이름, 다른 역본 칩, 말씀. 본문마다 따로 불러와 한 책을 못 받아도 나머지는 보인다. */
function lection(reading: Lection): HTMLElement {
  const label = refLabel(reading.ref);
  const text = h('div', { class: 'lection-text' });
  fillPassages(text, reading.passages, verses);
  return h('section', { class: 'chapter' }, h('h3', { tabindex: '-1' }, label.long), otherVersions(reading.passages[0], label.head), text);
}

/** 절들. 범위가 끊기면 띄우고(1-2절, 8-13절), 장이 바뀌면 작은 줄로 알린다(62장). */
function verses(texts: PassageText[]): Node[] {
  const out: Node[] = [];
  texts.forEach((p, i) => {
    const previous = texts[i - 1];
    const newChapter = previous !== undefined && previous.chapter !== p.chapter;
    if (newChapter) out.push(h('p', { class: 'chapter-mark' }, `${p.chapter}${p.book === 'Ps' ? '편' : '장'}`));
    p.verses.forEach((v, j) => {
      const gap = j === 0 && previous !== undefined && !newChapter;
      out.push(h('p', { class: gap ? 'verse gap' : 'verse' }, h('span', { class: 'vn' }, String(v.verse)), v.text));
    });
  });
  return out;
}

/** 같은 장을 다른 역본으로 여는 칩(대한성서공회 페이지, 새 창). 본문은 앱에 싣지 않는다. 장을 넘는 본문은 첫 장으로 연다. */
function otherVersions(p: Passage, name: string): HTMLElement {
  return h(
    'div',
    { class: 'versions' },
    ...OTHER_VERSIONS.map((v) =>
      h(
        'md-assist-chip',
        {
          label: v.name,
          href: otherVersionUrl(p.book, p.chapter, v.id),
          target: '_blank',
          'aria-label': `${name}, ${v.name}으로 보기(새 창)`,
        },
        icon('open_in_new', 'icon'),
      ),
    ),
  );
}

/** 본문이 실려 있지 않은 날(달력으로는 못 오고, 주소를 직접 넣거나 기간이 지난 뒤) */
function renderEmpty(root: HTMLElement, today: DateKey, date: DateKey): void {
  const month = (key: DateKey) => `${Number(key.slice(0, 4))}년 ${Number(key.slice(5, 7))}월`;
  const action =
    date !== today && lectionaryOf(today)
      ? h('md-filled-tonal-button', { href: '#/read' }, '오늘 말씀으로')
      : h('md-filled-tonal-button', null, '달력 열기');
  if (!action.hasAttribute('href')) action.addEventListener('click', () => openCalendar(today, date));
  root.append(
    dateLine(date, resolve(date).tone.name),
    h('p', { class: 'read-empty' }, '이날의 본문은 아직 준비되지 않았습니다.'),
    h('p', { class: 'hint' }, `본문은 ${month(LECTIONARY_RANGE.from)}부터 ${month(LECTIONARY_RANGE.to)}까지 실려 있습니다.`),
    h('div', { class: 'actions' }, action),
  );
}

/**
 * 말씀 달력(대화창). 달은 대화창 안에서 넘기고 주소는 바꾸지 않는다. 날짜를 누르면 닫히고 그날 본문으로 간다.
 * 읽은 날은 면과 점, 주일과 절기의 날은 굵은 주색, 오늘은 고리, 지금 보는 날은 채운 면.
 */
function openCalendar(today: DateKey, viewing: DateKey): void {
  const first = LECTIONARY_RANGE.from.slice(0, 7);
  const last = LECTIONARY_RANGE.to.slice(0, 7);
  const clamp = (ym: string) => (ym < first ? first : ym > last ? last : ym);
  let shown = clamp(viewing.slice(0, 7));

  const title = h('div', { class: 'month' });
  const grid = h('div', { class: 'calendar' });
  // 절기의 띠와 범례는 절기 색을 켰을 때만(설정)
  const banded = store.settings().seasonColor;
  const legend = h('p', { class: 'legend' });
  const { body, actions, close } = openDialog(title, undefined, '말씀 달력');
  // 여섯 줄에 띠와 범례까지 있어 대화창의 기본 높이를 넘는다(style.css md-dialog.tall)
  body.parentElement?.classList.add('tall');
  // 달력을 연 채 뒤로 가기 등으로 화면이 바뀌면 달력도 닫는다.
  window.addEventListener('hashchange', close, { once: true });

  const step = (delta: number, name: string, glyph: string): HTMLElement => {
    const [y, m] = shown.split('-').map(Number);
    const to = new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
    const button = h('md-icon-button', { 'aria-label': name }, icon(glyph));
    // 맨 앞·맨 뒤 달에서는 단추를 끈다(자리는 남겨 달 이름이 가운데에 있게)
    if (to < first || to > last) button.setAttribute('disabled', '');
    else
      button.addEventListener('click', () => {
        shown = to;
        draw();
      });
    return button;
  };

  const draw = () => {
    const [y, m] = shown.split('-').map(Number);
    title.replaceChildren(step(-1, '지난달', 'chevron_left'), h('span', { 'aria-live': 'polite' }, `${y}년 ${m}월`), step(1, '다음 달', 'chevron_right'));

    const cells: HTMLElement[] = WEEKDAYS_KO.map((w) => h('span', { class: 'wd', 'aria-hidden': 'true' }, w));
    // 날짜 칸 아래에 그날의 절기 색 띠. 달의 하루 앞·하루 뒤까지 보아 절기가 시작하고 끝나는 자리를 안다.
    const month = monthCells(y, m);
    const firstDay = dayNumber(y, m, 1);
    const tones = banded ? Array.from({ length: month.filter(Boolean).length + 2 }, (_, i) => toneOf(toKey(firstDay - 1 + i))) : [];
    const seasons = new Map<string, Tone>();
    const dayBox = (cell: HTMLElement, band: HTMLElement | null = banded ? h('span', { class: 'band' }) : null) => h('div', { class: 'day' }, cell, band);
    for (const cell of month) {
      if (!cell) {
        cells.push(dayBox(h('span', { class: 'cell' })));
        continue;
      }
      const d = String(Number(cell.date.slice(8)));
      let band: HTMLElement | null = null;
      let opens: string | null = null;
      if (banded) {
        const [before, tone, after] = tones.slice(Number(d) - 1, Number(d) + 2);
        const starts = before.id !== tone.id;
        const ends = after.id !== tone.id;
        const classes = ['band', starts ? 'start' : '', ends ? 'end' : ''];
        band = h('span', { class: classes.filter(Boolean).join(' '), 'data-tone': tone.color, 'aria-hidden': 'true' });
        // 낭독기에는 절기가 시작하는 날만 알린다. 하루뿐인 날(성금요일 등)은 날의 이름과 겹치면 다시 말하지 않는다
        if (starts) opens = ends ? (cell.name === tone.name ? null : tone.name) : `${tone.name} 시작`;
        seasons.set(tone.id, tone);
      }
      if (!cell.has) {
        cells.push(dayBox(h('span', { class: 'cell off' }, d), band));
        continue;
      }
      const read = store.isRead(cell.date);
      const current = cell.date === viewing;
      const classes = ['cell', cell.name || cell.sunday ? 'feast' : '', read ? 'read' : '', cell.date === today ? 'today' : '', current ? 'current' : ''];
      const label = [
        `${m}월 ${d}일 (${WEEKDAYS_KO[weekdayOf(parseKey(cell.date))]})`,
        cell.name,
        opens,
        cell.date === today ? '오늘' : null,
        read ? '읽음' : null,
        current ? '지금 보는 날' : null,
      ];
      const attrs: Record<string, string> = {
        class: classes.filter(Boolean).join(' '),
        href: hrefOf(cell.date, today),
        'aria-label': label.filter(Boolean).join(', '),
      };
      if (current) Object.assign(attrs, { 'aria-current': 'date', autofocus: '' });
      const link = pressable(h('a', attrs, d));
      link.addEventListener('click', (event) => {
        // 지금 보는 날이면 닫기만 한다. 다른 날이면 닫고, 주소가 바뀌어 그날 본문이 그려진다.
        if (current) event.preventDefault();
        close();
      });
      cells.push(dayBox(link, band));
    }
    // 달마다 높이가 달라지지 않게 늘 여섯 줄(빈칸도 칸의 높이를 가진다)
    while (cells.length < 7 * 7) cells.push(dayBox(h('span', { class: 'cell' })));
    grid.replaceChildren(...cells);
    // 범례: 이 달에 든 절기를 차례로. 색만으로 알리지 않게 이름을 함께 적는다
    legend.replaceChildren(
      ...[...seasons.values()].map((tone) => h('span', { class: 'legend-item' }, h('span', { class: 'swatch', 'data-tone': tone.color }), tone.name)),
    );
  };
  draw();

  body.append(grid);
  if (banded) body.append(legend);
  body.append(h('p', { class: 'hint' }, `점은 읽은 날, 굵은 날짜는 주일과 절기의 날${banded ? ', 날짜 아래의 띠는 절기입니다.' : '입니다.'}`));
  const toToday = h('md-text-button', null, '오늘 말씀으로');
  toToday.addEventListener('click', () => {
    close();
    if (viewing !== today) location.hash = '#/read';
  });
  const done = h('md-text-button', null, '닫기');
  done.addEventListener('click', close);
  actions.append(toToday, done);
}
