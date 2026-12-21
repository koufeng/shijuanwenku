"""生成拾卷文库、分卷索引和独立阅读页。"""

import json
from collections import Counter
from pathlib import Path
from urllib.parse import quote, urlparse

from 作品页面 import THEME_HEAD, THEME_MENU, build_work_pages, save_if_changed
from 作品适配排行 import rank_books
from 篇章适配排行 import build_chapter_ranking
from 两分钟短片榜 import build_short_ranking

ENGINE = Path(__file__).resolve().parents[1]
ROOT = ENGINE.parent / "维基文库"
TOOLS = Path(__file__).resolve().parent


def embedded(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")


def require_text(record, keys, location):
    for key in keys:
        if not isinstance(record.get(key), str) or not record[key].strip():
            raise ValueError(f"{location} 缺少有效文字字段 {key}")


def check_source(url, location, edition_hosts=()):
    parts = urlparse(url)
    if parts.scheme != "https" or not parts.hostname or parts.hostname not in {"zh.wikisource.org", *edition_hosts}:
        raise ValueError(f"{location} 的底本来源链接无效")


def check_volumes(book, path, edition_hosts=()):
    if "volumes" not in book:
        return
    if "unit" in book and book["unit"] not in {"卷", "类", "回", "则", "集", "部", "篇", "册", "折", "编"}:
        raise ValueError(f"{path} 的目录单位无效")
    front = bool(book.get("frontMatter"))
    if front and book["volumes"][0]["volume"] != 0:
        raise ValueError(f"{path} 的卷首应使用 0 号分组")
    if "totalUnits" in book and (type(book["totalUnits"]) is not int or book["totalUnits"] < len(book["volumes"]) - int(front)):
        raise ValueError(f"{path} 的底本分组总数无效")
    expected = {}
    for volume in book["volumes"]:
        number = volume.get("volume")
        # 0 对应底本中排在卷一之前的「卷首」，正文继续沿用原卷号。
        if type(number) is not int or number < 0 or number in expected:
            raise ValueError(f"{path} 的卷号无效或重复")
        require_text(volume, ["label", "sourceUrl"], path)
        check_source(volume["sourceUrl"], path, edition_hosts if volume.get("sourceLabel") else ())
        count = volume.get("count")
        if type(count) is not int or count < 1:
            raise ValueError(f"{path} 第 {number} 卷的篇数无效")
        expected[number] = count
    if Counter(ch.get("volume") for ch in book["chapters"]) != expected:
        raise ValueError(f"{path} 的分卷篇数与篇章目录不一致")


def write_search_parts(root, book):
    """每个索引分片对应一个可以双击打开的正文文件。段落顺序与锚点一致。"""
    groups = {}
    for chapter in book["chapters"]:
        volume = chapter.get("volume") if book.get("volumes") else None
        passages = [[p["original"], p["modern"], *([p["plain"]] if "plain" in p else []), *(n["quote"] + "　" + n["gloss"] for n in p.get("notes", []))]
                    for p in chapter.get("passages", [])]
        if not passages:
            passages = [[original, ""] for original in chapter.get("originalParagraphs", [])]
        if passages:
            groups.setdefault(volume, {})[chapter["id"]] = passages
    parts = []
    for volume, chapters in groups.items():
        name = f"卷{volume:02d}.js" if volume is not None else "全篇.js"
        path = Path("索引") / book["readerDir"] / name
        payload = {"bookId": book["bookId"], "volume": volume, "chapters": chapters}
        save_if_changed(root / path, "window.registerReaderSearch(" + embedded(payload) + ");\n")
        parts.append({"volume": volume, "href": quote(path.as_posix())})
    return parts


def directory_book(book, parts):
    # 分卷正文单独载入。首页只需书目、检索字段、版本与定位资料。
    chapters = [{k: v for k, v in c.items() if k not in ("originalParagraphs", "passages", "storyId", "storyParagraph")}
                for c in book["chapters"]]
    return {**book, "chapters": chapters, "searchParts": parts}


def build(root=ROOT):
    sources = ENGINE / "目录数据"
    catalog_data = json.loads((sources / "门户书目.json").read_text(encoding="utf-8"))
    assessments = json.loads((sources / "作品适配评分.json").read_text(encoding="utf-8"))
    ranked = rank_books(catalog_data["books"], assessments)
    catalog = {book["id"]: book for book in catalog_data["books"]}
    books, local = [], set()
    for path in sorted((ENGINE / "篇章数据").glob("*.json")):
        book = json.loads(path.read_text(encoding="utf-8"))
        require_text(book, ["bookId", "bookTitle", "author", "edition", "intro", "coverage", "sourceUrl", "indexSourceUrl"], path)
        bid = book["bookId"]
        if bid not in catalog or bid in local or not isinstance(book.get("chapters"), list) or not book["chapters"]:
            raise ValueError(f"{path} 的书目 ID 重复、未收录或篇目为空")
        edition_hosts = {urlparse(source["url"]).hostname for source in book.get("editionSources", [])}
        check_volumes(book, path, edition_hosts)
        check_source(book["sourceUrl"], path)
        check_source(book["indexSourceUrl"], path)
        book["categories"] = catalog[bid]["cats"]
        book.setdefault("background", catalog[bid].get("background"))
        directory = path.stem
        if directory in (".", ".."):
            raise ValueError(f"{path} 不能用作作品目录名")
        book["readerDir"] = directory
        base = "作品/" + quote(directory, safe="") + "/"
        book["readerHref"] = base + "index.html"
        volume_hrefs = {}
        for v in book.get("volumes", []):
            v["readerHref"] = base + quote(f"卷{v['volume']:02d}.html")
            volume_hrefs[v["volume"]] = v["readerHref"]
        local.add(bid)
        seen = set()
        for ch in book["chapters"]:
            require_text(ch, ["id", "title", "location", "sourceUrl"], path)
            cid = ch["id"]
            if cid in seen:
                raise ValueError(f"{path} 存在重复篇章 ID {cid}")
            seen.add(cid)
            location = f"{path}《{ch['title']}》"
            check_source(ch["sourceUrl"], location, edition_hosts if ch.get("sourceLabel") else ())
            for key in ("summary", "passages", "originalParagraphs", "themes", "searchTitles"):
                if key in ch and not isinstance(ch[key], list):
                    raise ValueError(f"{location} 的 {key} 应为数组")
            for key in ("summary", "originalParagraphs", "searchTitles"):
                if any(not isinstance(p, str) or not p.strip() for p in ch.get(key, [])):
                    raise ValueError(f"{location} 的 {key} 段落无效")
            themes = ch.get("themes", [])
            if any(not isinstance(t, str) or not t.strip() for t in themes) or len(set(themes)) != len(themes):
                raise ValueError(f"{location} 的篇章题材为空或重复")
            if "reason" in ch:
                require_text(ch, ["reason"], location)
            for passage in ch.get("passages", []):
                require_text(passage, ["original", "modern"], location)
                for note in passage.get("notes", []):
                    require_text(note, ["quote", "gloss"], location)
                    if note["quote"] not in passage["original"] and note["quote"] not in passage["modern"]:
                        raise ValueError(f"{location} 的疏注引文不在本段")
            if "translationKind" in ch and (
                ch["translationKind"] not in ("reviewed", "abridged", "machine-draft", "annotated") or not ch.get("passages")
            ):
                raise ValueError(f"{location} 的白话整理状态无效或缺少译文")
            # 旧白话的 modern 一直用于简体疏读。新增白话另存，保持已有视频选段的字位。
            if any("plain" in p for p in ch.get("passages", [])):
                if ch.get("translationKind") not in ("reviewed", "abridged", "machine-draft"):
                    raise ValueError(f"{location} 请标明逐段白话状态")
                for p in ch["passages"]:
                    require_text(p, ["plain"], location)
                ch["dualReading"] = True
            if "commentaryStart" in ch and not 1 <= ch["commentaryStart"] <= len(ch.get("passages", [])):
                raise ValueError(f"{location} 总评起点无效")
            ch["hasOriginal"] = bool(ch.get("passages") or ch.get("originalParagraphs"))
            ch["hasTranslation"] = bool(ch.get("passages")) and ch.get("translationKind") != "annotated"
            ch["siteRoute"] = "read?" + "book=" + quote(bid, safe="") + "&chapter=" + quote(cid, safe="")
            file_href = volume_hrefs[ch["volume"]] if volume_hrefs else book["readerHref"]
            ch["readerHref"] = file_href + "#" + quote(cid, safe="")
            if "sourceNote" in ch:
                ch["sourceNote"] = ch["sourceNote"].replace("旧故事卡", "选段").replace("已有故事卡", "已有选段")
        books.append(book)
    if not books:
        raise ValueError("篇章数据目录中尚无作品 JSON")
    order = {bid: n for n, bid in enumerate(catalog)}
    books.sort(key=lambda b: order[b["bookId"]])
    rankings = {}
    work_books = []
    for book in books:
        scores = sources / (book["readerDir"] + "篇章适配评分.json")
        shorts = sources / (book["readerDir"] + "两分钟短片评分.json")
        general = json.loads(scores.read_text(encoding="utf-8")) if scores.is_file() else None
        short = json.loads(shorts.read_text(encoding="utf-8")) if shorts.is_file() else None
        if general or short:
            rankings[book["bookId"]] = {"general": general, "short": short}
        if short:
            short_page = build_short_ranking(root, book, short, general)
            book = {**book, "shortRankingHref": short_page}
        if scores.is_file():
            ranking = build_chapter_ranking(root, book, general)
            book = {**book, "rankingHref": ranking}
        work_books.append(book)
    build_work_pages(root, work_books)
    directory = [directory_book(book, write_search_parts(root, book)) for book in books]
    data = {**catalog_data, "local": directory, "ratings": ranked, "rankings": rankings}
    template = (TOOLS / "文库.html").read_text(encoding="utf-8")
    template = template.replace("{{主题设置}}", THEME_HEAD).replace("{{主题菜单}}", THEME_MENU)
    for name in ["文库.css", "文库.js", "视频收藏.js"]:
        template = template.replace("{{" + name + "}}", (TOOLS / name).read_text(encoding="utf-8"))
    save_if_changed(root / "index.html", template.replace("{{文库数据}}", embedded(data)))
    images = root / "资源" / "插画"
    images.mkdir(parents=True, exist_ok=True)
    for source in (ENGINE / "插画").glob("*.png"):
        dest = images / source.name
        if not dest.exists() or dest.read_bytes() != source.read_bytes():
            dest.write_bytes(source.read_bytes())
    chapters = [c for b in books for c in b["chapters"]]
    annotated = sum(c.get("translationKind") == "annotated" or bool(c.get("dualReading")) for c in chapters)
    translated = sum(c["hasTranslation"] for c in chapters)
    print(f"{len(books)} 部作品，{len(chapters)} 条篇目，{translated} 篇原译对照，{annotated} 篇旧白话疏读")
    print(f"AIGC 适配总榜：{len(ranked)} / {len(catalog)} 条书目已评")


if __name__ == "__main__":
    build()
