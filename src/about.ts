// 화면 설명(design.md 6.4): 홈·기도·말씀 상단 바의 정보 단추(원 안의 i)를 누르면,
// 그 화면이 따르는 전통(교회력·공동기도·성서정과)이 무엇이고 왜 따르는지를 대화창으로 알려 준다.
// 글은 content/about.json이 정본이다(코드에 문장을 두지 않는다).
import aboutJson from '../content/about.json' with { type: 'json' };
import { h, icon, openDialog, phrases } from './ui.ts';

export type AboutId = 'home' | 'pray' | 'read';

/** 문자열은 문단, terms는 이름과 한 줄 뜻의 목록(절기) */
type Block = string | { terms: { term: string; text: string }[] };

interface About {
  /** 단추의 이름(낭독기): "교회력 설명" */
  label: string;
  /** 대화창 제목 */
  title: string;
  body: Block[];
}

const ABOUT: Record<AboutId, About> = aboutJson;

/** 상단 바의 정보 단추(설정 단추 왼쪽) */
export function aboutButton(id: AboutId): HTMLElement {
  const button = h('md-icon-button', { 'aria-label': ABOUT[id].label, 'aria-haspopup': 'dialog' }, icon('info'));
  button.addEventListener('click', () => openAbout(id));
  return button;
}

function openAbout(id: AboutId): void {
  const about = ABOUT[id];
  const { body, actions, close } = openDialog(about.title);
  // 읽는 글이라 대화창의 기본 높이를 넘는다. 넘치는 만큼은 대화창 안에서 한 스크롤로 읽는다(접지 않는다)
  body.parentElement?.classList.add('tall');
  body.classList.add('about');
  // 연 채 뒤로 가기 등으로 화면이 바뀌면 함께 닫는다
  window.addEventListener('hashchange', close, { once: true });

  for (const block of about.body) {
    if (typeof block === 'string') {
      body.append(h('p', null, block));
      continue;
    }
    body.append(
      h(
        'ul',
        { class: 'about-terms' },
        // 쉼표가 있는 뜻은 쉼표에서 줄이 바뀌게 구절로 묶는다("마흔 날"이 갈리지 않게)
        ...block.terms.map(({ term, text }) =>
          h('li', null, h('strong', null, term), ' ', ...(text.includes(', ') ? phrases(text, ',') : [text])),
        ),
      ),
    );
  }

  const done = h('md-text-button', null, '닫기');
  done.addEventListener('click', close);
  actions.append(done);
}
