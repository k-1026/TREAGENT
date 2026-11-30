# 계정 찾기·가입 설계 v3 (아이디 + 메일 코드)

## v2에서 바뀐 것

- 로그인 식별자에 **아이디**를 더합니다. 이메일은 본인 확인과 로그인에 계속 씁니다.
- 가입 확인, 아이디 찾기, 비밀번호 찾기를 **메일 코드**로 합니다 ([v2](account_recovery_design_v2.md)의 링크 방식 대체).
- 닉네임으로 아이디를 찾는 기능은 없앱니다. 닉네임은 부르는 이름으로만 씁니다.
- 메일 링크를 읽던 `app/src/lib/recovery_link.ts`, `recovery_hash.ts`는 삭제했습니다 (v2에 적힌 파일).
- 2026-11-30 확인: `localhost`에서 보낸 재설정 링크가 배포 웹 첫 주소로 열려 첫 화면이 나왔습니다 (Supabase auth 로그, 원인은 Redirect URLs 미등록 `[추정]`).

## 화면

| 화면 | 흐름 | 파일 |
|---|---|---|
| 가입 `/signup` | 아이디·이메일·비밀번호 → 코드 입력 → 첫 만남 | `app/src/app/signup.tsx` |
| 로그인 `/login` | 아이디 또는 이메일 + 비밀번호 | `app/src/app/login.tsx` |
| 아이디 정하기 `/set_username` | 아이디가 없는 계정만 | `app/src/app/set_username.tsx` |
| 아이디 찾기 `/find_id` | 이메일 → 코드 → 아이디 → 로그아웃 | `app/src/app/find_id.tsx` |
| 비밀번호 찾기 `/forgot_password` | 이메일 → 코드·새 비밀번호 → 홈 | `app/src/app/forgot_password.tsx` |

## 아이디 규칙

- 영문 소문자와 숫자 4~20자. 대문자는 소문자로 바꿉니다 `[결정 필요: 팀 확인 전]`.
- 계정마다 1개, 정한 뒤에는 바꾸지 못합니다.
- 가입 때 입력한 아이디는 코드 확인 뒤에 저장합니다. 그 사이에 다른 사람이 쓰면 `/set_username`에서 다시 정합니다.

## 서버

| 주소 | 로그인 | 요청 → 응답 |
|---|---|---|
| `POST /account/username/check` | 없음 | `{ username }` → `{ available }` |
| `POST /account/login` | 없음 | `{ username, password }` → `{ accessToken, refreshToken }` |
| `GET /account/username` | 필요 | → `{ username }` (없으면 `null`) |
| `POST /account/username` | 필요 | `{ username }` → `{ username }`, 409 `USERNAME_TAKEN`·`USERNAME_LOCKED` |

- 아이디 로그인은 서버가 이메일을 찾아 Supabase에 로그인합니다. 앱에는 이메일을 돌려주지 않습니다.
- 없는 아이디와 틀린 비밀번호는 같은 답(401 `INVALID_LOGIN`)입니다.
- 비밀번호, 아이디, 이메일, 토큰은 로그에 남기지 않습니다.
- 횟수 제한(10분, 임시 값 `[확인 필요]`): 확인은 접속 위치별 30회·전체 300회, 로그인은 접속 위치별 10회·아이디별 **실패** 10회.
- 아이디 로그인에는 전체 제한이 없습니다. 성공한 로그인, CAPTCHA 거절, 서버·Supabase 문제로 끝난 시도는 아이디별 횟수에 세지 않습니다 (2026-11-30 보안 검토 반영).
- `SUPABASE_ANON_KEY`(공개 키)가 서버에 없으면 아이디 로그인은 503입니다. 이메일 로그인은 그대로 됩니다.

## CAPTCHA (Cloudflare Turnstile)

- 검사는 Supabase가 합니다 (Authentication의 CAPTCHA 보호). 앱은 확인 값을 받아 로그인 계열 요청에 함께 보냅니다.
- 확인 상자가 붙는 곳: 가입(코드 다시 받기 포함), 로그인, 아이디 찾기, 비밀번호 찾기, 비밀번호 변경, 회원 탈퇴.
- 아이디 로그인은 서버가 값을 그대로 Supabase에 넘깁니다. 거절되면 400 `CAPTCHA_FAILED`입니다. 이 요청만 본문을 8KB까지 받습니다.
- 사이트 키(`EXPO_PUBLIC_TURNSTILE_SITE_KEY`, 공개 값)가 비어 있으면 상자를 보이지 않고 예전처럼 동작합니다.
- 비밀 키는 Supabase 설정에만 넣습니다.
- 화면 파일: `app/src/components/captcha_box.web.tsx`(웹), `captcha_box.tsx`(휴대폰, WebView), `use_captcha.tsx`.
- 무료 요금제는 확인 횟수 제한이 없고 위젯 20개, 위젯당 도메인 10개입니다 (Cloudflare 문서, 2026-08-14 수정본).

### 켜는 순서 (순서를 바꾸면 로그인이 막힙니다)

1. Cloudflare에서 Turnstile 위젯을 만듭니다. 허용 도메인에 `treagent-web.vercel.app`, `localhost`를 넣습니다.
2. 사이트 키를 `dev/app/.env`와 Vercel 환경변수에 넣습니다. 팀원도 각자 `.env`에 넣어야 합니다.
3. 앱과 서버를 배포하고, 배포 웹에서 확인 상자가 보이는지 봅니다.
4. 마지막에 Supabase Authentication → Bot and Abuse Protection에서 CAPTCHA 보호를 켜고 Turnstile 비밀 키를 넣습니다.
5. 가입, 로그인, 코드 확인, 비밀번호 변경을 한 번씩 시험합니다. 문제가 있으면 4번을 끕니다.

- 시험용 사이트 키 `1x00000000000000000000AA`는 상자 모양 확인용입니다. Supabase를 실제 비밀 키로 켠 상태에서는 거절됩니다.
- `[확인 필요]` 코드 확인(`verifyOtp`)에도 CAPTCHA를 요구하는지, 휴대폰 WebView에서 상자가 동작하는지.

## DB

- `supabase/migrations/create_account_usernames.sql`: `account_usernames` 표. 계정이 삭제되면 함께 지워집니다.
- 표가 아직 없으면 아이디 확인에 실패하고, 앱은 아이디 화면을 강요하지 않고 넘어갑니다.

## 사람이 직접 하는 설정 (순서대로)

1. 팀용 Gmail을 만들고 2단계 인증 뒤 앱 비밀번호를 발급합니다 `[확인 필요]`.
2. Supabase Authentication의 SMTP 설정: `smtp.gmail.com`, 포트 `465` 또는 `587`, 사용자·보내는 주소는 Gmail 주소, 비밀번호는 앱 비밀번호.
3. 메일 템플릿에 코드를 넣습니다.

| 템플릿 | 바꿀 내용 |
|---|---|
| Confirm signup | 코드 추가. 링크는 새 화면이 배포될 때까지 남깁니다 |
| Magic Link | 코드로 교체 (아이디 찾기) |
| Reset Password | 코드로 교체 (비밀번호 찾기) |

```html
<p>인증 코드: <strong>{{ .Token }}</strong></p>
```

4. Supabase SQL Editor에서 `create_account_usernames.sql`을 실행합니다 (공유 DB).
5. 서버 환경변수에 `SUPABASE_ANON_KEY`를 넣습니다 (`dev/server/.env`, Railway Variables).
6. 1~5가 끝난 뒤에 `dev`에 병합합니다. `dev → main`은 자동으로 배포됩니다.

## 알려진 한계

- 아이디 중복 확인은 그 아이디가 쓰이는지 알려 줍니다.
- CAPTCHA를 켜기 전에는 남이 일부러 10번 틀려 그 아이디의 로그인을 10분 막을 수 있습니다. 켠 뒤에는 시도마다 사람 확인이 필요합니다. 이메일 로그인은 됩니다.
- 아이디 로그인 전체 제한이 없어, CAPTCHA를 켜기 전에는 접속 위치를 많이 쓰면 여러 아이디를 계속 시도할 수 있습니다.
- 아이디 중복 확인의 전체 제한(300회)은 모두가 함께 씁니다. 여러 곳에서 채우면 가입의 중복 확인이 10분 막힐 수 있습니다.
- 서버에서 로그인하므로 Supabase에는 접속 위치가 서버 하나로 보입니다. Supabase 자체 제한 값은 `[확인 필요]`.
- 횟수 기록은 서버 메모리에 있어 서버를 다시 켜면 초기화됩니다.
- 코드 확인 뒤 앱을 닫으면 로그인 상태가 남을 수 있습니다.

## 구현 순서

1. SQL, 서버 규칙·저장소·로그인 호출·라우터 (테스트 먼저)
2. 앱: 아이디 상태 보관, 가입·로그인·아이디 정하기
3. 앱: 아이디 찾기·비밀번호 찾기
4. 서버 테스트, 타입 검사, 웹 화면 확인

## 비교한 방식

| 항목 | 선택 | 제외 |
|---|---|---|
| 본인 확인 | 메일 코드 (Supabase 생성) | 메일 링크: 돌아올 주소 설정 필요 / 휴대폰·본인인증: 비용·계약 / 서버가 코드 생성: 저장·검증을 직접 만들어야 함 |
| 아이디 로그인 | 서버가 대신 로그인 | 앱이 아이디로 이메일 조회: 남의 이메일이 드러남 |

## 결정 필요

- 아이디 규칙과 횟수 제한 값.
- CAPTCHA를 켜는 시점.
- 가입 확인 템플릿의 링크를 지우는 시점.

## 출처

- `dev/server/src/routes/account.js`, `dev/app/src/app/_layout.tsx`
- https://supabase.com/docs/guides/auth/auth-email-passwordless
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier
- https://developers.google.com/workspace/gmail/imap/imap-smtp
- https://supabase.com/docs/guides/auth/auth-captcha
- https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/
- https://developers.cloudflare.com/turnstile/get-started/mobile-implementation/
- https://developers.cloudflare.com/turnstile/troubleshooting/testing/
- https://developers.cloudflare.com/turnstile/plans/
- Supabase 프로젝트 auth 로그 (2026-11-30 조회)
