---
created: 2026-11-02
type: draft
project: daily-office
status: unreviewed
---

# 저작권 정리 — 매일, 함께

> 관련 문서: [[prd]] · [[design]] · [[implementation_plan]]
> 법률 판단이 아니라 공개된 고지를 읽고 정리한 것이다. 배포 전에 아래 "남은 확인"을 끝낸다.

## 원칙

1. **번역 원문은 BCP 2019(ACNA)다.** 일일기도 요소와 절기 기도 모두 2019년판 본문을 옮긴다.
2. 2019년판은 "All rights reserved"다. 교회가 예배 주보·자료에 쓰는 것은 권장하지만, 번역과 앱 사용은 고지에 언급이 없다. **출판사(Anglican House Publishers) 허가는 빈이 직접 확인한다.**
3. 성경 구절은 개역한글(저작재산권 만료)만 쓰고 출처를 표기한다. 주기도문만 새주기도문이다.

## 출처별 상태

| 출처 | 쓰는 곳 | 상태 | 지킬 것 |
|---|---|---|---|
| BCP 2019 (ACNA) | 일일기도 순서, 고백·감사 기도, 요일 기도 14편, 선교 기도 3편, 낮 기도, 절기 기도 26편 | © 2019 ACNA, All rights reserved. 예배 자료 사용만 명시 허용. 그 밖의 용도(상업용 포함)는 허가 필요 | 출판사 확인 결과에 따름. 문의처 `info@anglicanhousepublishers.org` |
| 절기 소책자(2017, 폴더) | 쓰지 않음(절기 기도는 2019년판으로 교체 완료) | 성평등 언어 수정, Enriching Our Worship 1 본문, Galley 교송은 저작권 있음 | 참고용으로만 둠 |
| 개역한글(1961) | 모든 성경 구절, 시편 교독 | 저작재산권 보호기간 지남. 인격권(성명표시권·동일성유지권)은 남음 | 정보 화면에 "성경전서 개역한글판 © 대한성서공회" 표기. 본문을 고치지 않음 |
| 새주기도문 | 주기도문 | 비영리 사용 가능(빈 확인, 2026-11-02) | 비영리로만 배포 |
| BCP 1979 (미국 성공회) | 낮의 기도 한 편(성령을 보내 주소서) | 퍼블릭 도메인 | 없음. `rights: bcp1979-pd` |
| Matthew Henry (1712) | 헨리 인용구 | 퍼블릭 도메인 | 없음 |
| Revised Common Lectionary (1992, CCT) | 주일·절기의 날 본문 범위(`content/lectionary.json`) | © 1992 Consultation on Common Texts. 인용 표(본문 범위)는 개별 교회와 비슷한 비영리·비상업 모임이 팔지 않는 자기 예배·교육 자료(교회 누리집 포함)에 허락 없이 실을 수 있다(CCT Permissions Policy). 그 밖의 단체·출판·유료 자료는 Augsburg Fortress의 서면 허락 필요 | 정보 화면에 "Revised Common Lectionary, Copyright © 1992 Consultation on Common Texts. Used by permission." 표기. 무료·비영리로만 배포. 유료화하면 서면 허락부터 |
| RCL Daily Readings (2005, CCT) | 평일 본문 범위(`content/lectionary.json`) | © 2005 Consultation on Common Texts, Augsburg Fortress. CCT의 허락 정책 글은 주일 표(RCL)를 말하고 평일 표를 따로 적지 않았다. 밴더빌트 신학도서관은 허락을 받아 싣는다고 밝힘 | 정보 화면에 저작권 표기. **평일 표도 같은 조건으로 써도 되는지 Augsburg Fortress(copyright@augsburgfortress.org)에 확인 필요**(남은 확인 3) |
| 개역개정·새번역 | 본문은 쓰지 않음. 말씀 화면의 "다른 역본으로 보기" 링크만 | © 대한성서공회. 앱·웹에 본문을 싣는 것은 허가 필요 | 본문을 복사·저장하지 않고 대한성서공회 성경 읽기 페이지(bskorea.or.kr)로 연결만 한다(2026-11-03) |

참고: 허가가 어려울 경우의 대비책. 번역 대상 기도 대부분은 1662·1928·1979년판에 같은 기도(퍼블릭 도메인)가 있다. `elements.json`의 `origin`에 내력을 적어 두었다.

## 성경 본문을 바꿔 쓰는 곳

- **축복(민 6:24-26) 2인칭**: 26절 끝 "할찌니라 하라"(모세에게 주신 지시)만 뺀다. 인용 범위를 줄인 것이고 본문은 그대로다.
- **축복 1인칭 복수, 은혜의 기원(고후 13:13)의 "우리"**: 성경 본문을 바꾸는 것이므로 성경 인용으로 표시하지 않고 "민수기 6:24-26을 따라", "고린도후서 13:13을 따라"로 표기한다. 동일성유지권 문제를 피하는 방법이다.
- 장절 번호는 한국어 성경 기준으로 적는다. BCP 2019 시편(New Coverdale)과 번호가 다른 곳은 `bcp_ref`에 남긴다(예: 시 16:8-9 → 16:7-8, 고후 13:14 → 13:13).

## 데이터 원천

- 개역한글 본문 데이터: GitHub `bluesaurel/Korean-Bible-1961-KRV`. 본문은 퍼블릭 도메인이지만 저장소에 라이선스 표기가 없다. 저장소에 이용 문의를 남기거나, 장·절 구조가 같은 다른 원천과 대조해 직접 변환한다.
- BCP 2019 전체 PDF: ACNA 공식 사이트에서 공개(https://bcp2019.anglicanchurch.net/). 폴더의 `BCP-2019-MASTER-5th-PRINTING-05022022-3.pdf`(5쇄)에서 절기 기도를 옮겼다.

## 남은 확인

1. [Bin] 출판사에 번역·무료 앱 사용 허가 확인.
2. `bluesaurel` 데이터 이용 조건 문의. — 2026-11-02 [C] 확인: 저장소에 LICENSE 파일은 여전히 없다. README의 저작권 절은 "대한성서공회 공지를 따르라"(라이선스 배지도 그 공지로 연결)와 인격권 두 가지(성명표시·동일성유지)를 지키라는 것뿐이고, 제작 목적을 "디지털 환경에서의 성경 보급"으로 적었다. 이슈는 0건. 변환은 커밋 `2fdb91e`(2026-09-09)로 했고 본문은 고치지 않았다. 이대로 배포할지, 이슈로 문의를 남길지는 [Bin] 판단. → ✅ [Bin] 2026-11-02: 개역한글은 저작재산권이 만료되었으므로 이 데이터를 그대로 쓴다(성명표시는 정보 화면에서).

3. [Bin] RCL Daily Readings(평일 본문 표)를 교회의 무료 앱에 싣는 것이 주일 표와 같은 조건인지 Augsburg Fortress에 확인. 범위만 쓰고 본문(NRSV)·기도문·그림은 쓰지 않는다. 답이 '안 됨'이면 평일은 주일 본문을 한 주 동안 나누어 읽는 방식으로 바꿀 수 있다.

## 근거

- BCP 2019 판권면(ACNA): https://bcp2019.anglicanchurch.net/wp-content/uploads/2026/05/Pocket-Edition-BCP-6th-printing-PDF-proof-copyright-page.pdf
- CCT Revised Common Lectionary Permissions Policy: https://www.commontexts.org/permissions/ (2026-12-04 읽음)
- 밴더빌트 신학도서관 Revised Common Lectionary(원천, 이용 조건은 FAQ의 Terms of Use): https://lectionary.library.vanderbilt.edu/
- 대한성서공회 저작권 FAQ(개역한글): https://www.bskorea.or.kr/bbs/board.php?bo_table=copyright_faq&wr_id=5
- 절기 소책자 판권 문구: 폴더의 2017-*-No-Clip-Art.pdf 마지막 쪽
