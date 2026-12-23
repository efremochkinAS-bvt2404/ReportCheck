import pytest
from pydantic import ValidationError
from app.schemas import Draft
from app.services.structure_matcher import match, normalize


def draft():
    return Draft(
        name="Работа",
        sections=[
            {
                "title": t,
                "aliases": (
                    ["Заключение", "заключение", "Вывод"] if t == "Вывод" else []
                ),
            }
            for t in ["Цель", "Задание", "Ход работы", "Результаты", "Вывод"]
        ],
    )


@pytest.mark.parametrize(
    "indices,percent,violations,passed",
    [
        ([1, 2, 3, 4, 5], 100, 0, True),
        ([1, 2, 3, 4], 80, 0, False),
        ([1, 2, 4, 3, 5], 100, 1, False),
        ([5, 2], 40, 1, False),
        ([3, 2, 1], 60, 3, False),
        ([], 0, 0, False),
    ],
)
def test_order(indices, percent, violations, passed):
    template = draft()
    data = [(1, "Вывод в предложении", False)]
    data.extend(
        (i, template.sections[k - 1].title, False) for i, k in enumerate(indices, 2)
    )
    r = match(template, data)
    assert r["coverage_percent"] == percent
    assert len(r["order_violations"]) == violations
    assert r["passed"] == passed
    assert r["order_ok"] == (violations == 0)


def test_variants():
    assert normalize(" １.2. Ёж   Икс: ") == "еж икс"
    t = draft()
    assert t.sections[-1].aliases == ["Заключение"]
    r = match(t, [(2, "1)  ЗАКЛЮЧЕНИЕ:", False), (3, "Вывод", True)])
    assert r["found_count"] == 1
    assert r["sections"][-1]["paragraph_index"] == 2
    assert r["sections"][0]["matched_title"] is None
    t = Draft(name="x", sections=[dict(title=str(i)) for i in range(8)])
    assert match(t, [(1, "0", False)])["coverage_percent"] == 13


@pytest.mark.parametrize(
    "sections",
    [[], [dict(title=":")], [dict(title="а"), dict(title="б", aliases=["1. А"])]],
)
def test_invalid(sections):
    with pytest.raises(ValidationError):
        Draft(name="x", sections=sections)
