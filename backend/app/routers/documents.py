"""Роутер: документы (архив)."""

import os

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy import select

from app.config import settings
from app.database import get_async_db
from app.models import Document
from app.schemas.document import DocumentOut

router = APIRouter()


@router.get("/documents", response_model=list[DocumentOut])
async def list_documents(
    animal_id: int | None = Query(None), db=Depends(get_async_db)
):
    stmt = select(Document).order_by(Document.created_at.desc())
    if animal_id is not None:
        stmt = stmt.where(Document.animal_id == animal_id)
    result = await db.execute(stmt)
    docs = result.scalars().all()
    return [_to_out(d) for d in docs]


@router.get("/documents/{doc_id}", response_model=DocumentOut)
async def get_document(doc_id: int, db=Depends(get_async_db)):
    doc = await db.get(Document, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Документ не найден")
    return _to_out(doc)


@router.get("/documents/{doc_id}/file")
async def download_document(doc_id: int, db=Depends(get_async_db)):
    """Скачать исходный файл документа."""
    doc = await db.get(Document, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Документ не найден")

    file_path = settings.UPLOADS_DIR / doc.filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Файл не найден на диске")

    return FileResponse(
        path=str(file_path),
        filename=doc.filename,
        media_type="application/octet-stream",
    )


@router.delete("/documents/{doc_id}")
async def delete_document(doc_id: int, db=Depends(get_async_db)):
    doc = await db.get(Document, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Документ не найден")

    # Удаляем файл с диска
    file_path = settings.UPLOADS_DIR / doc.filename
    filename = doc.filename
    await db.delete(doc)
    await db.commit()

    if file_path.exists():
        try:
            os.remove(file_path)
        except OSError:
            pass

    return {"status": "ok", "id": doc_id, "filename": filename}


def _to_out(doc: Document) -> DocumentOut:
    return DocumentOut.model_validate(doc)
