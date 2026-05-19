import dspy
from app.agents.signatures import CreateTicket
from app.agents.lm import get_resolution_lm


class TicketingAgent(dspy.Module):
    def __init__(self):
        super().__init__()
        self.create_ticket = dspy.ChainOfThought(CreateTicket)

    def forward(
        self,
        customer_id: str,
        booking_id: str,
        conversation_summary: str,
        customer_message: str,
        resolution_assessment: str,
        suggested_resolution: str,
    ):
        with dspy.context(lm=get_resolution_lm()):
            result = self.create_ticket(
                customer_id=customer_id,
                booking_id=booking_id,
                conversation_summary=conversation_summary,
                customer_message=customer_message,
                resolution_assessment=resolution_assessment,
                suggested_resolution=suggested_resolution,
            )

        return dspy.Prediction(
            ticket_title=result.ticket_title,
            ticket_description=result.ticket_description,
            priority=result.priority,
            category=result.category,
        )
