import dspy
from app.config import settings

_router_lm = None
_resolution_lm = None
_configured = False


def get_router_lm() -> dspy.LM:
    global _router_lm
    if _router_lm is None:
        _router_lm = dspy.LM(
            f"openai/{settings.OPENROUTER_MODEL_ROUTER}",
            api_base=settings.OPENROUTER_BASE_URL,
            api_key=settings.OPENROUTER_API_KEY,
        )
    return _router_lm


def get_resolution_lm() -> dspy.LM:
    global _resolution_lm
    if _resolution_lm is None:
        _resolution_lm = dspy.LM(
            f"openai/{settings.OPENROUTER_MODEL_RESOLUTION}",
            api_base=settings.OPENROUTER_BASE_URL,
            api_key=settings.OPENROUTER_API_KEY,
        )
    return _resolution_lm


def configure_dspy(lm: dspy.LM | None = None) -> dspy.LM:
    global _configured
    if lm is None:
        lm = get_router_lm()
    dspy.configure(lm=lm)
    _configured = True
    return lm


def get_embedding_client():
    from openai import OpenAI

    return OpenAI(
        base_url=settings.EMBEDDING_API_BASE,
        api_key=settings.OPENROUTER_API_KEY,
    )


def generate_embedding(text: str) -> list[float]:
    client = get_embedding_client()
    response = client.embeddings.create(
        model=settings.EMBEDDING_MODEL,
        input=text,
    )
    return response.data[0].embedding
