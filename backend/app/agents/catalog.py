import dspy
from app.agents.signatures import CatalogAnswer
from app.rag.retriever import retrieve_context, format_context


class CatalogAgent(dspy.Module):
    def __init__(self):
        super().__init__()
        self.answer = dspy.ChainOfThought(CatalogAnswer)

    def forward(
        self,
        conversation_history: list[dict],
        customer_question: str,
        category: str | None = None,
    ):
        documents = retrieve_context(
            query=customer_question,
            category=category,
            limit=5,
            similarity_threshold=0.3,
        )

        property_context = format_context(documents)

        result = self.answer(
            conversation_history=conversation_history,
            customer_question=customer_question,
            property_context=property_context,
        )

        return dspy.Prediction(
            answer=result.answer,
            needs_escalation=result.needs_escalation,
            context_documents=documents,
        )
