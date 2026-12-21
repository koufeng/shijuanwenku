"""离线检查交付站点、分卷、检索分片和站内定位。只读取项目文件。"""

import json
import re
from html import unescape
from pathlib import Path
from urllib.parse import unquote, urlsplit

PROJECT = Path(__file__).resolve().parents[2]
SITE = PROJECT / "维基文库"


def check(condition, message):
    if not condition:
        raise ValueError(message)


def verify():
    index = (SITE / "index.html").read_text(encoding="utf-8")
    check("维基文库/index.html" in (PROJECT / "打开文库.html").read_text(encoding="utf-8"), "主入口路径错误")
    check("故事卡" not in index and "小说选题审核.html" not in index, "主站含旧版入口")
    check("shijuan.video.1" in index and "videoPage" in index, "视频收藏缺失")
    check('id="themePicker"' in index and "shijuan.theme.1" in index, "全站主题缺失")
    data = json.loads(re.search(r'<script type="application/json" id="data">(.*?)</script>', index, re.S)[1])
    for name in re.findall(r'url\("([^"]+)"\)', index):
        check((SITE / name).is_file(), f"缺少图片 {name}")
    files = sorted((SITE / "作品").rglob("*.html"))
    anchors, refs = {}, set()
    for path in files:
        page = path.read_text(encoding="utf-8")
        check('id="themePicker"' in page and "shijuan.theme.1" in page, f"独立页主题缺失 {path}")
        check("<style>" in page and "<script>" in page, f"缺少内嵌资源 {path}")
        check(not re.search(r'<link\b|<script\b[^>]*\bsrc=|@import\s|url\s*\(', page, re.I), f"分卷有外部依赖 {path}")
        anchors[path] = set(re.findall(r'\bid="([^"]+)"', page))
        for href in re.findall(r'href="([^"]+)"', page):
            url = urlsplit(unescape(href))
            if not url.scheme:
                target = (path.parent / unquote(url.path)).resolve() if url.path else path
                refs.add((target, unquote(url.fragment)))
    original, total, slices = 0, 0, 0
    for book in data["local"]:
        source = json.loads((PROJECT / "文库工程" / "篇章数据" / (book["readerDir"] + ".json")).read_text(encoding="utf-8"))
        texts = {}
        for part in book["searchParts"]:
            path = SITE / unquote(part["href"])
            raw = path.read_text(encoding="utf-8").strip()
            payload = json.loads(raw.removeprefix("window.registerReaderSearch(").removesuffix(");"))
            check(payload["bookId"] == book["bookId"] and payload["volume"] == part["volume"], f"分卷不符 {path}")
            texts.update(payload["chapters"])
            slices += 1
        check(len(source["chapters"]) == len(book["chapters"]), book["bookTitle"])
        for c, src in zip(book["chapters"], source["chapters"]):
            total += 1
            check(c["id"] == src["id"] and c["title"] == src["title"], f"篇序不符 {c['id']}")
            url = urlsplit(c["readerHref"])
            path = SITE / unquote(url.path)
            refs.add((path, c["id"]))
            ps = src.get("passages") or []
            expected = [[p["original"],p["modern"],*([p["plain"]] if "plain" in p else []),*(n["quote"]+"　"+n["gloss"] for n in p.get("notes", []))] for p in ps]
            if not expected:
                expected = [[p,""] for p in src.get("originalParagraphs") or []]
            check(texts.get(c["id"], []) == expected, f"索引内容不符 {c['id']}")
            check(c["hasOriginal"] == bool(expected), f"原文标记不符 {c['id']}")
            check(bool(c.get("sourceExcerpt")) == bool(src.get("sourceExcerpt")), f"原文节录标记不同步 {c['id']}")
            check(c.get("sourceStatus") == src.get("sourceStatus"), f"底本状态不同步 {c['id']}")
            for i, row in enumerate(expected, 1):
                if "□" in row[0]:
                    check(src.get("sourceStatus") in {"lacuna", "fragment"}, f"缺字方框未标记 {c['id']} 第{i}段")
                if re.search(r"〔整理者(?:节|略)", row[0]):
                    check(src.get("sourceExcerpt"), f"原文节录漏标 {c['id']} 第{i}段")
                    if ps and ps[i-1].get("plain"):
                        check(src.get("translationKind") == "abridged" and re.search(r"〔整理者(?:节|略)", ps[i-1]["plain"]),
                              f"白话节译漏标 {c['id']} 第{i}段")
            check(c.get("translationKind") == src.get("translationKind"), f"译文类型不同步 {c['id']}")
            check(c["hasTranslation"] == (bool(ps) and src.get("translationKind") != "annotated"), f"白话标记不符 {c['id']}")
            check(bool(c.get("dualReading")) == (bool(ps) and all(p.get("plain") for p in ps)), f"双栏译读标记不符 {c['id']}")
            original += bool(expected)
            for i in range(1, len(expected)+1):
                refs.add((path, f"{c['id']}-p{i}"))
    for path, anchor in refs:
        if path == SITE / "index.html":
            continue
        check(path in anchors and (not anchor or anchor in anchors[path]), f"目标不存在 {path}#{anchor}")
    print(f"校验通过。{len(data['books'])} 条书目，{len(files)} 个独立网页，{slices} 份检索分片，{total} 条篇目，{original} 条原文，{len(refs)} 个去重后的站内目标。")


if __name__ == "__main__":
    verify()
