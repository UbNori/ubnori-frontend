# 윱놀이 브랜드 에셋

모든 SVG는 글자를 외곽선(path)으로 바꿔 두어 폰트가 없어도 똑같이 보인다.

## 어떤 파일을 쓸까

| 용도 | 파일 |
| --- | --- |
| 메인 로고 (밝은 배경) | `src/assets/brand/ubnori-wordmark.svg` |
| 메인 로고 (어두운 배경) | `src/assets/brand/ubnori-wordmark-white.svg` |
| 영문 표기를 함께 쓸 때 | `src/assets/brand/ubnori-lockup.svg`, `src/assets/brand/ubnori-lockup-white.svg` |
| 앱 아이콘 · PWA | `src/assets/brand/ubnori-app-icon.svg`, `public/icon-192.png`, `public/icon-512.png` |
| 64px 이하 아이콘 | `src/assets/brand/ubnori-app-icon-small.svg` (학사모 술 생략) |
| 32px 이하 파비콘 | `src/assets/brand/ubnori-favicon.svg` (글자만) |
| 대항전 시즌 · 토너먼트 | `src/assets/brand/ubnori-emblem.svg`, `src/assets/brand/ubnori-emblem-lockup.svg` |
| 로딩 · 진급 연출 | `src/assets/brand/ubnori-sticks-mark.svg`, `src/assets/brand/ubnori-sticks-lockup.svg` |

## 웹에 파비콘 넣기

`public/`에 파비콘이 들어 있으니 `index.html`의 `<head>`에 추가한다.

```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
```

PWA manifest에는 `icon-192.png`, `icon-512.png`를 쓴다.

## 색상

### 로고·아이콘 색

| 이름 | HEX | 쓰임 |
| --- | --- | --- |
| 남색 | `#14213D` | 로고 기본색, 아이콘 배경 |
| 주홍 | `#E4572E` | 학사모 술 |
| 금색 | `#F2B134` | 윷가락 마크의 학사모 술 |
| 흰색 | `#FFFFFF` | 반전 로고(나무 현판 위) |

### 화면 색 (나무 테마)

| 이름 | HEX | 쓰임 |
| --- | --- | --- |
| 마루 | `#2B1A0F` | 화면 바탕 |
| 나무 판 | `#6B4222`, `#47290F` | 화면 머리(현판) |
| 종이(한지) | `#E6D2A6` | 화면 내용이 놓이는 바탕 |
| 카드 | `#F4E9CE` | 카드, 입력칸, 창 |
| 먹 | `#2A1608` | 글자 |
| 단청 주홍 | `#C63C26`, `#A52817` | 주요 버튼 |
| 놋 | `#F2B134` | 테두리, 강조 |

화면에 쓰는 전체 색은 `src/styles/tokens.css`가 기준이고, 대비는 `tokens.test.ts`가 지킨다.

## 사용 규칙

- 로고 둘레에 학사모 높이만큼 여백을 둔다.
- 메인 로고 최소 크기: 가로 96px. 그보다 작으면 앱 아이콘이나 파비콘을 쓴다.
- 늘리거나 기울이거나 색을 바꾸지 않는다. 배경에 따라 기본 / 흰색 버전만 고른다.

## 폰트 (OFL, 상업적 사용 가능)

- 메인 로고 · 아이콘: Black Han Sans
- 엠블럼: Gowun Batang Bold
- 윷가락 마크: Jua
