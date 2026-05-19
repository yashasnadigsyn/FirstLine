from dataclasses import dataclass
from typing import Optional

import dspy

from app.agents.router import RouterAgent
from app.agents.catalog import CatalogAgent
from app.agents.resolution import ResolutionAgent
from app.agents.ticketing import TicketingAgent
from app.agents.lm import configure_dspy
from app.services.ai_service import GREETING_RESPONSE

MAX_HISTORY_MESSAGES = 20


@dataclass
class OrchestratorResult:
    response: str
    agent: str
    intent: str
    confidence: float
    reasoning: str
    needs_ticket: bool = False
    ticket_data: Optional[dict] = None
    needs_photo: bool = False


class FirstLineOrchestrator(dspy.Module):
    def __init__(self):
        super().__init__()
        self.router = RouterAgent()
        self.catalog = CatalogAgent()
        self.resolution = ResolutionAgent()
        self.ticketing = TicketingAgent()

    def forward(
        self,
        conversation_history: list[dict],
        customer_message: str,
        customer_context: dict | None = None,
        vision_context: str | None = None,
    ):
        if customer_context is None:
            customer_context = {}

        trimmed_history = conversation_history[-MAX_HISTORY_MESSAGES:]

        if vision_context:
            return self._handle_with_vision(
                trimmed_history,
                customer_message,
                customer_context,
                vision_context,
            )

        routing = self.router(
            conversation_history=trimmed_history,
            customer_message=customer_message,
            customer_context=customer_context,
        )

        intent = str(routing.intent)
        confidence = float(routing.confidence) if routing.confidence else 0.0
        reasoning = str(routing.reasoning) if routing.reasoning else ""

        if intent == "greeting":
            return OrchestratorResult(
                response=GREETING_RESPONSE,
                agent="router",
                intent="greeting",
                confidence=confidence,
                reasoning=reasoning,
            )

        if intent in ("sales_catalog", "general"):
            result = self.catalog(
                conversation_history=trimmed_history,
                customer_question=customer_message,
            )
            return OrchestratorResult(
                response=result.answer,
                agent="catalog",
                intent=intent,
                confidence=confidence,
                reasoning=reasoning,
            )

        if intent in ("support_complaint", "support_inquiry"):
            return self._handle_support(
                trimmed_history,
                customer_message,
                customer_context,
                intent,
                confidence,
                reasoning,
            )

        return OrchestratorResult(
            response=GREETING_RESPONSE,
            agent="router",
            intent="general",
            confidence=0.5,
            reasoning="Fallback: unrecognized intent",
        )

    def _handle_with_vision(
        self,
        conversation_history: list[dict],
        customer_message: str,
        customer_context: dict,
        vision_context: str,
    ):
        result = self.resolution(
            conversation_history=conversation_history,
            customer_message=customer_message,
            customer_context=customer_context,
            photo_analysis=vision_context,
        )

        should_create_ticket = True
        ticket_data = None

        conv_summary = FirstLineOrchestrator._format_conversation_summary(
            conversation_history, customer_message
        )
        try:
            ticket = self.ticketing(
                customer_id=str(customer_context.get("customer_id", "")),
                booking_id=str(customer_context.get("booking_id", "")),
                conversation_summary=conv_summary,
                customer_message=customer_message,
                resolution_assessment=result.response,
                suggested_resolution=result.response,
            )
            ticket_data = {
                "ticket_title": ticket.ticket_title,
                "ticket_description": ticket.ticket_description,
                "priority": ticket.priority,
                "category": ticket.category,
            }
        except Exception:
            pass

        return OrchestratorResult(
            response=result.response,
            agent="resolution",
            intent="support_complaint",
            confidence=0.90,
            reasoning=f"Photo received and analyzed via vision model. Vision analysis: {vision_context[:200]}",
            needs_ticket=should_create_ticket,
            ticket_data=ticket_data,
            needs_photo=False,
        )

    def _handle_support(
        self,
        conversation_history: list[dict],
        customer_message: str,
        customer_context: dict,
        intent: str,
        confidence: float,
        reasoning: str,
    ):
        result = self.resolution(
            conversation_history=conversation_history,
            customer_message=customer_message,
            customer_context=customer_context,
        )

        should_create_ticket = result.needs_ticket
        if (
            intent == "support_complaint"
            and not should_create_ticket
            and not result.needs_photo
        ):
            should_create_ticket = True

        if result.needs_photo:
            should_create_ticket = False

        ticket_data = None
        if should_create_ticket:
            conv_summary = FirstLineOrchestrator._format_conversation_summary(
                conversation_history, customer_message
            )
            try:
                ticket = self.ticketing(
                    customer_id=str(customer_context.get("customer_id", "")),
                booking_id=str(customer_context.get("booking_id", "")),
                    conversation_summary=conv_summary,
                    customer_message=customer_message,
                    resolution_assessment=result.response,
                    suggested_resolution=result.response,
                )
                ticket_data = {
                    "ticket_title": ticket.ticket_title,
                    "ticket_description": ticket.ticket_description,
                    "priority": ticket.priority,
                    "category": ticket.category,
                }
            except Exception:
                pass

        return OrchestratorResult(
            response=result.response,
            agent="resolution",
            intent=intent,
            confidence=confidence,
            reasoning=reasoning,
            needs_ticket=should_create_ticket,
            ticket_data=ticket_data,
            needs_photo=result.needs_photo,
        )

    @staticmethod
    def _format_conversation_summary(
        conversation_history: list[dict], customer_message: str
    ) -> str:
        parts = []
        for msg in conversation_history:
            role = msg.get("role", msg.get("sender_type", "unknown"))
            content = msg.get("content", "")
            if role == "customer":
                parts.append(f"Customer: {content}")
            elif role in ("ai", "assistant"):
                parts.append(f"Assistant: {content}")
            elif role == "owner":
                parts.append(f"Owner: {content}")
            elif role == "system":
                parts.append(f"System: {content}")
            else:
                parts.append(f"{role}: {content}")
        parts.append(f"Customer: {customer_message}")
        return "\n".join(parts)


_orchestrator_instance = None


def get_orchestrator() -> FirstLineOrchestrator:
    global _orchestrator_instance
    if _orchestrator_instance is None:
        configure_dspy()
        _orchestrator_instance = FirstLineOrchestrator()
    return _orchestrator_instance
