"""共用導覽列背景音樂，使用真實音檔並記錄 Audio 建立次數。"""
from lib import *

INIT = """
const NativeAudio = window.Audio;
window.tracks = [];
window.Audio = function(...args) {
  const audio = new NativeAudio(...args);
  tracks.push(audio);
  return audio;
};
"""

async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        ctx, p, errors, _ = await open_page(b, 'index.html?mock=member', init=INIT)
        # 本機 http.server 不支援 Range，模擬靜態主機的分段讀取以測試跳轉。
        async def music(route):
            with open(os.path.join(REPO, 'audio', 'mata-ashita.mp3'), 'rb') as f:
                data = f.read()
            start = int(route.request.headers.get('range', 'bytes=0-').split('=')[1].split('-')[0])
            await route.fulfill(status=206, content_type='audio/mpeg', body=data[start:],
                                headers={'Accept-Ranges': 'bytes',
                                         'Content-Range': f'bytes {start}-{len(data)-1}/{len(data)}'})
        await p.route('**/audio/mata-ashita.mp3', music)
        p.set_default_timeout(8000)
        btn = p.locator('.sb-music')
        ok(await btn.get_attribute('aria-pressed') == 'false' and await p.evaluate(
            '!tracks.length && !performance.getEntriesByType("resource").some(r=>r.name.endsWith(".mp3"))'),
            '背景音樂預設關閉，不下載音檔')
        for w in (320, 360, 761, 901, 1091, 1440):
            await p.set_viewport_size(dict(width=w, height=840))
            ok(await btn.is_visible() and await p.locator('.sb-in').evaluate(
                'el => el.scrollWidth <= el.clientWidth'), f'{w}px 音樂鍵可見且導覽列未溢出')
        await btn.press('Enter')
        await p.wait_for_function('tracks[0]?.currentTime > 0')
        ok(await btn.get_attribute('aria-pressed') == 'true' and await p.evaluate(
            'tracks[0].loop && tracks[0].duration > 0'), '鍵盤啟動循環播放')
        await p.evaluate('tracks[0].currentTime = 20')
        await p.wait_for_function('tracks[0].currentTime > 20')
        await p.click('#sbUbtn')
        await p.keyboard.press('Escape')
        ok(await p.evaluate('tracks.length === 1 && tracks[0].currentTime >= 20 && !tracks[0].paused'),
           '重畫選單沿用同一個音源')
        await p.goto('http://localhost:8765/events.html?mock=member')
        await p.wait_for_function('tracks[0]?.readyState >= 1')
        # 瀏覽器可能阻擋自動播放，使用者仍可按鍵續播。
        if await p.evaluate('tracks[0].paused'):
            await btn.click()
        await p.wait_for_function('tracks[0].currentTime > 20 && !tracks[0].paused')
        ok(await btn.get_attribute('aria-pressed') == 'true', '同分頁換頁接續原進度')
        await btn.click()
        ok(await p.evaluate('tracks[0].paused') and await btn.get_attribute('aria-pressed') == 'false',
           '再次點選立即暫停')
        await p.reload()
        await btn.wait_for()
        ok(await p.evaluate('!tracks.length'), '暫停後重新整理保持安靜')
        await btn.click()
        await p.wait_for_function('tracks[0]?.currentTime > 20 && !tracks[0].paused')
        await p.evaluate("""() => {
          const video = document.createElement('button');
          video.dataset.a = 'vplay';
          document.body.append(video);
          video.click();
        }""")
        await p.wait_for_function("document.querySelector('.sb-music').getAttribute('aria-pressed')==='false'")
        ok(await p.evaluate('tracks[0].paused'), '點擊攻略影片播放鍵時暫停配樂')
        ok(not errors, '過程沒有頁面錯誤 ' + str(errors))
        await ctx.close()
        await b.close()

asyncio.run(main())
