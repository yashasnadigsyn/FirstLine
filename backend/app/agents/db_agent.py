import dspy
from app.agents.signatures import DatabaseQueryReAct
from app.agents.db_tools import lookup_customer, lookup_booking, search_rooms


class DBAgent(dspy.Module):
    def __init__(self):
        super().__init__()
        tools = [lookup_customer, lookup_booking, search_rooms]
        self.react = dspy.ReAct(
            DatabaseQueryReAct,
            tools=tools,
            max_iters=5,
        )

    def forward(self, question: str, conversation_history: list[dict] | None = None):
        if conversation_history is None:
            conversation_history = []
        result = self.react(
            conversation_history=conversation_history,
            question=question,
        )
        return dspy.Prediction(
            db_results=result.db_results,
        )
