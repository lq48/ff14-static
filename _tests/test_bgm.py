"""共用導覽列背景音樂，使用真實音檔並記錄 Audio 建立次數。"""
from lib import *

INIT = """
// 固定 UTC 13:59，避免測試執行中剛好跨到台灣晚上十點。
window.testMusicTime = Date.parse('2026-12-19T13:59:00Z');
Date.now = () => window.testMusicTime;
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
            filename = os.path.basename(route.request.url)
            with open(os.path.join(REPO, 'audio', filename), 'rb') as f:
                data = f.read()
            start = int(route.request.headers.get('range', 'bytes=0-').split('=')[1].split('-')[0])
            await route.fulfill(status=206, content_type='audio/mpeg', body=data[start:],
                                headers={'Accept-Ranges': 'bytes',
                                         'Content-Range': f'bytes {start}-{len(data)-1}/{len(data)}'})
        await p.route('**/audio/*.mp3', music)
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
        async def set_time(utc):
            await p.evaluate('t => window.testMusicTime = Date.parse(t)', utc)

        async def finish_and_check(filename):
            await p.evaluate('tracks[0].currentTime = tracks[0].duration - 0.5')
            await p.wait_for_function("""name => tracks[0].src.endsWith(name)
                && tracks[0].currentTime > 0 && tracks[0].currentTime < 6
                && !tracks[0].paused && tracks[0].loop""", arg=filename)
            return await p.evaluate('tracks.length === 1')

        day, night = 'mata-ashita.mp3', 'yuki-no-furu-yoru-ni.mp3'
        ok(await p.evaluate('tracks[0].src.endsWith("mata-ashita.mp3")'), '台灣 21:59 播放交響版')
        await btn.click()
        await set_time('2026-12-19T14:00:00Z')
        await p.wait_for_function('!tracks[0].loop')
        ok(await p.evaluate('!tracks[0].paused && tracks[0].currentTime >= 20'), '22:00 當下不中斷')
        ok(await finish_and_check(night), '播完才換鋼琴版，沿用單一播放器')
        ok('雪の降る夜に' in await btn.get_attribute('aria-label'), '夜間音樂鍵顯示鋼琴曲名')
        await btn.click()
        await set_time('2026-12-19T21:59:59Z')
        await btn.click()
        await p.wait_for_function('!tracks[0].paused && tracks[0].loop')
        ok(await p.evaluate('tracks[0].src.endsWith("yuki-no-furu-yoru-ni.mp3")'), '05:59 仍播鋼琴版')
        await set_time('2026-12-19T22:00:00Z')
        await p.wait_for_function('!tracks[0].loop')
        ok(await finish_and_check(day), '06:00 播完後回到交響版')
        await btn.click()
        await set_time('2026-12-20T16:00:00Z')
        ok(await p.evaluate('tracks[0].paused'), '暫停後跨時段不會自行播放')
        await btn.click()
        await p.wait_for_function('tracks[0].currentTime > 0 && !tracks[0].paused')
        ok(await p.evaluate('tracks[0].src.endsWith("yuki-no-furu-yoru-ni.mp3")'), '午夜點播放立即選鋼琴版')
        ok(not errors, '過程沒有頁面錯誤 ' + str(errors))
        await ctx.close()
        await b.close()

asyncio.run(main())
