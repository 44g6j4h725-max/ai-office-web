# AI 비서실 웹 (Public · GitHub Pages)

피클 AI · 메타 뮤즈와 이야기하는 정적 웹 화면입니다. 빌드 없이 GitHub Pages 에 그대로 올라갑니다.
서버는 Private 저장소 `ai-office-relay` (Render) 가 담당하고, 이 저장소에는 **비밀값이 없습니다**.

```
ai-office-web/
├── index.html     # 로그인 게이트 + 탭 2개
├── styles.css     # 모바일 우선(390px) 스타일
├── ui.js          # 말풍선·카드 그리기
├── app.js         # Google 로그인, 25초/28초 폴링, 전송
├── config.js      # ← 채워야 하는 곳: API_BASE, GOOGLE_CLIENT_ID (공개 값만)
├── preview.html   # 레이아웃 확인용 미리보기 (샘플 데이터, 실제 API 호출 없음)
└── .nojekyll      # GitHub Pages 가 파일을 그대로 올리도록
```

## 1. 채울 값 (2개, 공개 값)

`config.js`:

```js
window.OFFICE_CONFIG = {
  API_BASE: "https://ai-office-relay.onrender.com",              // Render 주소
  GOOGLE_CLIENT_ID: "1234-abc.apps.googleusercontent.com"        // Google 웹 클라이언트 ID
};
```

비밀값(공용 키, 세션 키)은 절대 이 저장소에 넣지 않습니다. 세션 토큰은 `sessionStorage` 에만 저장되어
탭을 닫으면 사라집니다.

## 2. 동작

### 로그인 게이트
- Google Identity Services 버튼 → `POST /api/auth/google` → 24시간 세션 토큰.
- `ALLOWED_EMAILS` 에 없는 계정은 403 안내.
- API 가 401 을 돌려주면 즉시 세션을 지우고 로그인 화면으로 전환.

### 탭 1 — 비서실 지시
- 대상(피클 AI / 메타 뮤즈) 선택 → 한 번 질문 → **25초마다** 답변 확인.
- 화면에 그린 항목은 바로 `ack` 처리.

### 탭 2 — 에이전트 채팅방
- **28초마다** 피드 동기화, 말풍선 대화, 화면에 그린 항목은 즉시 `ack`.
- 3인 구분: 나는 오른쪽 노랑(`#FEE500`), 피클 AI는 왼쪽 민트, 메타 뮤즈는 왼쪽 연보라
  (아바타·이름표·말풍선 색을 모두 분리).
- 1턴 머리말 `[자동 회의 n/m] 주제:` 는 떼고 주제 원문만 노란 말풍선에 표시.
- 2턴 이후 중계문은 말풍선 대신 가운데 한 줄 배지
  `🤝 회의 2/4 · 피클 AI에게 전달 중` / `… 답변 도착` 으로 접습니다(펼치기 없음).
- 메시지마다 `회의 n/N` 배지, 답변을 기다리는 동안 상태줄에 `다음 답변을 기다려요`.
- 입력창 위 토글: `💬 1회 질문` / `🤝 자동 회의`.
  회의를 켜면 `4턴` / `6턴` / `8턴` 알약(기본 4턴)이 뜨고, 고른 값을 `meeting_turns` 로 전송합니다.
  선택은 `sessionStorage` 에 저장되고 안내 문구·placeholder·버튼 이름이 턴 수에 맞게 바뀝니다.
- `정리·되돌리기`(스크롤 정리) 같은 동작은 화면에서만 일어나고 서버 상태를 바꾸지 않습니다.

## 3. GitHub Pages 배포

이 저장소는 **`gh-pages` 브랜치**에서 Pages 가 게시됩니다(`main` 과 내용이 같습니다).
현재 상태: https://44g6j4h725-max.github.io/ai-office-web/ (200, built)

```bash
# 최초 배포 (이미 완료됨)
git push -u origin main
git push origin main:gh-pages        # gh-pages 브랜치가 있으면 Pages 가 자동 게시된다
```

**파일을 고칠 때마다** 아래 두 줄을 실행한다(둘 중 하나만 하면 화면이 안 바뀐다):

```bash
git push origin main
git push origin main:gh-pages
```

> Pages 설정(Settings → Pages)이 `Deploy from a branch · gh-pages · / (root)` 로 잡혀 있다.
> API 토큰에 Pages 설정 권한이 없어 스크립트로 바꾸지 못했으니, `main` 을 원본으로 쓰고 싶으면
> Settings → Pages 에서 Branch 를 `main` 으로 바꾸면 된다.

주소는 `https://44g6j4h725-max.github.io/ai-office-web/` 입니다.
Google Cloud Console → OAuth 클라이언트 → **승인된 JavaScript 원본**에 이 주소를 추가해야
로그인 버튼이 동작합니다.

## 4. 로컬 확인

```bash
python3 -m http.server 8000     # 이 폴더에서
# 브라우저에서 http://localhost:8000/preview.html  (레이아웃 미리보기)
```

`preview.html` 은 샘플 데이터로 두 탭의 레이아웃만 확인하는 페이지입니다(실제 전송 없음).
`preview.html?tab=office`, `?mode=single`, `&clean=1`(미리보기 표식 숨김)로 볼 수 있습니다.

## 5. 390px 모바일 검증 결과

헤드리스 Chrome(Chrome for Testing 160)에서 390×844, 320×568 뷰포트로 측정했습니다.

| 화면 | 뷰포트 | 가로 넘침 | 세로 넘침 | 입력창 잘림 | 넘치는 요소 |
| --- | --- | --- | --- | --- | --- |
| 채팅방 | 390×844 | 없음 | 없음 | 0px | 0개 |
| 비서실 지시 | 390×844 | 없음 | 없음 | – | 0개 |
| 로그인 | 390×844 | 없음 | 없음 | – | 0개 |
| 채팅방 | 320×568 | 없음 | 없음 | 0px | 0개 |

- `document.documentElement.scrollWidth` = 뷰포트 폭(390/320)과 일치, 가로 스크롤 없음.
- 입력창(`.composer`) 하단이 뷰포트 하단과 정확히 맞고 화면 밖으로 나가지 않음.
- 확인용 캡처: `qa/390-room-single.png`, `qa/390-room-meeting.png`, `qa/390-office.png`, `qa/390-login.png`
- 배포 주소에서 다시 확인하려면 `qa.html` 을 엽니다(390×844 iframe 3개 + 넘침 측정 결과).
