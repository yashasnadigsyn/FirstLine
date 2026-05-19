from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.config import settings
from app.rag.embedder import embed_query

_sync_engine = None


def _get_sync_engine():
    global _sync_engine
    if _sync_engine is None:
        sync_url = settings.DATABASE_URL_SYNC
        _sync_engine = create_engine(sync_url, echo=False)
    return _sync_engine


def _get_sync_session() -> Session:
    engine = _get_sync_engine()
    from sqlalchemy.orm import sessionmaker

    SyncSession = sessionmaker(bind=engine)
    return SyncSession()


def retrieve_context(
    query: str,
    category: str | None = None,
    limit: int = 5,
    similarity_threshold: float = 0.5,
) -> list[dict]:
    query_embedding = embed_query(query)

    session = _get_sync_session()
    try:
        sql = """
            SELECT id, category, title, content, metadata,
                   1 - (embedding <=> :embedding) AS similarity
            FROM knowledge_base
            WHERE embedding IS NOT NULL
        """
        params: dict = {"embedding": str(query_embedding)}
        if category:
            sql += " AND category = :category"
            params["category"] = category

        sql += """
            ORDER BY embedding <=> :embedding
            LIMIT :limit
        """
        params["limit"] = limit

        result = session.execute(text(sql), params)
        rows = result.fetchall()

        documents = []
        for row in rows:
            if row.similarity >= similarity_threshold:
                documents.append(
                    {
                        "id": str(row.id),
                        "category": row.category,
                        "title": row.title,
                        "content": row.content,
                        "metadata": row.metadata,
                        "similarity": float(row.similarity),
                    }
                )

        return documents
    finally:
        session.close()


def format_context(documents: list[dict]) -> str:
    if not documents:
        return "No relevant information found in the knowledge base."

    parts = []
    for i, doc in enumerate(documents, 1):
        part = f"[{i}] {doc['title']}\n{doc['content']}"
        if doc.get("metadata"):
            for key, value in doc["metadata"].items():
                part += f"\n{key}: {value}"
        parts.append(part)

    return "\n\n---\n\n".join(parts)
