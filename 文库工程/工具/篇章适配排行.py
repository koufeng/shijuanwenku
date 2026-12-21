"""用作品目录中的篇章标识生成独立的离线选题榜。"""

import re
from collections import Counter
from html import escape
from pathlib import Path

from 作品页面 import THEME_MENU, STANDALONE_THEME, link, relative_url, site_url, save_if_changed, web_text
from 作品适配排行 import MEDIA


PAGE = "AIGC适配榜.html"
LABELS = ("故事", "视听", "独立", "制作")
TRIALS = {"短片": "试拍", "条漫": "试画", "有声叙事": "试音"}


def rank_chapters(book, data):
    chapters = {c["id"]: c for c in book["chapters"]}
    ratings = {}
    if data["bookId"] != book["bookId"]:
        raise ValueError("篇章适配榜与书目标识不符")
    for r in data["ratings"]:
        cid = r["id"]
        if cid in ratings or cid not in chapters or r["title"] != chapters[cid]["title"]:
            raise ValueError(f"篇章评分重复或篇名不符 {cid}")
        scores = r["scores"]
        if len(scores) != 4 or any(type(s) is not int or not 1 <= s <= 25 for s in scores):
            raise ValueError(f"{cid} 每项应为 1 至 25 的整数")
        if r["medium"] not in MEDIA or not all(r[k].strip() for k in ("reason", "advice")):
            raise ValueError(f"{cid} 缺少改编形式、理由或制作建议")
        if "test" in r:
            sample = r["test"]
            if not all(sample[k].strip() for k in ("quote", "length", "scene")):
                raise ValueError(f"{cid} 样段不完整")
        ratings[cid] = r
    missing = chapters.keys() - ratings.keys()
    if missing:
        raise ValueError(f"篇章漏评 {sorted(missing)}")
    # Python 稳定排序。四项全同保留作品目录的顺序，与评分文件的行号无关。
    def key(cid):
        s = ratings[cid]["scores"]
        return sum(s), s[2], s[3], s[1]

    return [(chapters[cid], ratings[cid]) for cid in sorted(chapters, key=key, reverse=True)]


def trial_html(ch, rating, href):
    trial = rating.get("test")
    if not trial:
        return "故事简介", ""
    quote = trial["quote"]
    matches = [n for n, p in enumerate(ch["passages"], 1) if quote in p["original"]]
    if len(matches) != 1:
        raise ValueError(f'{ch["id"]} 的样段引文未在本篇原文唯一命中')
    n = matches[0]
    label = TRIALS[rating["medium"]] + " " + trial["length"]
    jump = link(f"{href}-p{n}", f"原文第 {n} 段")
    content = (f'<div class="trial"><h3>{escape(label)} · 改编建议</h3>'
               f'<p>{escape(trial["scene"])}</p><blockquote>{jump}'
               f'<span lang="zh-Hant">{escape(quote)}</span></blockquote></div>')
    return label + " · 故事简介", content


def entry(ch, r, rank, order, current):
    cid, medium, scores = ch["id"], r["medium"], r["scores"]
    href = relative_url(current, ch["readerHref"])
    title = link(href, ch["title"])
    review = link(site_url(ch["siteRoute"]), "在文库中阅读")
    source = link(ch["sourceUrl"], "底本", True)
    aliases = " ".join([ch.get("originalTitle", ""), *ch.get("indexTitles", []), *ch.get("searchTitles", [])])
    themes = ch.get("themes", [])
    note = f'<p class="note">{escape(ch["sourceNote"])}</p>' if ch.get("sourceNote") else ""
    label, trial = trial_html(ch, r, href)
    parts = "".join(f'<span>{name} <b>{s}</b></span>' for name, s in zip(LABELS, scores))
    return f'''<article class="entry" id="{escape(cid)}" data-order="{order}" data-vol="{ch['volume']}"
 data-medium="{medium}" data-alias="{escape(aliases)}" data-themes="{escape("|".join(themes))}" data-scores="{" ".join(map(str, scores))}">
<a class="rank{' top-rank' if rank < 4 else ''}" href="#{escape(cid)}" aria-label="全书第 {rank} 名">{rank:02d}</a>
<div class="identity"><h2>{title}</h2><div class="loc">{escape(ch["location"])}</div>
<div class="theme">{escape(" · ".join(themes))}</div></div>
<div class="grade"><strong>{sum(scores)}</strong><span>{medium}</span><div class="parts">{parts}</div></div>
<div class="argument"><div class="columns"><p class="reason">{escape(r['reason'])}</p>
<p class="advice">{escape(r['advice'])}</p></div>
<div class="links">{link(href,"原文与白话")} {review} {source}</div>
<details class="expand"><summary>{escape(label)}</summary>{trial}
<div class="synopsis"><h3>故事简介</h3>{web_text(ch["summary"])}{note}</div></details></div></article>'''


def build_chapter_ranking(root, book, data):
    ordered = rank_chapters(book, data)
    current = book["readerHref"].rsplit("/", 1)[0] + "/" + PAGE
    order = {c["id"]: i for i, c in enumerate(book["chapters"])}
    rows = [entry(ch, r, rank, order[ch["id"]], current) for rank, (ch, r) in enumerate(ordered, 1)]
    by_id = {ch["id"]: (rank, ch, r) for rank, (ch, r) in enumerate(ordered, 1)}
    picks = []
    for p in data["picks"]:
        rank, ch, r = by_id[p["id"]]
        if "test" not in r:
            raise ValueError(f'{ch["title"]} 缺少精选样段')
        picks.append(f'<a href="#{escape(ch["id"])}"><span>{escape(p["aim"])}<i> · 第 {rank} 名</i></span>'
                     f'<b>{escape(ch["title"])}</b><small>{escape(p["why"])}</small></a>')
    themes = Counter(t for ch, _ in ordered for t in ch.get("themes", []))
    counts = Counter(r["medium"] for _, r in ordered)
    trials = sum("test" in r for _, r in ordered)
    args = {
        "主题设置": STANDALONE_THEME, "主题菜单": THEME_MENU,
        "书名": escape(book["bookTitle"]), "作者": escape(book["author"]), "版本": escape(book["edition"]),
        "核对": link(book["indexSourceUrl"], "核对原书目录", True),
        "短片榜": link(book["shortRankingHref"], "两分钟短片榜") if book.get("shortRankingHref") else "",
        "篇数": len(ordered), "范围": escape(data["scope"]), "精选": "\n".join(picks),
        "样段数": trials, "榜单": "\n".join(rows),
        "形式": "".join(f'<option value="{m}">{m} · {counts[m]}</option>' for m in MEDIA),
        "题材": "".join(f'<option value="{escape(t)}">{escape(t)} · {n}</option>' for t, n in themes.most_common()),
        "卷次": "".join(f'<option value="{v["volume"]}">{escape(v["label"])}</option>' for v in book["volumes"]),
    }
    template = Path(__file__).with_name("篇章适配榜模板.html").read_text(encoding="utf-8")
    html = re.sub(r"{{(\w+)}}", lambda m: str(args[m[1]]), template)
    save_if_changed(root / "作品" / book["readerDir"] / PAGE, html)
    print(f'{book["bookTitle"]}篇章适配榜共 {len(rows)} 篇，含 {trials} 个试作样段')
    return PAGE
