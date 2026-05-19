from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session

from app.config import settings
from app.rag.embedder import embed_document


_sync_engine = None
_SyncSession = None


def _get_sync_engine():
    global _sync_engine
    if _sync_engine is None:
        _sync_engine = create_engine(settings.DATABASE_URL_SYNC, echo=False)
    return _sync_engine


def _get_sync_session() -> Session:
    global _SyncSession
    if _SyncSession is None:
        engine = _get_sync_engine()
        _SyncSession = sessionmaker(bind=engine)
    return _SyncSession()


def reindex_embeddings(category: str | None = None) -> int:
    session = _get_sync_session()
    try:
        sql = "SELECT id, title, content FROM knowledge_base"
        params = {}
        if category:
            sql += " WHERE category = :category"
            params["category"] = category

        result = session.execute(text(sql), params)
        rows = result.fetchall()

        count = 0
        for row in rows:
            embedding = embed_document(row.title, row.content)
            embedding_str = "[" + ",".join(str(v) for v in embedding) + "]"
            update_sql = text(
                "UPDATE knowledge_base SET embedding = :embedding::vector WHERE id = :id"
            )
            session.execute(
                update_sql,
                {"embedding": embedding_str, "id": str(row.id)},
            )
            count += 1

        session.commit()
        return count
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def index_entry_by_id(entry_id: str) -> None:
    session = _get_sync_session()
    try:
        result = session.execute(
            text("SELECT id, title, content FROM knowledge_base WHERE id = :id"),
            {"id": entry_id},
        )
        row = result.fetchone()
        if row:
            embedding = embed_document(row.title, row.content)
            embedding_str = "[" + ",".join(str(v) for v in embedding) + "]"
            session.execute(
                text(
                    "UPDATE knowledge_base SET embedding = :embedding::vector WHERE id = :id"
                ),
                {"embedding": embedding_str, "id": str(row.id)},
            )
            session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
