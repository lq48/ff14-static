"""小龍俯衝用的頭頂箭頭，跨影格、重疊點名、候補與展開人群。"""
import asyncio
import json

from lib import async_playwright, browser
from test_guide_drill import SRC, article
from test_drill_generic import seek

ROLES = ["MT", "ST", "H1", "H2", "H3", "D1", "D2", "D3"]
FIRST, SECOND = "頭標#補一標#一標", "頭標#二標"


def arrow(frame, offset, duration):
    return {"type": "arrow", "time": {"frame": frame, "offset": offset},
            "duration": duration, "color": "#47ff84", "width": 35,
            "from": [0, 62], "to": [0, 26]}


DATA = {
    "roles": ROLES, "waymarks": [], "boss": {"position": [0, 0], "appear": 9},
    "draws": [
        {"kind": "unique", "ids": ROLES, "fixed": ROLES, "rosterOrder": True},
        {"kind": "unique", "ids": ["一標", "二標", "候補"], "fixed": ["ST", "H2", "D1"]},
        {"kind": "rest", "ids": ["補一標"], "from": ["一標", "候補"], "minus": "ST"},
    ],
    "priority": ["補一標", "一標", "二標", *ROLES],
    "moves": [{"time": 0, "group": [0, 0], "id": FIRST},
              {"time": 1, "group": [0, 0], "id": SECOND, "positions": {"補一標": [120, 90]}},
              {"time": 4, "group": [0, 0]}],
    "text": [{"time": 0, "lines": ["一標", "看頭頂", ""]}],
    "statuses": [],
    "effects": [arrow(FIRST, 0, .5), arrow(FIRST, .5, 1.5), arrow(SECOND, 0, 2),
                arrow(FIRST, 3.5, .5), arrow(SECOND, 2.5, .5) | {"time": 3.25}],
}


async def check(p, t, roles):
    await seek(p, t)
    found = await p.locator("[data-headmark]").evaluate_all("""els=>els.map(el=>{
      const role = el.dataset.headmark;
      const token = document.querySelector('[data-unit="'+role+'"]');
      if (el.getAttribute("transform") !== token.getAttribute("transform"))
        throw Error("頭標和角色分離 "+role);
      if (el.querySelector('[transform*="rotate"]'))
        throw Error("頭標不應因為經過人群而旋轉 "+role);
      return role;
    })""")
    assert sorted(found) == sorted(roles), (t, found, roles)
    assert await p.locator("[data-shape=arrow]").count() == int(3.25 <= t < 3.75)


async def south_run(b):
    # 二標往南、等黑圈、轉西、消標回中。隊友的途經影格不能讓二標停下。
    path = [(0, 0), (0, -80), (0, -160), (0, -160), (-80, -160),
            (-80, -160), (-40, -80), (0, 0), (0, 0), (0, -80)]
    moves = [dict(time=t, group=[0, 0], positions={"二標": list(xy), "MT": [80*t, 0] if t<2 else [80, 0]})
             for t, xy in enumerate(path)]
    moves[0]["id"] = SECOND
    data = dict(DATA, moves=moves, effects=[arrow(SECOND, 0, 5)])
    p, _, errors = await article(b, [
        dict(t="h", id="aa", text="南側跑位"),
        dict(t="drill", id="run", src=SRC, data=json.dumps(data, ensure_ascii=False)),
    ])
    await p.wait_for_selector(".na-seek")

    async def point(t, x, y, role="H2"):
        await seek(p, t)
        world = await p.get_attribute(f'[data-unit="{role}"]', 'data-world')
        a, b = map(float, world.split(","))
        assert abs(a-x) < .001 and abs(b-y) < .001, (role, t, world)

    await check(p, .58, ["H2"])
    for t in [.25, .99, 1, 1.01, 1.75]:
        await point(t, 0, 80*t)
    await point(2.5, 0, 160)
    await point(3.25, -20, 160)
    await point(4.8, -80, 160)
    await check(p, 5, [])
    for t in [5.99, 6, 6.01]:
        await point(t, -40*(7-t), 80*(7-t))
    # 停下後的新機制與未被點名的隊友仍用原本的加減速。
    await point(8.25, 0, 12.5)
    await point(.25, 12.5, 0, "MT")
    await point(1.01, 0, 80.8)
    assert not errors, errors
    await p.context.close()
    print("PASS 綠標保持朝下，南下與回程通過中間點不煞停，保留定點等待和其他機制")


async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            await south_run(b)
            p, _, errors = await article(b, [
                dict(t="h", id="aa", text="俯衝"),
                dict(t="drill", id="dive", src=SRC, data=json.dumps(DATA, ensure_ascii=False)),
            ])
            await p.wait_for_selector(".na-seek")
            for t in [0, .49, .5, .51, .87]:
                await check(p, t, ["D1"])
            await check(p, 1, ["D1", "H2"])
            await p.click(".na-expand")
            await check(p, 1.99, ["D1", "H2"])
            await check(p, 2, ["H2"])
            await check(p, 3, [])
            await check(p, 3.25, [])
            await check(p, 3.5, ["D1"])
            await check(p, 1.3, ["D1", "H2"])
            assert not errors, errors
            print("PASS 頭標跟隨候補與展開隊員，分段無重影，倒帶、空檔與一般箭頭正常")
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
