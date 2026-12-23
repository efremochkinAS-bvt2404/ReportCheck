from io import BytesIO
from uuid import uuid4
from datetime import timedelta
import pytest
from fastapi.testclient import TestClient
from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from app.main import app
from app.core import settings
from app.db import engine, database
from app.models import Refresh, now
from sqlalchemy.orm import Session
import jwt


@pytest.fixture
def client():
    assert engine.url.database.endswith("_test")
    with engine.connect() as conn, conn.begin() as tx:

        def session():
            with Session(
                conn, expire_on_commit=False, join_transaction_mode="create_savepoint"
            ) as db:
                yield db

        app.dependency_overrides[database] = session
        try:
            with TestClient(
                app,
                base_url="http://localhost:5173/api/v1/",
                headers={"Origin": "http://localhost:5173", "X-ReportCheck": "1"},
            ) as c:
                yield c
        finally:
            app.dependency_overrides.clear()
            tx.rollback()


def login(c):
    data = dict(email=f"{uuid4()}@example.org", password=uuid4().hex)
    assert c.post("auth/register", json=data).status_code == 201
    assert c.post("auth/register", json=data).status_code == 409
    assert (
        c.post("auth/login", json={**data, "password": uuid4().hex}).status_code == 401
    )
    token = c.post("auth/login", json=data).json()["access_token"]
    c.headers["Authorization"] = "Bearer " + token
    assert c.get("auth/me").json()["email"] == data["email"]
    return jwt.decode(token, options={"verify_signature": False})


def document(headings=(), body=None):
    doc = Document()
    doc.styles.add_style("TOC 1", WD_STYLE_TYPE.PARAGRAPH)
    doc.add_paragraph("Цель", style="TOC 1")
    doc.add_table(1, 1).cell(0, 0).text = "Цель"
    for title in headings:
        doc.add_heading(title, 1)
    if body:
        doc.add_paragraph(body)
    out = BytesIO()
    doc.save(out)
    return out.getvalue()


def test_flow(client):
    c = client
    assert c.get("templates").status_code == 401
    login(c)

    def preview(data, name="sample.docx"):
        return c.post("templates/import-preview", files={"file": (name, data)})

    assert preview(b"bad").status_code == 400
    assert preview(b"bad", "x.docm").status_code == 415
    assert preview(b"x" * 5242881).status_code == 413
    assert preview(document()).status_code == 422
    assert preview(document(body="Текст")).json()["sections"] == []
    assert preview(document(map(str, range(31)))).status_code == 422
    draft = preview(document(["Вывод", "вывод"])).json()
    assert len(draft["sections"]) == 1 and draft["warnings"]
    assert c.get("templates").json() == []
    draft["sections"][0]["aliases"] = ["Итог"]
    template = c.post(
        "templates", json=dict(name="Образец", sections=draft["sections"])
    ).json()
    response = c.post(
        "checks",
        data={"template_id": template["id"]},
        files={"file": ("report.docx", document(body="Итог"))},
    )
    assert response.status_code == 201 and response.json()["passed"]
    assert len(c.get("checks").json()) == 1
    login(c)
    assert c.get("checks").json() == []
    assert c.delete("templates/" + str(template["id"])).status_code == 404
    assert c.get("checks/" + str(response.json()["id"])).status_code == 404


def test_session(client):
    c = client
    claims = login(c)
    original = c.headers["Authorization"]
    expired = jwt.encode({**claims, "exp": 1}, settings.jwt_secret, algorithm="HS256")
    c.headers["Authorization"] = "Bearer " + expired
    assert c.get("auth/me").status_code == 401
    c.headers["Authorization"] = original
    assert (
        c.post("auth/refresh", headers={"Origin": "https://example.org"}).status_code
        == 403
    )
    assert c.post("auth/refresh").status_code == 200
    cookie = c.cookies.get("refresh")
    assert c.post("auth/logout").status_code == 204
    assert c.get("auth/me").status_code == 401
    assert (
        c.post("auth/refresh", headers={"Cookie": "refresh=" + cookie}).status_code
        == 401
    )
    claims = login(c)
    for db in app.dependency_overrides[database]():
        db.get(Refresh, claims["sid"]).expires_at = now() - timedelta(days=1)
        db.commit()
    assert c.post("auth/refresh").status_code == 401
