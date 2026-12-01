# 구글 로그인 연결 설정 v1

- 코드 밖에서 사람이 하는 설정을 모은 문서입니다. 키와 Secret은 채팅·GitHub·이 문서에 적지 않습니다.
- 대상 코드: `dev/app/src/lib/social_login.ts`, `dev/app/src/app/set_username.tsx`(가입 마무리), `dev/server/src/routes/account.js`
- 이 문서의 화면 이름·메뉴 위치는 작성 시점 기준이며 실제 화면과 다를 수 있습니다 `[확인 필요]`.

## 가입 규칙 (2026-12-01 사용자 결정, 팀 확인 전)

- 간편 로그인은 구글만 씁니다. 카카오·네이버는 넣지 않기로 했습니다.
- 어느 길(이메일, 구글)로 가입하든 아이디·비밀번호·이메일 인증을 모두 갖춥니다. 그래야 구글 로그인과 아이디 로그인을 둘 다 쓸 수 있습니다.
- 빠진 것이 있으면 앱이 가입 마무리 화면(`/set_username`)으로 보냅니다 (`dev/app/src/lib/account_context.tsx`).
- 이메일 인증은 반드시 필요합니다. 인증이 안 된 계정은 가입 마무리에서 메일 코드로 인증합니다.

## 1. Supabase

대시보드 왼쪽 메뉴 기준입니다.

### 1-1. 이메일 로그인과 인증 필수
- Authentication → Sign In / Providers → User Signups: `Allow new users to sign up` 켜짐, **`Confirm email` 켜짐**.
- `Allow manual linking`, `Allow anonymous sign-ins`는 꺼 둡니다 (쓰지 않음).
- Auth Providers의 Email이 `ENABLED`인지 확인합니다.

### 1-2. 돌아올 주소 (웹·앱 모두)
- Authentication → **URL Configuration**
  - Site URL: `https://treagent-web.vercel.app`
  - Redirect URLs (Add URL로 하나씩)

| 용도 | 주소 |
| --- | --- |
| 배포된 웹 | `https://treagent-web.vercel.app/login` |
| 내 컴퓨터 웹 | `http://localhost:8081/login` (다른 포트로 열면 그 주소도 추가) |
| 폰 앱 (개발 빌드·정식 앱) | `treagent://**` |
| 폰 Expo Go로 시험할 때만 | `exp://**` `[확인 필요]` |

### 1-3. 메일 템플릿 (Authentication → Emails → Templates)
- 앱은 메일 속 **링크가 아니라 코드**를 입력받습니다. 아래 세 템플릿에 `{{ .Token }}`이 꼭 있어야 합니다 (`dev/account_recovery_design_v3.md`). 링크(`{{ .ConfirmationURL }}`)는 넣지 않습니다.
- 나머지(Invite user, Change email address, Reauthentication)와 아래쪽 Security 알림은 그대로 둡니다.
- 문구는 팀 확인 전 초안입니다.

| 템플릿 | 쓰는 곳 | 제목(Subject) |
| --- | --- | --- |
| Confirm sign up | 이메일 가입 | `[대프리카 히든 퀘스트] 가입 인증 코드` |
| Magic link or OTP | 아이디 찾기, 가입 마무리의 이메일 인증 | `[대프리카 히든 퀘스트] 인증 코드` |
| Reset password | 비밀번호 찾기 | `[대프리카 히든 퀘스트] 비밀번호 재설정 코드` |

```html
<!-- Confirm sign up -->
<h2>이메일 인증</h2>
<p>가입을 마치려면 앱에 아래 코드를 입력해 주세요.</p>
<p>인증 코드: <strong>{{ .Token }}</strong></p>
<p>직접 가입하지 않았다면 이 메일은 지워도 괜찮아요.</p>
```

```html
<!-- Magic link or OTP -->
<h2>인증 코드</h2>
<p>앱에 아래 코드를 입력해 주세요. 아이디 찾기와 이메일 인증에 써요.</p>
<p>인증 코드: <strong>{{ .Token }}</strong></p>
<p>직접 요청하지 않았다면 이 메일은 지워도 괜찮아요.</p>
```

```html
<!-- Reset password -->
<h2>비밀번호 재설정</h2>
<p>새 비밀번호를 정하려면 앱에 아래 코드를 입력해 주세요.</p>
<p>인증 코드: <strong>{{ .Token }}</strong></p>
<p>직접 요청하지 않았다면 이 메일은 지워도 괜찮아요. 비밀번호는 바뀌지 않아요.</p>
```

### 1-4. 메일 발송(SMTP)
- Authentication → Emails → **SMTP Settings** → Enable custom SMTP.
- Supabase 기본 메일은 보낼 수 있는 수가 매우 적어서 시험용으로만 됩니다 `[확인 필요: 현재 한도]`.
- 무료 예: Gmail 앱 비밀번호 (`smtp.gmail.com`, 포트 465, 사용자 = 보내는 Gmail 주소, 비밀번호 = 2단계 인증 후 만든 앱 비밀번호) `[확인 필요]`. 앱 비밀번호는 Supabase 화면에만 넣습니다.

### 1-5. Google 켜기 (2번에서 값을 받은 뒤)
- Authentication → Sign In / Providers → **Google**

| 칸 | 값 |
| --- | --- |
| Client IDs | Google Cloud의 클라이언트 ID |
| Client Secret (for OAuth) | Google Cloud의 클라이언트 보안 비밀번호 |
| Skip nonce checks | 꺼 둠 |
| Allow users without an email | **꺼 둠** (이메일 인증 필수) |
| Callback URL (for OAuth) | Copy해서 Google Cloud에 넣음 |
| Enable Sign in with Google | 위 값을 넣은 뒤 켜고 Save |

## 2. Google Cloud Console (키 받기)

- 로그인되는 아무 구글 계정으로 해도 됩니다. 나중에 팀원을 프로젝트 멤버로 추가할 수 있습니다 `[확인 필요]`.

1. console.cloud.google.com → 새 프로젝트 만들기.
2. **Google 인증 플랫폼**(예전 이름: API 및 서비스 → OAuth 동의 화면)
   - 브랜딩: 앱 이름, 사용자 지원 이메일, 개발자 연락처 이메일.
   - 대상: 사용자 유형 **외부**. 시험할 구글 계정을 **테스트 사용자**에 추가 (게시 전에는 이 계정만 로그인될 수 있음 `[확인 필요]`).
3. **클라이언트 → 클라이언트 만들기**: 유형 **웹 애플리케이션**, 승인된 리디렉션 URI에 Supabase의 `Callback URL`(`https://<프로젝트>.supabase.co/auth/v1/callback`) **하나만** 넣습니다. 웹과 앱 모두 Supabase를 거쳐 돌아오므로 이것 하나면 됩니다.
4. 나온 클라이언트 ID와 보안 비밀번호를 1-5에 넣습니다. 보안 비밀번호는 나중에 다시 못 볼 수 있으니 바로 옮깁니다 `[확인 필요]`.

## 3. 시험 순서

| # | 확인할 것 | 결과 |
| --- | --- | --- |
| 1 | 웹에서 [구글로 가입하기] → 가입 마무리(아이디·비밀번호) → 홈 | 미확인 |
| 2 | 로그아웃 뒤 그 아이디·비밀번호로 로그인 | 미확인 |
| 3 | 다시 [구글로 시작하기]로 로그인하면 가입 마무리 없이 홈 | 미확인 |
| 4 | 이메일로 가입한 사람이 같은 이메일의 구글로 로그인하면 같은 계정으로 들어간다 `[확인 필요: Supabase 자동 연결]` | 미확인 |
| 5 | 폰(개발 빌드)에서 구글 로그인 후 앱으로 돌아온다 | 미확인 |
| 6 | 가입·아이디 찾기·비밀번호 찾기 메일에 코드가 숫자로 온다 | 미확인 |

## 4. 남은 작업과 오류 (2026-12-01 기준, 보류)

### 현재 상태
- 코드: 브랜치 `feat/app-signup-required-fields` (최신 `dev`에서 시작). **커밋 전** — 작업 폴더에만 있음
  - 구글 로그인만 남김 (카카오·네이버 제거), 가입 마무리(이메일 인증 → 아이디 → 비밀번호 필수)
  - 개발 모드 콘솔 오류 기록 추가 (`dev/app/src/lib/auth_debug.ts`, 콘솔에서 `[auth]`로 걸러 봄)
  - 서버 테스트 864개 통과, 앱 타입 검사·바꾼 파일 린트 통과
- 커밋에서 뺄 파일: `.claude/launch.json` (로컬 시험용 `server` 항목 추가)

### 오류 1. 메일 발송 실패 → 메일이 필요한 기능 전부 막힘
- 증상
  - 회원가입 [가입하기] → "가입하지 못했어요. 입력한 내용을 확인해 주세요." (콘솔: `/auth/v1/signup` 500)
  - 아이디 찾기·비밀번호 찾기 [코드 받기] → "코드를 보내지 못했어요. 이메일을 확인해 주세요." (`/auth/v1/otp`, `/auth/v1/recover` 500)
- 원인: Supabase SMTP(Gmail, Username `treagent@gmail.com`)가 Gmail에 거절됨
  - Supabase auth 로그: `535 5.7.8 Username and Password not accepted` (06:24~08:13 매번, 08:11:31 새 비밀번호 저장 뒤에도 같음)
  - 로컬 직접 시험(`smtp_check`): 앱 비밀번호 `length 16 letters True`, 465·587 모두 로그인 순간 `Connection unexpectedly closed`
  - 네트워크는 정상: 인증서 발급자 `Google Trust Services`, 인사 `220 smtp.gmail.com ESMTP` (보안 프로그램 가로채기 없음)
  - 계정 복구 직후 + 실패 시도 다수 → 구글이 이 계정의 SMTP 로그인을 막는 것으로 추정 `[확인 필요]`
  - 보안 → 최근 보안 활동에서 "본인입니다" 승인 후에도 같음 (승인 반영에 시간이 걸릴 수 있음 `[확인 필요]`)
- 다음에 할 것 (하나 고름)
  1. 몇 시간~하루 뒤 같은 시험 다시 → `LOGIN OK`면 Supabase에서 가입 메일 확인
  2. 다른 Gmail(앱 비밀번호 발급 가능)로 Username·Sender email 교체
  3. Brevo 등 발송 전용 SMTP로 교체 (Supabase의 "personal SMTP" 경고도 사라짐) `[확인 필요: 무료 한도]`
- 참고: Supabase의 노란 경고 "Check your SMTP provider"는 Gmail이 개인용 메일이라 대량 발송·스팸 분류에 불리하다는 안내이며, 이번 오류의 원인은 아님

### 오류 2. 구글 로그인이 끝나지 않음
- `redirect_uri_mismatch`는 해결됨 (Google Cloud 리디렉션 URI를 Supabase Callback URL로 수정)
- 구글 화면까지 열리지만 Supabase로 돌아온 기록(callback)과 새 구글 계정이 없음
- 다음에 할 것: Google Cloud → 대상 → **테스트 사용자**에 시험 계정 추가 → 구글 화면에서 끝까지 로그인 → 가입 마무리 화면 확인

### 설정 남은 것 (Supabase)
- [ ] Redirect URLs에 `http://localhost:8082/login` 추가 (로컬 미리보기가 8082로 열림) 또는 8081로 통일
- [ ] Kakao 공급자 끄기 (지금 켜져 있음)
- [ ] 메일 템플릿 3개에 `{{ .Token }}` 문구 (위 1-3)
- [ ] `dev/server/.env`의 `SUPABASE_ANON_KEY` 채우기 (비어 있어 로컬 아이디 로그인 503)

### 코드에서 할 것
- [ ] 메일 서버 실패(500)일 때 앱 문구 구분: "지금 메일을 보낼 수 없어요. 잠시 뒤 다시 해 주세요." (지금은 입력 오류처럼 보임) — 수정안 미작성
- [ ] 위 "3. 시험 순서" 통과 후 커밋 → `dev`로 PR (`.claude/launch.json` 제외)

### Gmail 앱 비밀번호 확인 명령 (비밀번호는 화면에 안 보이고 출력하지 않음)
    python -c "import smtplib,getpass;u=input('Gmail address: ').strip();p=getpass.getpass('App password (hidden): ').replace(' ','');print('length',len(p),'letters',p.isascii() and p.isalpha());s=smtplib.SMTP_SSL('smtp.gmail.com',465);s.login(u,p);print('LOGIN OK');s.quit()"

## 결정 필요

- 개발자 콘솔(Google Cloud)을 누구 계정으로 관리할지
- 메일 발송 계정: treagent Gmail 유지(잠금 해제 대기) / 다른 Gmail / 발송 전용 서비스(Brevo 등)
- 메일 템플릿 문구와 서비스 이름 표기

## 출처

- `dev/app/src/lib/social_login.ts`, `dev/app/src/lib/account_context.tsx`, `dev/server/src/routes/account.js`
- PR [#402](https://github.com/k-1026/TREAGENT/pull/402) 본문 (구글 설정 순서)
- 사용자가 보낸 Supabase 대시보드 화면 (Sign In / Providers, Emails, Google 설정 창, 2026-12-01)
