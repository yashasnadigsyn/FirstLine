import dspy
from app.agents.signatures import IntentClassification


class RouterAgent(dspy.Module):
    def __init__(self):
        super().__init__()
        self.classify = dspy.ChainOfThought(IntentClassification)

    def forward(
        self,
        conversation_history: list[dict],
        customer_message: str,
        customer_context: dict | None = None,
    ):
        if customer_context is None:
            customer_context = {}

        result = self.classify(
            conversation_history=conversation_history,
            customer_message=customer_message,
            customer_context=customer_context,
        )
        return result
