import re, unicodedata
from itertools import combinations


def normalize(value: str) -> str:
    s = (
        " ".join(unicodedata.normalize("NFKC", value).split())
        .casefold()
        .replace("ё", "е")
    )
    return re.sub(r"^\d+(?:\.\d+)*[.)]? ", "", s).rstrip(".:").strip()


def match(template, paragraphs):
    sections = []
    lookup = {}
    for position, s in enumerate(template.sections, 1):
        item = dict(
            position=position,
            expected_title=s.title,
            aliases=s.aliases,
            found=False,
            matched_title=None,
            paragraph_index=None,
        )
        sections.append(item)
        for title in [s.title, *s.aliases]:
            lookup[normalize(title)] = item
    found = []
    for index, text, heading in paragraphs:
        if not heading and len(text.strip()) > 240:
            continue
        item = lookup.get(normalize(text))
        if item and not item["found"]:
            item.update(found=True, matched_title=text, paragraph_index=index)
            found.append(item["position"])
    violations = [
        dict(appeared_earlier_position=a, appeared_later_position=b)
        for a, b in combinations(found, 2)
        if a > b
    ]
    n, k = len(sections), len(found)
    return dict(
        algorithm_version=1,
        template_name=template.name,
        sections=sections,
        total_count=n,
        found_count=k,
        coverage_percent=(200 * k + n) // (2 * n),
        order_ok=not violations,
        order_violations=violations,
        passed=k == n and not violations,
    )
