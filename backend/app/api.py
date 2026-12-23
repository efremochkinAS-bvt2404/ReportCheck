from fastapi import (
    APIRouter,
    Depends,
    Form,
    Request,
    Response,
    UploadFile,
    HTTPException,
)
from sqlalchemy import select, update
from . import schemas as s
from .db import database
from .models import Refresh, Template, Check, now
from .services import auth, records, document_reader

router = APIRouter(prefix="/api/v1")
db_dep = Depends(database)
user_dep = Depends(auth.current)
cookie_guard = [Depends(auth.origin)]


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/auth/register", response_model=s.Profile, status_code=201)
def register(data: s.Credentials, db=db_dep):
    return auth.register(db, data)


@router.post("/auth/login", response_model=s.Token, dependencies=cookie_guard)
def login(data: s.Credentials, response: Response, db=db_dep):
    return auth.login(db, data, response)


def cookie(request):
    return Refresh.token_hash == auth.digest(request.cookies.get("refresh", ""))


@router.post("/auth/refresh", response_model=s.Token, dependencies=cookie_guard)
def refresh(request: Request, db=db_dep):
    return auth.issue(auth.active(db, cookie(request)))


@router.post("/auth/logout", status_code=204, dependencies=cookie_guard)
def logout(request: Request, response: Response, db=db_dep):
    db.execute(
        update(Refresh)
        .where(cookie(request), Refresh.revoked_at.is_(None))
        .values(revoked_at=now())
    )
    db.commit()
    response.delete_cookie("refresh", path=auth.path)


@router.get("/auth/me", response_model=s.Profile)
def me(user=user_dep):
    return user


@router.get("/templates", response_model=list[s.TemplateView])
def templates(user=user_dep, db=db_dep):
    return (
        db.scalars(
            select(Template)
            .where(Template.owner_id == user.id)
            .order_by(Template.updated_at.desc())
        )
        .unique()
        .all()
    )


@router.post("/templates", response_model=s.TemplateView, status_code=201)
def create(data: s.Draft, user=user_dep, db=db_dep):
    return records.save(db, user, data)


async def upload(request: Request, file: UploadFile):
    form = await request.form()
    if sum(hasattr(v, "filename") for _, v in form.multi_items()) != 1:
        raise HTTPException(422, "Выберите один файл")
    return file


@router.post("/templates/import-preview", response_model=s.Preview)
def preview(user=user_dep, file=Depends(upload)):
    return document_reader.preview(file)


@router.get("/templates/{id}", response_model=s.TemplateView)
def template(id: int, user=user_dep, db=db_dep):
    return records.owned(db, Template, user, id)


@router.put("/templates/{id}", response_model=s.TemplateView)
def edit(id: int, data: s.Draft, user=user_dep, db=db_dep):
    return records.save(db, user, data, id)


@router.delete("/templates/{id}", status_code=204)
def delete_template(id: int, user=user_dep, db=db_dep):
    records.remove(db, Template, user, id)


@router.post("/checks", response_model=s.Result, status_code=201)
def check(template_id: int = Form(...), user=user_dep, db=db_dep, file=Depends(upload)):
    row = records.owned(db, Template, user, template_id)
    return records.record(db, row, *document_reader.read(file))


@router.get("/checks", response_model=list[s.Summary])
def history(user=user_dep, db=db_dep):
    rows = db.scalars(
        select(Check).where(Check.owner_id == user.id).order_by(Check.created_at.desc())
    )
    return [records.details(row) for row in rows]


@router.get("/checks/{id}", response_model=s.Result)
def detail(id: int, user=user_dep, db=db_dep):
    return records.details(records.owned(db, Check, user, id))


@router.delete("/checks/{id}", status_code=204)
def delete_check(id: int, user=user_dep, db=db_dep):
    records.remove(db, Check, user, id)
