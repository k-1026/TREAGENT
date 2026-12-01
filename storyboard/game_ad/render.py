"""게임형 홍보 영상 렌더러.

index.html의 render(t)를 프레임마다 불러 Chrome으로 찍고, ffmpeg로 MP4를 만든다.
같은 입력이면 같은 영상이 나온다 (시간 값으로만 그림을 정함).

  python render.py snap 0 3.3 7.6 ...   # 원하는 시각의 정지 화면 (qa/ 폴더)
  python render.py video                # 전체 영상 (game_ad_v2.mp4, 소리 포함)

필요: Playwright(파이썬), Google Chrome, imageio-ffmpeg (ffmpeg 실행 파일)
"""
import asyncio
import pathlib
import subprocess
import sys

from playwright.async_api import async_playwright

HERE = pathlib.Path(__file__).resolve().parent
FPS = 30
DURATION = 29.9
W, H = 1080, 1920


def ffmpeg_exe() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


async def open_page(p):
    b = await p.chromium.launch(channel="chrome", args=["--allow-file-access-from-files"])
    pg = await b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    await pg.goto((HERE / "index.html").as_uri())
    await pg.evaluate("window.__ready")
    return b, pg


async def snap(times):
    out = HERE / "qa"
    out.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b, pg = await open_page(p)
        for t in times:
            await pg.evaluate(f"render({t})")
            await pg.screenshot(path=str(out / f"t{float(t):05.2f}.png"))
        await b.close()


async def video():
    n = int(round(DURATION * FPS))
    silent = HERE / "game_ad_v2_silent.mp4"
    ff = subprocess.Popen(
        [ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-i", "-",
         "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(silent)],
        stdin=subprocess.PIPE,
    )
    async with async_playwright() as p:
        b, pg = await open_page(p)
        for i in range(n):
            await pg.evaluate(f"render({i / FPS})")
            ff.stdin.write(await pg.screenshot(type="png"))
            if i % 60 == 0:
                print(f"frame {i}/{n}", flush=True)
        await b.close()
    ff.stdin.close()
    ff.wait()
    audio = HERE / "audio" / "game_ad_mix_v2.wav"
    final = HERE / "game_ad_v2.mp4"
    if audio.exists():
        subprocess.run([ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(silent), "-i", str(audio),
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(final)], check=True)
        silent.unlink()
    else:
        silent.replace(final)
    print("done", final)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "video"
    if cmd == "snap":
        asyncio.run(snap(sys.argv[2:]))
    else:
        asyncio.run(video())
