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
      return role;
    })""")
    assert sorted(found) == sorted(roles), (t, found, roles)
    assert await p.locator("[data-shape=arrow]").count() == int(3.25 <= t < 3.75)


async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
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
