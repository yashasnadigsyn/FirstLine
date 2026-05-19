import dspy
from app.agents.signatures import PolicyAnswer
from app.rag.retriever import retrieve_context, format_context


class PolicyAgent(dspy.Module):
    def __init__(self):
        super().__init__()
        self.answer = dspy.ChainOfThought(PolicyAnswer)

    def forward(
        self,
        question: str,
        category: str | None = None,
    ):
        documents = retrieve_context(
            query=question,
            category=category or "policy",
            limit=3,
            similarity_threshold=0.4,
        )

        policy_documents = format_context(documents)

        result = self.answer(
            question=question,
            policy_documents=policy_documents,
        )

        return dspy.Prediction(
            answer=result.answer,
            policy_reference=result.policy_reference,
            context_documents=documents,
        )
