from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy.orm import Session
import pytest
from app.db import engine
from app.models import User, Template, Check
from app.schemas import Draft, Result, TemplateView
from app.services import records


def test_records():
    assert engine.url.database.endswith("_test")
    with engine.connect() as conn, conn.begin() as tx, Session(
        conn, expire_on_commit=False, join_transaction_mode="create_savepoint"
    ) as db:
        a, b = [
            User(email=f"{uuid4()}@example.org", password_hash="unused")
            for _ in range(2)
        ]
        db.add_all([a, b])
        db.flush()
        data = Draft(name="Первый", sections=[dict(title="Цель"), dict(title="Итог")])
        t = records.save(db, a, data)
        assert (
            TemplateView.model_validate(t, from_attributes=True).sections[1].position
            == 2
        )
        result = Result(**records.record(db, t, "report.docx", [(1, "Цель", True)]))
        for model, id in [(Template, t.id), (Check, result.id)]:
            with pytest.raises(HTTPException) as e:
                records.owned(db, model, b, id)
            assert e.value.status_code == 404
        data.sections.reverse()
        records.save(db, a, data, t.id)
        db.expire_all()
        assert records.owned(db, Template, a, t.id).sections[0].title == "Итог"
        records.remove(db, Template, a, t.id)
        db.expire_all()
        old = records.details(records.owned(db, Check, a, result.id))
        assert old["template_id"] is None
        assert old["sections"][0]["expected_title"] == "Цель"
        records.remove(db, Check, a, result.id)
        tx.rollback()
