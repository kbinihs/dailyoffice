// 체크 하나를 기록에 넣거나 빼는 순수 함수. 메모리에도, 기기에 이미 있는 기록에도 같은 함수로 적용한다.
// 기기 쪽에는 "읽고 → 이 체크만 바꾸고 → 쓰기"로 남기므로, 다른 탭이 남긴 날짜를 지우지 않는다.
import type { DateKey } from '../core/date.ts';
import type { OfficeId } from '../core/office.ts';
import type { Checks, ReadDates } from './store.ts';

export function withCheck(checks: Checks | undefined, date: DateKey, office: OfficeId, done: boolean): Checks {
  const next: Checks = { ...checks };
  const day = { ...next[date] };
  if (done) day[office] = true;
  else delete day[office];
  if (Object.keys(day).length) next[date] = day;
  else delete next[date];
  return next;
}

export function withReadDate(dates: ReadDates | undefined, date: DateKey, done: boolean): ReadDates {
  const next: ReadDates = { ...dates };
  if (done) next[date] = true;
  else delete next[date];
  return next;
}
