from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from .core import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)


def database():
    with Session(engine, expire_on_commit=False) as session:
        yield session
