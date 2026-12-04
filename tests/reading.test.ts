import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { josa } from '../src/core/josa.ts';
import { BSK_BOOK_COUNT, otherVersionUrl } from '../src/reading/versions.ts';
import { BOOKS } from '../src/core/books.ts';

describe('조사', () => {
  test('받침에 따라', () => {
    assert.equal(josa('히브리서 7~9', '을/를'), '히브리서 7~9를');
    assert.equal(josa('레위기 26~민 3', '을/를'), '레위기 26~민 3을');
    assert.equal(josa('요한이서, 요한삼서, 유다서', '을/를'), '요한이서, 요한삼서, 유다서를');
    assert.equal(josa('창세기 1~5', '을/를'), '창세기 1~5를');
    assert.equal(josa('출애굽기 1~10', '을/를'), '출애굽기 1~10을');
    assert.equal(josa('오늘', '은/는'), '오늘은');
    assert.equal(josa('함께 기도', '은/는'), '함께 기도는');
    assert.equal(josa('말씀', '이/가'), '말씀이');
    assert.equal(josa('하루', '이/가'), '하루가');
    assert.equal(josa('시편 23', '과/와'), '시편 23과');
  });
});

describe('다른 역본으로 보기(대한성서공회 링크)', () => {
  test('66권 모두 책 코드가 있다', () => {
    assert.equal(BSK_BOOK_COUNT, BOOKS.length);
    for (const b of BOOKS) assert.match(otherVersionUrl(b.code, 1, 'GAE'), /&book=[0-9a-z]{3}&chap=1$/, b.code);
  });

  test('역본·책·장이 주소에 그대로 들어간다', () => {
    const base = 'https://www.bskorea.or.kr/bible/korbibReadpage.php';
    assert.equal(otherVersionUrl('Heb', 7, 'GAE'), `${base}?version=GAE&book=heb&chap=7`);
    assert.equal(otherVersionUrl('Ps', 23, 'SAENEW'), `${base}?version=SAENEW&book=psa&chap=23`);
    assert.equal(otherVersionUrl('Song', 1, 'SAENEW'), `${base}?version=SAENEW&book=sng&chap=1`);
    assert.equal(otherVersionUrl('3John', 1, 'GAE'), `${base}?version=GAE&book=3jn&chap=1`);
  });
});
