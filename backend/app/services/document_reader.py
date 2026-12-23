import re
from io import BytesIO
from pathlib import PureWindowsPath
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED
from docx import Document
from docx.oxml.ns import qn
from docx.opc.constants import CONTENT_TYPE
from fastapi import HTTPException
from .structure_matcher import normalize

LIMIT = 5 * 1024**2


def extract(doc):
    paragraphs = doc.paragraphs
    if len(paragraphs) > 10000:
        raise HTTPException(413, "Больше 10 000 абзацев")
    fields = []
    output = []
    for index, p in enumerate(paragraphs, 1):
        toc = any(fields)
        for node in p._p.xpath(".//w:fldChar | .//w:instrText | .//w:fldSimple"):
            kind = node.get(qn("w:fldCharType"))
            if kind == "begin":
                fields.append(False)
            elif kind == "end" and fields:
                fields.pop()
            elif re.search(
                r"\bTOC\b", node.get(qn("w:instr")) or node.text or "", re.I
            ):
                toc = True
                if fields and node.tag == qn("w:instrText"):
                    fields[-1] = True
        style = p.style
        styles = [p._p.style or ""]
        if style is not None:
            styles.extend([style.name or "", style.style_id or ""])
        if toc or any(re.match(r"(toc|оглавление)", x, re.I) for x in styles):
            continue
        heading = any(
            re.fullmatch(r"(heading|заголовок)\s*[1-9]", x, re.I) for x in styles
        )
        text = p.text
        if heading or text.strip():
            output.append((index, text, heading))
    if not any(t.strip() for _, t, _ in output):
        raise HTTPException(422, "Нет доступного текста")
    return output


def read(file):
    name = re.sub(
        r"[\x00-\x1f\x7f]", "", PureWindowsPath(file.filename or "").name
    ).strip()
    if not name.lower().endswith(".docx"):
        raise HTTPException(415, "Выберите файл DOCX")
    data = file.file.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise HTTPException(413, "Файл больше 5 МиБ")
    try:
        with ZipFile(BytesIO(data)) as z:
            parts = z.infolist()
            if len(parts) > 500 or sum(p.file_size for p in parts) > 10 * LIMIT:
                raise HTTPException(413, "Превышен лимит архива")
            if any(
                p.flag_bits & 1
                or p.compress_type not in (ZIP_STORED, ZIP_DEFLATED)
                or p.filename.lower().endswith("vbaproject.bin")
                for p in parts
            ):
                raise HTTPException(415, "Неподдерживаемый пакет")
            if z.testzip() or len(set(z.namelist())) != len(parts):
                raise ValueError()
            types = z.read("[Content_Types].xml")
            if b"macroEnabled" in types:
                raise HTTPException(415, "Макросы не поддерживаются")
            if CONTENT_TYPE.WML_DOCUMENT_MAIN.encode() not in types:
                raise HTTPException(415, "Требуется документ Word")
        return name[:-5][:250] + name[-5:], extract(Document(BytesIO(data)))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(400, "Не удалось прочитать DOCX") from None


def preview(file):
    name, paragraphs = read(file)
    sections = {}
    warnings = set()
    for _, text, heading in paragraphs:
        if not heading:
            continue
        title = text.strip()
        key = normalize(title)
        if not key or len(title) > 120:
            warnings.add("Пропущены пустые или длинные заголовки")
        elif key in sections:
            warnings.add("Повторные заголовки пропущены")
        else:
            sections[key] = dict(title=title, aliases=[])
        if len(sections) > 30:
            raise HTTPException(
                422, "Больше 30 разделов. Сократите образец или заполните вручную"
            )
    if not sections:
        warnings.add(
            "Не удалось автоматически извлечь заголовки. Добавьте разделы вручную"
        )
    return dict(
        name_suggestion=name[:-5][:120].strip(),
        sections=list(sections.values()),
        warnings=sorted(warnings),
    )
