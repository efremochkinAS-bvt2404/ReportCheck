import secrets
from hashlib import sha256
from datetime import timedelta
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from ..core import settings
from ..db import database
from ..models import User, Refresh, now

passwords = PasswordHasher()
path = "/api/v1/auth"


def origin(request: Request):
    if (
        request.headers.get("origin") not in settings.trusted_origins.split(",")
        or request.headers.get("x-reportcheck") != "1"
    ):
        raise HTTPException(403, "Недопустимый источник запроса")


def register(db, data):
    user = User(email=data.email.lower(), password_hash=passwords.hash(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email уже зарегистрирован")
    return user


def issue(session):
    claims = dict(
        sid=session.id,
        sub=str(session.user_id),
        exp=now() + timedelta(minutes=settings.access_token_ttl_minutes),
    )
    return dict(access_token=jwt.encode(claims, settings.jwt_secret, algorithm="HS256"))


def digest(value):
    return sha256(value.encode()).hexdigest()


def login(db, data, response):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    try:
        if not user or not passwords.verify(user.password_hash, data.password):
            raise VerifyMismatchError()
    except VerifyMismatchError:
        raise HTTPException(401, "Неверный email или пароль")
    value = secrets.token_urlsafe(32)
    ttl = timedelta(days=settings.refresh_token_ttl_days)
    session = Refresh(user_id=user.id, token_hash=digest(value), expires_at=now() + ttl)
    db.add(session)
    db.commit()
    response.set_cookie(
        "refresh",
        value,
        path=path,
        max_age=int(ttl.total_seconds()),
        httponly=True,
        secure=settings.app_env != "local",
        samesite="strict",
    )
    return issue(session)


def active(db, *conditions):
    session = db.scalar(
        select(Refresh).where(
            *conditions, Refresh.revoked_at.is_(None), Refresh.expires_at > now()
        )
    )
    if not session:
        raise HTTPException(401, "Сессия истекла")
    return session


def current(db=Depends(database), token=Depends(HTTPBearer(auto_error=False))):
    try:
        claims = jwt.decode(
            token.credentials if token else "",
            settings.jwt_secret,
            algorithms=["HS256"],
            options={"require": ["exp", "sub", "sid"]},
        )
        session = active(
            db, Refresh.id == int(claims["sid"]), Refresh.user_id == int(claims["sub"])
        )
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(401, "Требуется вход")
    return db.get(User, session.user_id)
