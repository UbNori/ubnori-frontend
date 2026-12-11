# 결과 화면 학교 점수 (짧은 설계)

- 날짜: 2026-12-11
- 상태: 승인 대기
- 이슈: frontend #22의 남은 항목 "MMR·학교 점수 변동" 중 학교 쪽. 서버 변경 없음.

## 1. 의도와 결정

학교 점수는 **승률**(`승 ÷ (승+패)`)이라 MMR처럼 "+12" 하나로 나오는 변동이 없다. 서버는 두 가지만 준다: ① `GET /api/games/{id}`의 내 `schoolCounted`(이 판을 내 학교 기록에 넣었는가), ② `GET /api/rankings/universities`의 지금 순위·승률(방금 판이 이미 반영된 값). 전후 비교 값은 없다.
사용자 결정(2026-12-11): **반영 여부 + 지금 우리 학교 위치(시즌만)**. 주간은 랭킹 화면에서 본다. 전후 순위 변동("4위 → 3위")은 하지 않는다(판 시작 전 스냅샷이나 서버 변경이 필요하고, 그사이 다른 판이 끝나면 어긋난다).

### 하지 않는 것
- 순위 전후 변동, 주간 순위, 상대 학교 위치, 서버 변경.

### 이러면 실패
- 반영 안 된 판이 "쌓였어요"로 보인다 / 점수에 안 넣은 판(MMR 없음)에 학교 문구가 겹쳐 나온다.
- 방금 판이 빠진 **옛 순위**가 보인다(랭킹 화면을 본 직후 캐시 30초 때문에).
- 순위 없는 학교가 "0위"·"null"로 보인다.
- 학교 순위를 못 불러왔다고 승패·MMR 화면이 흔들린다(보조 정보라 조용히 빠진다).

## 2. 결정

**기록 읽기(`recordApi`)**: `RecordPlayer`에 `schoolCounted: boolean`(boolean이 아니면 false). `mySchoolCounted(record): boolean | undefined`(`myDelta`와 같은 방식, 내 자리가 없으면 undefined).

**순위 읽기**: 랭킹 화면의 캐시와 **섞지 않는다**. 결과 화면 전용 쿼리 `['game-school-standing', userId, gameId]`가 기존 `getSchoolRanking('season')`을 부른다(`staleTime: Infinity`, 판마다 키가 달라 늘 이 판 이후의 값이고, 랭킹 화면에서 30초 안에 본 옛 순위가 나오지 않는다). 요청은 판 기록이 준비되고 이 판이 내 학교 기록에 반영됐을 때만 나간다(`enabled`). 훅 `useSchoolStanding(gameId, record)`가 `{ status: 'idle'|'loading'|'ready'|'unavailable', standing: SchoolEntry | null, minGames: number | null }`를 돌려준다. `GamePage`가 부르고 `GameView` → `ResultPanel`에 `schoolStanding` prop으로 내려준다(패널은 순수하게 유지). *(승인 뒤 정리: 처음엔 `useSchoolRanking`에 `fresh` 옵션을 달기로 했으나, 캐시를 공유하면 창 포커스 때마다 "불러오는 중"으로 깜빡이므로 쿼리를 따로 두기로 했다.)*

**문구** (MMR 줄 아래 한 블록, `aria-label="학교 점수"`):

| 조건 | 보이는 것 |
|---|---|
| 기록 없음·로딩·`mmrDelta === null`(점수에 안 넣은 판)·내 학교 없음 | 아무것도 없음(MMR 줄이 이미 "점수에 반영되지 않은 판") |
| `schoolCounted` true, 내가 이김 | "이긴 판이 우리 학교 기록에 쌓였어요" |
| `schoolCounted` true, 내가 짐 | "이 판이 우리 학교 기록에 들어갔어요" |
| `schoolCounted` false (MMR는 있음) | "반영 한도를 넘어 학교 기록에는 안 들어갔어요" |
| 위치 로딩(다시 부르는 중 포함) | "학교 순위를 불러오는 중이에요" |
| 위치 준비, `rank` 있음 | "가야대 · 이번 시즌 3위 · 승률 60.0%" |
| 위치 준비, `rank === null` | "가야대 · 이번 시즌 순위 없음 · 순위까지 N판 더"(`minGames`를 모르면 "순위 없음"만) |
| 위치 준비, `standing === null`(기록 없음) 또는 실패 | 위치 줄 없음(반영 줄은 남는다) |
| 위치가 있을 때 | "랭킹 보기" 링크(`paths.ranking`) |

내가 이겼는지는 방송으로 받은 `winnerSeat`(기존 `won`)를 쓴다.

## 3. 확인 방법
- 단위: `recordApi`(schoolCounted 읽기·기본값, `mySchoolCounted`), `useSchoolStanding`(요청 조건 `enabled`, 점수에 안 넣은 판은 요청 안 함, 랭킹 화면 캐시와 섞이지 않음), `ResultPanel`(위 표의 모든 줄, 순위 없음에 "0위"·"null"이 없음, 한도 초과 문구, 위치 실패 시 반영 줄만 남음).
- `GamePage` 연결 테스트: 기록이 오면 학교 순위를 부르고 결과 카드에 나온다.
- 뮤테이션: `schoolCounted` 분기, 쿼리 키(회원·판 번호), `mmrDelta === null` 숨김, `rank === null` 분기.
- 실서버: 백엔드(임시 DB, 서울 시간대)에서 두 계정으로 빠른 대전 한 판을 STOMP 봇으로 끝내 결과 화면에 위 줄이 나오는지, 한도(`week-cap`을 1로 낮춰 띄움)를 넘긴 판의 문구, 친선전 판(학교 문구 없음)을 본다. 끝나면 만든 것을 모두 정리한다.
- `npm run check`.

## 4. 맡기는 것
파일 나눔(훅 위치), CSS 클래스, 반영 줄과 위치 줄의 마크업(두 줄이면 `ul`/`p` 중 무엇), "랭킹 보기" 링크의 모양.
