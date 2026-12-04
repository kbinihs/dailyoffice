// 글자 크기·테마·절기 색을 문서에 반영한다. 앱을 열 때와 설정을 바꿀 때, 기기의 밝기가 바뀔 때 부른다.
import type { DateKey } from './core/date.ts';
import { resolve } from './core/resolve.ts';
import { settings } from './data/store.ts';

/** 절기 색을 껐다는 표시. 설정은 기록(IndexedDB)과 함께 늦게 읽히므로, 첫 화면이 뜨기 전에 알 수 있게 이것 하나만 따로 둔다. */
const TONE_OFF = 'seasonColorOff';

function toneOff(): boolean {
  try {
    return localStorage.getItem(TONE_OFF) === '1';
  } catch {
    return false; // 저장소를 못 쓰는 브라우저에서는 기본값(켬)
  }
}

/**
 * 첫 화면이 뜨기 전, 기록을 불러오기 전에 부른다. 그날의 전례색을 미리 붙여 첫 화면(src/splash.ts)부터 절기 색이 되게 한다.
 * 색은 날짜로 정하므로 기록이 없어도 안다. 절기 색을 끈 기기만 표시를 보고 건너뛴다.
 */
export function applyToneEarly(date: DateKey): void {
  if (!toneOff()) document.documentElement.dataset.tone = resolve(date).tone.color;
}

/**
 * 그날의 전례색을 <html data-tone>에 붙인다(설정에서 끄면 뗀다). 토큰은 style.css의 [data-tone] 블록.
 * 날짜로 정하므로 ?date=로 미리 볼 수 있다. applyDisplay()보다 먼저 불러 상태 표시줄 색이 면을 따르게 한다.
 */
export function applyTone(date: DateKey): void {
  const html = document.documentElement;
  const on = settings().seasonColor;
  if (on) html.dataset.tone = resolve(date).tone.color;
  else delete html.dataset.tone;
  // 다음에 열 때의 첫 화면을 위해 끈 것을 적어 둔다(설정을 바꾸거나 기록을 가져온 뒤에도 여기서 맞춰진다).
  if (toneOff() === on) {
    try {
      if (on) localStorage.removeItem(TONE_OFF);
      else localStorage.setItem(TONE_OFF, '1');
    } catch {
      // 못 적으면 다음 첫 화면만 절기 색으로 뜬다
    }
  }
}

export function applyDisplay(): void {
  const s = settings();
  const html = document.documentElement;
  html.style.setProperty('--font-scale', String(s.fontScale));
  if (s.theme === 'auto') delete html.dataset.theme;
  else html.dataset.theme = s.theme;

  // 브라우저 상태 표시줄도 앱의 바탕(토큰)을 따른다. 설정에서 밝기를 정해도 기기 설정과 갈라지지 않게.
  const surface = getComputedStyle(html).getPropertyValue('--md-sys-color-surface').trim();
  if (!surface) return;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.removeAttribute('media');
    meta.content = surface;
  }
}
