"""为离线阅读生成独立的作品目录及带篇章锚点的卷页。"""

import os
import posixpath
import re
from collections import defaultdict
from html import escape
from pathlib import Path
from urllib.parse import quote, unquote, urlencode, urlsplit
from uuid import uuid4


CATALOG = "../../index.html#chapters"
SITE = "../../index.html"
TOOLS = Path(__file__).resolve().parent
THEME_MENU = (TOOLS / "主题.html").read_text(encoding="utf-8")
THEME_HEAD = ("<style>" + (TOOLS / "主题.css").read_text(encoding="utf-8") + "</style>"
              + "<script>" + (TOOLS / "主题.js").read_text(encoding="utf-8") + "</script>")
STANDALONE_THEME = THEME_HEAD + "<style>" + (TOOLS / "独立页主题.css").read_text(encoding="utf-8") + "</style>"
READING_CSS = (TOOLS / "作品阅读.css").read_text(encoding="utf-8")
READING_JS = (TOOLS / "作品阅读.js").read_text(encoding="utf-8")


def save_if_changed(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_text(encoding="utf-8") == content:
        return
    temp = path.with_name("." + uuid4().hex + ".tmp")
    try:
        with temp.open("x", encoding="utf-8") as stream:
            stream.write(content)
        if path.exists():
            temp.chmod(path.stat().st_mode & 0o777)
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def relative_url(current, target):
    """入参都是相对于文库根目录、已做 URL 编码的链接。"""
    src = urlsplit(current)
    dest = urlsplit(target)
    if src.path == dest.path and dest.fragment:
        return "#" + dest.fragment
    relative = posixpath.relpath(dest.path, posixpath.dirname(src.path))
    return relative + ("#" + dest.fragment if dest.fragment else "")


def link(url, label, external=False):
    attrs = ' target="_blank" rel="noopener noreferrer"' if external else ""
    return f'<a href="{escape(url)}"{attrs}>{escape(label)}</a>'


def site_url(item):
    return SITE + "#" + (item if item.startswith("read?") else "book?book=" + quote(item, safe=""))


def web_text(lines):
    return "".join(f"<p>{escape(text)}</p>" for text in lines)


def reading_text(text):
    if len(text) <= 360:
        return web_text([text])
    blocks = []
    start = 0
    for stop in re.finditer(r"[。！？][」』”’〕]*", text):
        end = stop.end()
        if end - start >= 180 and len(text) - end >= 60:
            blocks.append(text[start:end])
            start = end
    blocks.append(text[start:])
    return web_text(blocks)


def page(title, heading, book, nav, body):
    categories = " / ".join(book["categories"])
    original_credit = book.get("originalCredit", "古籍原文据中文维基文库。")
    return f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)} · 拾卷文库</title>
<style>
{READING_CSS}</style>
{STANDALONE_THEME}
</head><body>
<header><nav class="top" aria-label="全库导航"><b>拾卷文库</b>
{link(CATALOG, "篇章总目录")}{link(SITE, "文库首页")}{THEME_MENU}</nav></header>
<main><div class="kicker">{escape(categories)}</div><h1>{escape(heading)}</h1>
<div class="work-layout">{nav}<div class="reading">{body}</div></div></main>
<footer>{escape(original_credit)}简介和译读由本项目整理。
{link("https://creativecommons.org/licenses/by-sa/4.0/", "维基文库所列站点文字许可", True)}</footer>
<script>
{READING_JS}</script></body></html>
"""


def nav_list(title, entries):
    items = "".join("<li>" + link(href, label) + "</li>" for href, label in entries)
    return (f'<nav id="contents" tabindex="-1" aria-label="{escape(title)}"><h2>{escape(title)}</h2>'
            f'<ol>{items}</ol></nav>')


def book_intro(book):
    index = link(book["indexSourceUrl"], "核对原书目录", True)
    book_source = link(book["sourceUrl"], "维基文库书页", True)
    sources = [book_source] if book["indexSourceUrl"] == book["sourceUrl"] else [book_source, index]
    if book.get("rankingHref"):
        sources.insert(0, link(book["rankingHref"], "AIGC 篇章适配榜"))
    if book.get("shortRankingHref"):
        sources.insert(0, link(book["shortRankingHref"], "两分钟短片榜 · 画面优先"))
    for source in book.get("editionSources", []):
        sources.append(link(source["url"], source["label"], True))
    sources.append(link(site_url(book["bookId"]), "作品详情与收藏"))
    background = book.get("background")
    context = ""
    if background:
        references = " ".join(link(s["url"], s["label"], True) for s in background["sources"])
        status = ' <small class="meta">部分待考</small>' if background["status"] == "部分待考" else ""
        context = (f'<section class="panel" id="background"><h2>作者与时代{status}</h2>'
                   f'<h3>作者介绍</h3><p>{escape(background["author"])}</p>'
                   f'<h3>时代背景</h3><p>{escape(background["era"])}</p>'
                   f'<div class="links">{references}</div></section>')
    sections = []
    for section in book.get("sections", []):
        references = [link(r["url"], r["label"]) for r in section.get("readingLinks", [])]
        references.extend(link(r["url"], r["label"], True) for r in section.get("sources", []))
        sources_html = f'<div class="links">{" ".join(references)}</div>' if references else ''
        sections.append(f'<section class="panel"><h2>{escape(section["heading"])}</h2>'
                        f'{web_text(section["body"])}{sources_html}</section>')
    return (f'<section class="panel" id="book-intro"><h2>全书导读</h2>{web_text([book["intro"]])}'
            f'<p class="edition">{escape(book["author"])} · {escape(book["edition"])}</p>'
            f'<p class="meta">{escape(book["coverage"])}</p><div class="links">{" ".join(sources)}</div></section>{context}{"".join(sections)}')


def chapter_summary(chapter):
    if chapter.get("summary"):
        return web_text(chapter["summary"])
    if chapter.get("sourceStatus") == "missing":
        return '<p>底本仅存篇名，情节无从核实。</p>'
    if chapter.get("sourceStatus") == "relocated":
        return '<p>本处留有移录说明，正文见下列关联卷篇。</p>'
    return '<p>本篇简介待整理。</p>'


def chapter_status(chapter):
    labels = []
    if chapter.get("sourceStatus") == "missing":
        labels.append("底本仅存篇名")
    elif chapter.get("sourceStatus") == "fragment":
        labels.append("底本残文")
    elif chapter.get("sourceStatus") == "lacuna":
        labels.append("底本有阙文")
    elif chapter.get("sourceStatus") == "relocated":
        labels.append("正文移录他处")
    if chapter.get("sourceExcerpt"):
        labels.append("本地原文局部节录")
    if chapter.get("translationKind") == "abridged":
        labels.append("白话含局部节译")
    if chapter.get("translationKind") == "machine-draft" or chapter.get("translationDraft"):
        labels.append("机器初译待校")
    elif chapter.get("showTranslationStatus") and chapter.get("translationKind") == "reviewed":
        labels.append("白话已逐篇对照")
    if chapter.get("summaryKind") == "machine-draft":
        labels.append("简介待校")
    return '<p class="meta">' + escape(" · ".join(labels)) + "</p>" if labels else ""


def volume_number(volume):
    return f'volume-{volume["volume"]:02}'


def book_index(book, by_volume):
    current = book["readerHref"]
    entries = []
    groups = defaultdict(list)
    sections = []
    one_per_volume = all(v["count"] == 1 for v in book["volumes"])
    for volume in book["volumes"]:
        chapters = by_volume[volume["volume"]]
        anchor = volume_number(volume)
        label = volume["label"]
        entries.append(("#" + anchor, f"{label} · {chapters[0]['title']}" if one_per_volume else f"{label} · {len(chapters)} 篇"))
        if volume.get("groupLabel"):
            groups[volume["groupLabel"]].append(entries[-1])
        cards = []
        for ordinal, c in enumerate(chapters, 1):
            title = link(relative_url(current, c["readerHref"]), c["title"])
            number = escape(label) if one_per_volume else f"{ordinal:02}"
            action = "简介" if c.get("summary") else "详情"
            status = chapter_status(c)
            cards.append(f'<article class="summary-entry" id="summary-{escape(c["id"])}">'
                         f'<h3><small>{number}</small>{title}</h3>'
                         f'<details><summary aria-label="{escape(c["title"])}{action}">{action}</summary>'
                         f'{status}{chapter_summary(c)}</details></article>')
        if one_per_volume:
            sections.append(f'<section id="{anchor}">{cards[0]}</section>')
            continue
        read_volume = link(relative_url(current, volume["readerHref"]), "进入" + label + "阅读")
        sections.append(f'<section class="panel" id="{anchor}"><div class="section-head"><h2>{escape(label)}</h2>'
                        f'{read_volume}</div><div class="summary-grid">{"".join(cards)}</div>'
                        f'{link("#contents", "回到本书目录")}</section>')
    if one_per_volume:
        sections = ['<section class="panel"><h2>篇章目录</h2><div class="summary-grid">'
                    + "".join(sections) + '</div></section>']
    nav = nav_list("本书目录", entries)
    if groups and sum(map(len, groups.values())) == len(entries):
        items = []
        for group, volumes in groups.items():
            choices = "".join("<li>" + link(href, label) + "</li>" for href, label in volumes)
            items.append(f'<details><summary>{escape(group)} · {len(volumes)} 项</summary><ol>{choices}</ol></details>')
        nav = ('<nav id="contents" tabindex="-1" aria-label="本书目录"><h2>本书目录</h2>'
               '<div class="volume-groups">' + "".join(items) + '</div></nav>')
    return page(book["bookTitle"], book["bookTitle"], book, nav,
                book_intro(book) + "".join(sections))


def text_block(chapter):
    passages = chapter.get("passages") or []
    if not passages:
        original = chapter.get("originalParagraphs") or []
        if not original:
            if chapter.get("sourceStatus") == "missing":
                return '<p class="note">所据底本未传本篇正文，无法作逐段白话。</p>'
            if chapter.get("sourceStatus") == "relocated":
                return ""
            return '<p class="note">本篇的原文和逐段白话待整理。</p>'
        paragraphs = "".join(f'<div id="{escape(chapter["id"])}-p{i}">{reading_text(text)}</div>'
                             for i, text in enumerate(original, 1))
        return ('<h3>本地原文</h3><p class="note">本篇逐段白话待整理。</p>'
                f'<div class="original" lang="zh-Hant">{paragraphs}</div>')
    annotated = chapter.get("translationKind") == "annotated"
    dual = chapter.get("dualReading")
    modern_label = "简体疏读" if annotated or dual else "白话"
    parts = []
    for i, passage in enumerate(passages, 1):
        notes = "".join(f'<p><b>{escape(note["quote"])}</b>　{escape(note["gloss"])}</p>'
                        for note in passage.get("notes", []))
        if notes:
            notes = '<aside class="note" aria-label="随文疏解">' + notes + '</aside>'
        plain = f'<div class="modern plain"><h4>白话 · {i}</h4>{reading_text(passage["plain"])}</div>' if dual else ""
        parts.append(f'<div class="pair" id="{escape(chapter["id"])}-p{i}">'
                     f'<div class="original" lang="zh-Hant"><h4>原文 · {i}</h4>{reading_text(passage["original"])}</div>'
                     f'{plain}<div class="modern{" study" if dual else ""}"><h4>{modern_label} · {i}</h4>{reading_text(passage["modern"])}{notes}</div></div>')
    note = '<p class="note">本篇白话为机器初译，尚待逐篇校读。</p>' if chapter.get("translationKind") == "machine-draft" or chapter.get("translationDraft") else ""
    if chapter.get("translationNote"):
        note += '<p class="note">' + escape(chapter["translationNote"]) + '</p>'
    if chapter.get("commentaryStart"):
        note += link(f'#{chapter["id"]}-p{chapter["commentaryStart"]}', "跳到总评")
    heading = "原文与旧白话疏读" if annotated else "原文与逐段白话"
    return f'<section class="texts"><h3>{heading}</h3>{note}{"".join(parts)}</section>'


def chapter_article(book, c, current, previous, following, has_volumes):
    links = [link(site_url(c["siteRoute"]), "在文库中阅读"),
             link(c["sourceUrl"], c.get("sourceLabel", "核对维基文库原文"), True)]
    if c.get("storyParagraph"):
        links.insert(1, link(f'#{c["id"]}-p{c["storyParagraph"]}', f'选段引文 · 第{c["storyParagraph"]}段'))
    for ref in c.get("relatedText", []):
        links.append(link(ref["url"], "关联卷篇 · " + ref["label"], ref["url"].startswith("https://")))
    if has_volumes:
        index_entry = book["readerHref"] + "#summary-" + quote(c["id"], safe="")
        links.append(link(relative_url(current, index_entry), "回本书目录"))
    links.append(link("#contents", ("回卷首目录" if c.get("volume")==0 else "回本" + book.get("unit", "卷") + "目录") if has_volumes else "回篇目目录"))
    browse = [link(relative_url(current, ch["readerHref"]), prefix + ch["title"])
              for ch, prefix in ((previous, "上一篇 · "), (following, "下一篇 · ")) if ch]
    tags = [link(CATALOG + "?" + urlencode({"book": book["bookId"], "theme": t}), t)
            for t in c.get("themes", [])]
    themes = '<p class="meta">篇章题材　' + " / ".join(tags) + "</p>" if tags else ""
    reason = '<h3>推荐理由</h3>' + web_text([c["reason"]]) if c.get("reason") else ""
    note = '<p class="note">' + escape(c["sourceNote"]) + "</p>" if c.get("sourceNote") else ""
    other = ""
    if c.get("parallelText"):
        witness = c["parallelText"]
        source = link(witness["witness"]["url"], witness["witness"]["label"], True)
        if witness.get("witnessFacsimile"):
            facsimile = witness["witnessFacsimile"]
            source += " " + link(facsimile["url"], facsimile["label"], True)
        originals = web_text(witness["originals"]) if witness.get("originals") else ""
        if originals:
            originals = '<h4>别书录文</h4><div lang="zh-Hant">' + originals + '</div>'
        other = (f'<section class="texts"><h3>别书所存</h3><p>{escape(witness["note"])}</p>'
                 f'{originals}<h4>据别书译成白话</h4>{web_text([witness["vernacular"]])}'
                 f'<div class="links">{source}</div></section>')
    summary = chapter_summary(c)
    return (f'<article class="panel chapter" id="{escape(c["id"])}" tabindex="-1">'
            f'<p class="kicker">{escape(book["bookTitle"])} · {escape(c["location"])}</p><h2>{escape(c["title"])}</h2>'
            f'{themes}<div class="links">{" ".join(links)}</div>{chapter_status(c)}<section class="summary"><h3>篇章简介</h3>'
            f'{summary}</section>{reason}{note}{text_block(c)}{other}<nav class="chapter-jumps" aria-label="相邻篇章">'
            f'{" ".join(browse)}</nav></article>')


def mode_controls(annotated, dual):
    labels = (("both", "原文与疏读对照" if annotated else "原译对照"), ("original", "只读原文"),
              ("modern", "简体疏读" if annotated else "只读白话"))
    if dual:
        labels += (("study", "只读疏读"), ("parallelStudy", "原文与疏读对照"))
    default = "modern" if annotated or dual else "both"
    radios = "".join(f'<label><input type="radio" name="mode" value="{mode}"'
                     f'{" checked" if mode == default else ""}> {label}</label>' for mode, label in labels)
    return f'<fieldset id="read-mode"><legend>阅读方式</legend>{radios}</fieldset>'


def reading_page(book, volume, chapters, positions):
    current = volume["readerHref"] if volume else book["readerHref"]
    title = book["bookTitle"] + (" · " + volume["label"] if volume else "")
    entries = [(relative_url(current, c["readerHref"]), c["title"]) for c in chapters]
    unit = escape(book.get("unit", "卷"))
    group = "卷首" if volume and volume["volume"] == 0 else "本" + unit
    nav = nav_list(group + "目录" if volume else "本书目录", entries)
    if volume:
        index = relative_url(current, book["readerHref"] + "#" + volume_number(volume))
        heading = (f'<p class="meta" lang="zh-Hant">底本{unit}题　{escape(volume["sourceHeading"])}</p>'
                   if volume.get("sourceHeading") else "")
        notes = web_text(volume.get("sourceNotes", []))
        intro = (f'<div class="volume-intro"><div class="links">{link(index, "回本书目录")}'
                 f'{link(volume["sourceUrl"], "核对" + group + "原文", True)}</div>'
                 f'<p class="edition">{escape(book["author"])} · {escape(book["edition"])}</p>{heading}{notes}</div>')
    else:
        intro = book_intro(book)
    articles = []
    all_chapters = book["chapters"]
    for c in chapters:
        pos = positions[c["id"]]
        previous = all_chapters[pos - 1] if pos > 0 else None
        following = all_chapters[pos + 1] if pos + 1 < len(all_chapters) else None
        articles.append(chapter_article(book, c, current, previous, following, bool(volume)))
    modes = ""
    if any(c.get("passages") for c in chapters):
        modes = mode_controls(all(c.get("translationKind") == "annotated" for c in chapters), any(c.get("dualReading") for c in chapters))
    return page(title, title, book, nav, intro + modes + '<div class="chapters">' + "".join(articles) + '</div>')


def build_work_pages(root, books):
    root = Path(root)
    for book in books:
        dest = root / "作品" / book["readerDir"]
        chapters = book["chapters"]
        positions = {c["id"]: i for i, c in enumerate(chapters)}
        if not book.get("volumes"):
            save_if_changed(dest / "index.html", reading_page(book, None, chapters, positions))
            continue
        by_volume = defaultdict(list)
        for c in chapters:
            by_volume[c["volume"]].append(c)
        for volume in book["volumes"]:
            filename = unquote(posixpath.basename(urlsplit(volume["readerHref"]).path))
            save_if_changed(dest / filename, reading_page(book, volume, by_volume[volume["volume"]], positions))
        save_if_changed(dest / "index.html", book_index(book, by_volume))
