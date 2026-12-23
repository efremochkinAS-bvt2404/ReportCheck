from datetime import datetime
from typing import Annotated
from pydantic import BaseModel, EmailStr, Field, StringConstraints, model_validator
from .services.structure_matcher import normalize


class Credentials(BaseModel):
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=12, max_length=128)


class Profile(BaseModel):
    id: int
    email: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


Title = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=120, pattern=r"^[^\x00]+$"
    ),
]


class SectionInput(BaseModel):
    title: Title
    aliases: list[Title] = Field(default_factory=list, max_length=5)


class Preview(BaseModel):
    name_suggestion: str
    sections: list[SectionInput]
    warnings: list[str]


class Draft(BaseModel):
    name: Title
    sections: list[SectionInput] = Field(min_length=1, max_length=30)

    @model_validator(mode="after")
    def validate_titles(self):
        seen = set()
        for section in self.sections:
            variants = {}
            for value in [section.title, *section.aliases]:
                key = normalize(value)
                if not key or key in seen:
                    raise ValueError("Пустой или повторяющийся заголовок")
                variants.setdefault(key, value)
            seen.update(variants)
            section.aliases = list(variants.values())[1:]
        return self


class SectionView(SectionInput):
    position: int
    id: int


class TemplateView(BaseModel):
    id: int
    name: str
    sections: list[SectionView]
    created_at: datetime
    updated_at: datetime


class Summary(BaseModel):
    id: int
    original_filename: str
    created_at: datetime
    template_name: str
    total_count: int
    found_count: int
    coverage_percent: int
    order_ok: bool
    passed: bool


class Item(BaseModel):
    position: int
    expected_title: str
    aliases: list[str]
    found: bool
    matched_title: str | None
    paragraph_index: int | None


class Violation(BaseModel):
    appeared_earlier_position: int
    appeared_later_position: int


class Result(Summary):
    algorithm_version: int
    template_id: int | None
    sections: list[Item]
    order_violations: list[Violation]
