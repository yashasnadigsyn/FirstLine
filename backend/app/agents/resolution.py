import dspy
from app.agents.signatures import ResolveIssue
from app.agents.db_agent import DBAgent
from app.agents.policy import PolicyAgent
from app.agents.lm import get_resolution_lm


class ResolutionAgent(dspy.Module):
    def __init__(self):
        super().__init__()
        self.resolve = dspy.ChainOfThought(ResolveIssue)
        self.db_agent = DBAgent()
        self.policy_agent = PolicyAgent()

    def forward(
        self,
        conversation_history: list[dict],
        customer_message: str,
        customer_context: dict | None = None,
        photo_analysis: str = "",
    ):
        if customer_context is None:
            customer_context = {}

        with dspy.context(lm=get_resolution_lm()):
            db_question = self._build_db_question(customer_message, customer_context)
            db_result = self.db_agent(
                question=db_question,
                conversation_history=conversation_history,
            )
            booking_details = (
                db_result.db_results if db_result else "No booking details found."
            )

            policy_result = self.policy_agent(
                question=customer_message,
                category="policy",
            )
            policy_info = (
                f"{policy_result.answer}\n\nPolicy reference: {policy_result.policy_reference}"
                if policy_result
                else "No relevant policy information found."
            )

            result = self.resolve(
                conversation_history=conversation_history,
                customer_message=customer_message,
                customer_context=customer_context,
                booking_details=booking_details,
                policy_info=policy_info,
                photo_analysis=photo_analysis,
            )

            return dspy.Prediction(
                response=result.response,
                needs_ticket=result.needs_ticket,
                ticket_priority=result.ticket_priority,
                ticket_summary=result.ticket_summary,
                needs_photo=result.needs_photo,
                booking_details=booking_details,
                policy_info=policy_info,
            )

    @staticmethod
    def _build_db_question(customer_message: str, customer_context: dict) -> str:
        parts = [customer_message]
        if customer_context.get("phone"):
            parts.append(f"Customer phone: {customer_context['phone']}")
        if customer_context.get("customer_id"):
            parts.append(f"Customer ID: {customer_context['customer_id']}")
        if customer_context.get("name"):
            parts.append(f"Customer name: {customer_context['name']}")
        return " | ".join(parts)
