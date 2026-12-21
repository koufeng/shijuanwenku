"""从逐篇评分生成离线短片榜，沿用作品的篇章与审核标识。"""

import re
from collections import Counter
from html import escape
from pathlib import Path

from 作品页面 import THEME_MENU, STANDALONE_THEME, link, relative_url, site_url, save_if_changed, web_text
from 篇章适配排行 import PAGE as GENERAL_PAGE, rank_chapters

PAGE = "两分钟短片榜.html"
SCALE = (("画面", 50), ("完整", 25), ("开场", 15), ("制作", 10))
SCOPES = ("整篇", "选段", "暂缓")


def short_ratings(book, data):
    if data["bookId"] != book["bookId"]:
        raise ValueError("短片评分与书目标识不符")
    chapters = {c["id"]: c for c in book["chapters"]}
    ratings = {}
    for r in data["ratings"]:
        cid = r["id"]
        if cid in ratings or cid not in chapters or r["title"] != chapters[cid]["title"]:
            raise ValueError(f"短片条目重复或篇名不符 {cid}")
        scores, scope, secs = r["scores"], r["scope"], r["seconds"]
        if len(scores) != len(SCALE) or any(type(n) is not int or not 1 <= n <= cap
                                          for n, (_, cap) in zip(scores, SCALE)):
            raise ValueError(f"{cid} 短片分项超限")
        if scope not in SCOPES or not r["reason"].strip():
            raise ValueError(f"{cid} 取材或理由无效")
        if type(secs) is not int or not (secs == 0 if scope == "暂缓" else 0 < secs <= 120):
            raise ValueError(f"{cid} 取材与成片时长不符")
        if "trial" in r:
            t = r["trial"]
            if not secs or any(not t[k].strip() for k in ("quote", "frame", "motion", "check")):
                raise ValueError(f"{cid} 试镜建议不完整")
            if (any(type(n) is not int or n < 1 or not label.strip() for n, label in t["beats"])
                    or sum(n for n, _ in t["beats"]) != secs):
                raise ValueError(f"{cid} 各段节奏与总片长不符")
        ratings[cid] = r
    if missing := chapters.keys() - ratings.keys():
        raise ValueError(f"短片榜漏评 {sorted(missing)}")
    # 依底本顺序稳定排序，暂缓篇目单列在最后，不参与排名。
    def priority(cid):
        r = ratings[cid]
        if not r["seconds"]:
            return (0,)
        scores = r["scores"]
        return sum(scores), *scores[:3]

    return [(chapters[k], ratings[k]) for k in sorted(chapters, key=priority, reverse=True)]


def trial_panel(ch, r, href):
    t = r.get("trial")
    if not t:
        return ""
    quote = t["quote"]
    found = [n for n, p in enumerate(ch["passages"], 1) if quote in p["original"]]
    if len(found) != 1:
        raise ValueError(f'{ch["id"]} 试镜引文未能定位到唯一原文段落')
    n = found[0]
    jump = link(f"{href}-p{n}", f"原文第 {n} 段")
    beats = "".join(f'<span><b>{sec} 秒</b> {escape(label)}</span>' for sec, label in t["beats"])
    prompts = "".join(
        f'<section><h3>{label}<button class="copy" type="button" aria-label="复制{label}">复制</button></h3>'
        f'<p class="prompt">{escape(t[key])}</p></section>'
        for key, label in (("frame", "静帧提示词"), ("motion", "接上图 · 5 秒动作提示词")))
    return f'''<details class="trial"><summary>试画面 · 静帧与 5 秒动镜</summary>
<div class="panel"><div class="beat"><strong>建议剪辑 · {r["seconds"]} 秒</strong>{beats}</div>
<div class="prompts">{prompts}</div>
<p class="check"><b>看片要点</b>　{escape(t["check"])}</p>
<blockquote>{jump}　<span lang="zh-Hant">「{escape(quote)}」</span></blockquote></div></details>'''


def entry(ch, r, rank, order, old_rank, current):
    cid, scope, scores = ch["id"], r["scope"], r["scores"]
    href = relative_url(current, ch["readerHref"])
    aliases = [ch.get("originalTitle", ""), *ch.get("indexTitles", []), *ch.get("searchTitles", [])]
    themes = ch.get("themes", [])
    review = link(site_url(ch["siteRoute"]), "在文库中阅读")
    compare = link(GENERAL_PAGE + "#" + cid, f"综合榜第 {old_rank} 名") if old_rank else ""
    parts = "".join(f'<span>{title} <b>{v}</b></span>' for (title, _), v in zip(SCALE, scores))
    note = f'<p class="meta">{escape(ch["sourceNote"])}</p>' if ch.get("sourceNote") else ""
    duration = f'<strong>{r["seconds"]} <small>秒</small></strong>' if rank else ''
    why = f'<p class="why">{escape(r["why"])}</p>' if r.get("why") else ""
    label = f"全书第 {rank} 名" if rank else "暂缓，未排名"
    num = f"{rank:02d}" if rank else "—"
    return f'''<article id="{escape(cid)}" class="entry{' top' if rank and rank <= 3 else ''}"
 data-volume="{ch["volume"]}" data-alias="{escape(" ".join(aliases))}" data-themes="{escape("|".join(themes))}"
 data-scope="{scope}" data-order="{order}" data-time="{r['seconds']}" data-scores="{" ".join(map(str,scores))}">
<a class="rank" href="#{escape(cid)}" aria-label="{label}">{num}</a>
<div class="name"><h2>{link(href,ch["title"])}</h2><p>{escape(ch["location"])}</p>
<p class="tags">{escape(" · ".join(themes))}</p></div>
<div class="time">{duration}<span class="s{SCOPES.index(scope)}">{scope}</span></div>
<div class="points"><strong>{sum(scores)}</strong><div>{parts}</div></div>
<div class="body"><p class="reason">{escape(r["reason"])}</p>{why}
{trial_panel(ch,r,href)}
<div class="links">{link(href,"原文与白话")}{review}{compare}{link(ch["sourceUrl"],"底本",True)}</div>
<details class="story"><summary>故事简介</summary>{web_text(ch["summary"])}{note}</details></div>
</article>'''


def build_short_ranking(root, book, data, general):
    ordered = short_ratings(book, data)
    old = {} if not general else {c["id"]: n for n, (c, _) in enumerate(rank_chapters(book, general), 1)}
    current = book["readerHref"].rsplit("/", 1)[0] + "/" + PAGE
    order = {c["id"]: i for i, c in enumerate(book["chapters"])}
    index = {ch["id"]: (i if r["seconds"] else None, ch, r) for i, (ch, r) in enumerate(ordered, 1)}
    rows = [entry(ch, r, rank, order[cid], old.get(cid), current)
            for cid, (rank, ch, r) in index.items()]
    cards = []
    for p in data["picks"]:
        rank, ch, r = index[p["id"]]
        if not rank or "trial" not in r:
            raise ValueError(f'{ch["title"]} 精选缺少试镜')
        cards.append(f'''<a href="#{escape(ch["id"])}"><span>{escape(p["label"])} · 第 {rank} 名</span>
<strong>{escape(ch["title"])} <small>{r["seconds"]} 秒</small></strong><p>{escape(p["why"])}</p></a>''')
    themes = Counter(t for ch, _ in ordered for t in ch["themes"])
    counts = Counter(r["scope"] for _, r in ordered)
    trials = sum("trial" in r for _, r in ordered)
    ranked = len(rows) - counts["暂缓"]
    args = {
        "主题设置": STANDALONE_THEME, "主题菜单": THEME_MENU,
        "书名": escape(book["bookTitle"]), "作者": escape(book["author"]), "版本": escape(book["edition"]),
        "范围": escape(data["scope"]), "核对": link(book["indexSourceUrl"], "核对原书目录", True),
        "综合": link(GENERAL_PAGE, "综合适配榜") if general else "",
        "篇数": len(rows), "上榜": ranked, "样段数": trials, **counts,
        "精选": "".join(cards), "榜单": "\n".join(rows),
        "取材": "".join(f'<option value="{k}">{k} · {counts[k]}</option>' for k in SCOPES),
        "题材": "".join(f'<option value="{escape(t)}">{escape(t)} · {n}</option>' for t, n in themes.most_common()),
        "卷次": "".join(f'<option value="{v["volume"]}">{escape(v["label"])}</option>' for v in book["volumes"]),
    }
    template = Path(__file__).with_name("两分钟短片榜模板.html").read_text(encoding="utf-8")
    html = re.sub(r"{{(\w+)}}", lambda m: str(args[m[1]]), template)
    save_if_changed(root / "作品" / book["readerDir"] / PAGE, html)
    print(f'{book["bookTitle"]}短片榜共 {len(rows)} 篇，{ranked} 篇上榜，{trials} 组试镜')
    return PAGE
