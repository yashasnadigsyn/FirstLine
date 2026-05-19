from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models import KnowledgeBase
from app.schemas import KnowledgeBaseCreate, KnowledgeBaseResponse, KnowledgeBaseUpdate

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])


@router.get("", response_model=list[KnowledgeBaseResponse])
async def list_knowledge(
    category: str = Query(None, description="Filter by category: property, policy, faq"),
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
):
    query = select(KnowledgeBase)
    if category:
        query = query.where(KnowledgeBase.category == category)
    query = query.order_by(KnowledgeBase.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{knowledge_id}", response_model=KnowledgeBaseResponse)
async def get_knowledge(knowledge_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_id)
    )
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Knowledge base entry not found")
    return entry


@router.post("", response_model=KnowledgeBaseResponse, status_code=201)
async def create_knowledge(
    entry: KnowledgeBaseCreate,
    db: AsyncSession = Depends(get_db),
):
    db_entry = KnowledgeBase(
        category=entry.category,
        title=entry.title,
        content=entry.content,
        kb_metadata=entry.metadata,
    )
    db.add(db_entry)
    await db.commit()
    await db.refresh(db_entry)
    return db_entry


@router.put("/{knowledge_id}", response_model=KnowledgeBaseResponse)
async def update_knowledge(
    knowledge_id: UUID,
    entry_update: KnowledgeBaseUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_id)
    )
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Knowledge base entry not found")

    update_data = entry_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if key == "metadata":
            setattr(entry, "kb_metadata", value)
        else:
            setattr(entry, key, value)

    entry.embedding = None

    await db.commit()
    await db.refresh(entry)
    return entry


@router.delete("/{knowledge_id}", status_code=204)
async def delete_knowledge(knowledge_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_id)
    )
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Knowledge base entry not found")

    await db.delete(entry)
    await db.commit()
    return None


@router.post("/reindex")
async def reindex_knowledge(
    category: str = Query(
        None, description="Reindex only this category: property, policy, faq"
    ),
):
    from app.rag.indexer import reindex_embeddings

    count = reindex_embeddings(category=category)
    return {"reindexed": count}


@router.post("/search")
async def search_knowledge(
    query_data: dict,
    db: AsyncSession = Depends(get_db),
):
    from app.rag.retriever import retrieve_context

    query_text = query_data.get("query", "")
    category = query_data.get("category")
    limit = query_data.get("limit", 5)
    similarity_threshold = query_data.get("similarity_threshold", 0.5)

    if not query_text:
        raise HTTPException(status_code=400, detail="query is required")

    results = retrieve_context(
        query=query_text,
        category=category,
        limit=limit,
        similarity_threshold=similarity_threshold,
    )

    return results
