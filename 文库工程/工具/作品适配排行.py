"""计算作品级 AIGC 排名，生成可离线浏览的全库榜单。"""

DIMENSIONS = ("故事吸引力", "画面或声音表现力", "独立改编空间", "制作可行性")
MEDIA = ("短片", "条漫", "有声叙事")



def rank_books(books, assessments):
    by_id = {book["id"]: book for book in books}
    rated = {}
    for item in assessments:
        bid = item["id"]
        if bid not in by_id or bid in rated:
            raise ValueError(f"作品评分的书目标识无效或重复：{bid}")
        scores = item["scores"]
        if len(scores) != len(DIMENSIONS) or any(
            type(n) not in (float, int) or n not in (1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5)
            for n in scores
        ):
            raise ValueError(f"{bid} 的作品分项须在 1 至 5 分之间，以半分为一档")
        if item["medium"] not in MEDIA or not item["reason"].strip():
            raise ValueError(f"{bid} 缺少首选形式或逐书评语")
        rated[bid] = {**item, "total": sum(scores) * 5}

    # 完全同分时，稳定排序保留该来源在门户的首次列名顺序。
    ordered = [rated[b["id"]] for b in books if b["id"] in rated]
    ordered.sort(key=lambda r: (r["total"], r["scores"][2], r["scores"][3], r["scores"][1]), reverse=True)
    for rank, rating in enumerate(ordered, 1):
        rating["rank"] = rank
    return ordered
