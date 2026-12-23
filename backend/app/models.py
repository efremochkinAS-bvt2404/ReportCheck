from datetime import datetime, UTC
from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, relationship
from sqlalchemy.dialects.postgresql import JSONB


def now():
    return datetime.now(UTC)


class Base(DeclarativeBase):
    id = Column(BigInteger, Identity(), primary_key=True)


class User(Base):
    __tablename__ = "users"
    email = Column(String(254), unique=True, nullable=False)
    password_hash = Column(Text, nullable=False)
    created_at = Column(DateTime(True), default=now, nullable=False)


class Template(Base):
    __tablename__ = "templates"
    owner_id = Column(ForeignKey("users.id"), index=True, nullable=False)
    name = Column(String(120), nullable=False)
    created_at = Column(DateTime(True), default=now, nullable=False)
    updated_at = Column(DateTime(True), default=now, nullable=False)
    sections = relationship(
        "Section",
        order_by="Section.position",
        cascade="all, delete-orphan",
        lazy="joined",
    )


class Section(Base):
    __tablename__ = "template_sections"
    __table_args__ = (UniqueConstraint("template_id", "position"),)
    template_id = Column(ForeignKey("templates.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(120), nullable=False)
    aliases = Column(JSONB, default=list, nullable=False)
    position = Column(Integer, nullable=False)


class Check(Base):
    __tablename__ = "report_checks"
    __table_args__ = (Index("ix_history", "owner_id", "created_at"),)
    owner_id = Column(ForeignKey("users.id"), nullable=False)
    template_id = Column(ForeignKey("templates.id", ondelete="SET NULL"))
    original_filename = Column(String(255), nullable=False)
    result = Column(JSONB, nullable=False)
    created_at = Column(DateTime(True), default=now, nullable=False)


class Refresh(Base):
    __tablename__ = "refresh_sessions"
    user_id = Column(ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String(64), unique=True, nullable=False)
    created_at = Column(DateTime(True), default=now, nullable=False)
    expires_at = Column(DateTime(True), nullable=False)
    revoked_at = Column(DateTime(True))
