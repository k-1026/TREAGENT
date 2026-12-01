# storyboard/game_ad/

게임형 홍보 영상(9:16)의 작업 파일과 결과물입니다. 장면 설명은 [../game_ad_storyboard_v2.md](../game_ad_storyboard_v2.md)(지금 판)와 [../game_ad_storyboard_v1.md](../game_ad_storyboard_v1.md)(이전 판)를 봅니다.

## 파일

| 파일 | 내용 |
|---|---|
| `game_ad_v2.mp4` | 결과 영상 v2 (1080 × 1920, 30fps, 29.9초, 소리 포함). 오늘의 길·미션이 하랑이 대화 |
| `game_ad_v1.mp4` | 이전 판 v1 (29초). `index.html`은 v2만 그립니다 |
| `index.html` | 장면 파일. `render(t)`가 t초의 화면을 그립니다. 그림은 저장소 원본을 상대경로로 불러옵니다 |
| `render.py` | Chrome으로 프레임을 찍어 MP4로 묶습니다 |
| `capture_app.py` | 로컬에서 띄운 실제 앱 홈 화면을 찍어 `plates/home_none.png`를 만듭니다 (개발 서버 필요) |
| `plates/` | 실제 앱 화면 바탕 그림 |
| `make_audio.py` | 임시 8비트 반주와 효과음을 코드로 만듭니다 (`audio/game_ad_mix_v2.wav`) |
| `audio/` | `make_audio.py`가 만드는 소리 파일 (커밋하지 않음, `.gitignore`) |
| `qa/` | 검수용 정지 화면 (커밋하지 않음, `.gitignore`) |

## 다시 만들기

실행 위치는 이 폴더입니다. Python, Playwright, Google Chrome, `imageio-ffmpeg`가 필요합니다.

```
python capture_app.py http://localhost:8082   # dev/app을 npx expo start --web 으로 띄운 뒤
python make_audio.py
python render.py video
python render.py snap 3.3 14.5 22.0   # 원하는 시각의 정지 화면만
```

## 지켜야 할 것

- 하랑이 그림은 원본만 씁니다. 옮기기, 같은 비율로 키우기, 깡충 뛰기, 포즈 바꾸기만 합니다.
- 앱 화면은 `dev/app/src`의 화면 구성과 문구를 따릅니다. 바꾼 곳은 스토리보드 7절에 적습니다.
- 이 폴더의 html은 배포에서 뺐습니다 (`.github/site/exclude.txt`).
