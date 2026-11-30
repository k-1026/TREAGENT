"""실제 앱(로컬 개발 서버)의 홈 화면을 영상 바탕 그림으로 찍는다.

개발 빌드의 홈 미리보기(?state=none)는 로그인 없이 열린다 (dev/app/src/app/_layout.tsx:76-78).
찍기 전에 영상에서 따로 움직일 것(하랑이, 말풍선)과 개발용·자리표시 요소만 숨긴다. 화면 구성은 바꾸지 않는다.
  python capture_app.py http://localhost:8082
"""
import asyncio
import pathlib
import sys

from playwright.async_api import async_playwright

HERE = pathlib.Path(__file__).resolve().parent
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8082"

CLEAN = r"""
() => {
  const css = document.createElement('style');
  css.textContent = 'img[src*="harangi_pixel_idle"], .gamead-hide { visibility: hidden !important; }';
  document.head.appendChild(css);
  const mark = (el) => { if (el) el.classList.add('gamead-hide'); };
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
  const divs = [...document.querySelectorAll('div')];
  document.querySelectorAll('img').forEach((i) => { if (i.src.includes('harangi_pixel_idle')) mark(i.parentElement); });   // 하랑이 (RN 웹은 부모 칸의 배경으로 그림)
  for (const e of divs) {
    const cs = getComputedStyle(e), t = own(e).trim();
    if (cs.backgroundColor === 'rgba(42, 31, 45, 0.92)') mark(e);                 // 개발용 홈 상태 패널
    if (t.startsWith('[개발]')) mark(e.parentElement && e.parentElement.children.length === 1 ? e.parentElement : e);
    if (t.startsWith('기온 ') || t.startsWith('길동무 님')) {                       // 날씨 배지, 기본 말풍선 (자리표시)
      let p = e; while (p.parentElement && getComputedStyle(p).borderTopWidth === '0px') p = p.parentElement; mark(p);
    }
    if (t.endsWith(' [임시]')) e.firstChild.textContent = e.firstChild.textContent.replace(' [임시]', '');
  }
}
"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        pg = await b.new_page(viewport={"width": 390, "height": 693}, device_scale_factor=5.5385)
        await pg.goto(f"{BASE}/?state=none")
        await pg.wait_for_timeout(7000)
        await pg.evaluate(CLEAN)
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(HERE / "plates" / "home_none.png"))
        await b.close()


asyncio.run(main())
