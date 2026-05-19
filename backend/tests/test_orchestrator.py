import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.lm import configure_dspy, get_router_lm, get_resolution_lm
from app.agents.orchestrator import FirstLineOrchestrator, OrchestratorResult


PRIYA_CONTEXT = {
    "customer_id": "34710d11-27c2-41b6-a2c3-79279a2c27ae",
    "name": "Priya Sharma",
    "phone": "+919876543210",
    "email": "priya.sharma@example.com",
}

RAHUL_CONTEXT = {
    "customer_id": "bf9ff869-6412-4a73-90f4-ec7f9dc9bbc6",
    "name": "Rahul Patel",
    "phone": "+919123456789",
    "email": "rahul.patel@example.com",
}

ANONYMOUS_CONTEXT = {}


def test_greeting_intent():
    print("=" * 60)
    print("Testing Orchestrator: Greeting Intent")
    print("=" * 60)

    configure_dspy(get_router_lm())

    orchestrator = FirstLineOrchestrator()

    test_messages = ["Hi there!", "Hello!", "Good morning!", "Hey!"]

    for msg in test_messages:
        print(f"\nMessage: {msg}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=msg,
                customer_context={},
            )
            _print_result(result)
        except Exception as e:
            import traceback

            print(f"Error: {e}")
            traceback.print_exc()


def test_sales_catalog_intent():
    print("\n" + "=" * 60)
    print("Testing Orchestrator: Sales/Catalog Intent")
    print("=" * 60)

    configure_dspy(get_router_lm())

    orchestrator = FirstLineOrchestrator()

    test_cases = [
        {
            "message": "Is the IronBoost Protein Bar gluten free?",
            "context": ANONYMOUS_CONTEXT,
            "description": "Product gluten-free question",
        },
        {
            "message": "What's the iron content of FerroGranola?",
            "context": ANONYMOUS_CONTEXT,
            "description": "Product nutrition question",
        },
        {
            "message": "Tell me about your products",
            "context": ANONYMOUS_CONTEXT,
            "description": "General product inquiry",
        },
        {
            "message": "I'd like to order some protein bars",
            "context": ANONYMOUS_CONTEXT,
            "description": "Ordering intent (should redirect to website)",
        },
    ]

    for tc in test_cases:
        print(f"\n--- {tc['description']} ---")
        print(f"Message: {tc['message']}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=tc["message"],
                customer_context=tc["context"],
            )
            _print_result(result)
        except Exception as e:
            import traceback

            print(f"Error: {e}")
            traceback.print_exc()


def test_support_complaint_intent():
    print("\n" + "=" * 60)
    print("Testing Orchestrator: Support Complaint Intent (with real customer)")
    print("=" * 60)

    configure_dspy(get_router_lm())

    orchestrator = FirstLineOrchestrator()

    test_cases = [
        {
            "message": "I ordered 5 protein bars but only received 4! I want a refund for the missing one.",
            "context": PRIYA_CONTEXT,
            "description": "Missing item complaint (Priya - has order with 5x protein bars)",
        },
        {
            "message": "My order arrived damaged, the packaging was torn.",
            "context": RAHUL_CONTEXT,
            "description": "Damaged product complaint (Rahul)",
        },
    ]

    for tc in test_cases:
        print(f"\n--- {tc['description']} ---")
        print(f"Message: {tc['message']}")
        print(f"Context: {tc['context']}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=tc["message"],
                customer_context=tc["context"],
            )
            _print_result(result)
            if result.needs_ticket and result.ticket_data:
                print(f"  === TICKET CREATED ===")
                print(f"  Title: {result.ticket_data['ticket_title']}")
                print(f"  Priority: {result.ticket_data['priority']}")
                print(f"  Category: {result.ticket_data['category']}")
        except Exception as e:
            import traceback

            print(f"Error: {e}")
            traceback.print_exc()


def test_support_anonymous():
    print("\n" + "=" * 60)
    print("Testing Orchestrator: Support Complaint (anonymous customer)")
    print("=" * 60)

    configure_dspy(get_router_lm())

    orchestrator = FirstLineOrchestrator()

    test_cases = [
        {
            "message": "I didn't receive my order, where is it?",
            "context": ANONYMOUS_CONTEXT,
            "description": "Support inquiry with no customer context",
        },
        {
            "message": "I got the wrong product, I ordered IronBoost but received Hematime Crackers.",
            "context": ANONYMOUS_CONTEXT,
            "description": "Wrong product complaint (anonymous)",
        },
    ]

    for tc in test_cases:
        print(f"\n--- {tc['description']} ---")
        print(f"Message: {tc['message']}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=tc["message"],
                customer_context=tc["context"],
            )
            _print_result(result)
            if result.needs_ticket and result.ticket_data:
                print(f"  === TICKET CREATED ===")
                print(f"  Title: {result.ticket_data['ticket_title']}")
                print(f"  Priority: {result.ticket_data['priority']}")
                print(f"  Category: {result.ticket_data['category']}")
        except Exception as e:
            import traceback

            print(f"Error: {e}")
            traceback.print_exc()


def test_multi_turn_conversation():
    print("\n" + "=" * 60)
    print("Testing Orchestrator: Multi-turn Conversation")
    print("=" * 60)

    configure_dspy(get_router_lm())

    orchestrator = FirstLineOrchestrator()

    conversation = []

    turns = [
        {"message": "Hi!", "context": {}},
        {"message": "Is the IronBoost Protein Bar gluten free?", "context": {}},
        {
            "message": "I'd like to order some.",
            "context": PRIYA_CONTEXT,
        },
    ]

    for turn in turns:
        print(f"\nCustomer: {turn['message']}")
        try:
            result = orchestrator(
                conversation_history=conversation,
                customer_message=turn["message"],
                customer_context=turn["context"],
            )
            print(f"  Agent: {result.agent}")
            print(f"  Intent: {result.intent}")
            response_preview = (
                result.response[:200] + "..."
                if len(result.response) > 200
                else result.response
            )
            print(f"  Response: {response_preview}")

            conversation.append({"role": "customer", "content": turn["message"]})
            conversation.append({"role": "ai", "content": result.response})
        except Exception as e:
            import traceback

            print(f"Error: {e}")
            traceback.print_exc()


def _print_result(result: OrchestratorResult):
    print(f"  Agent: {result.agent}")
    print(f"  Intent: {result.intent}")
    print(f"  Confidence: {result.confidence}")
    reasoning_preview = (
        result.reasoning[:150] + "..."
        if len(result.reasoning) > 150
        else result.reasoning
    )
    print(f"  Reasoning: {reasoning_preview}")
    print(f"  Needs Ticket: {result.needs_ticket}")
    print(f"  Needs Photo: {result.needs_photo}")
    response_preview = (
        result.response[:300] + "..." if len(result.response) > 300 else result.response
    )
    print(f"  Response: {response_preview}")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Test Phase 4.7/4.8 - Orchestrator and Ticketing"
    )
    parser.add_argument(
        "--test",
        choices=["greeting", "catalog", "support", "anonymous", "multi", "all"],
        default="all",
        help="Which component to test",
    )
    args = parser.parse_args()

    if args.test in ("greeting", "all"):
        test_greeting_intent()

    if args.test in ("catalog", "all"):
        test_sales_catalog_intent()

    if args.test in ("support", "all"):
        test_support_complaint_intent()

    if args.test in ("anonymous", "all"):
        test_support_anonymous()

    if args.test in ("multi", "all"):
        test_multi_turn_conversation()
