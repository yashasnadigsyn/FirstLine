def embed_query(text: str) -> list[float]:
    from app.agents.lm import generate_embedding

    return generate_embedding(text)


def embed_document(title: str, content: str) -> list[float]:
    from app.agents.lm import generate_embedding

    combined = f"{title}: {content}"
    return generate_embedding(combined)
