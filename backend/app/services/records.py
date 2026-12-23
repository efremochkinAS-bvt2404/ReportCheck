from fastapi import HTTPException
from sqlalchemy import select
from ..models import Template, Section, Check, now
from .structure_matcher import match


def owned(db, model, user, id):
    row = db.scalar(select(model).where(model.owner_id == user.id, model.id == id))
    if not row:
        raise HTTPException(404, "Запись не найдена")
    return row


def save(db, user, draft, id=None):
    row = Template(owner_id=user.id) if id is None else owned(db, Template, user, id)
    row.name = draft.name
    row.updated_at = now()
    row.sections.clear()
    db.flush()
    row.sections = [
        Section(position=i, **s.model_dump()) for i, s in enumerate(draft.sections, 1)
    ]
    db.add(row)
    db.commit()
    return row


def details(row):
    return dict(
        id=row.id,
        template_id=row.template_id,
        original_filename=row.original_filename,
        created_at=row.created_at,
        **row.result
    )


def record(db, template, name, paragraphs):
    row = Check(
        owner_id=template.owner_id,
        template_id=template.id,
        original_filename=name,
        result=match(template, paragraphs),
    )
    db.add(row)
    db.commit()
    return details(row)


def remove(db, model, user, id):
    db.delete(owned(db, model, user, id))
    db.commit()
