import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.lm import configure_dspy, get_resolution_lm
from app.agents.resolution import ResolutionAgent


def test_resolution_agent():
    print("=" * 60)
    print("Testing Resolution Agent")
    print("=" * 60)

    configure_dspy(get_resolution_lm())

    agent = ResolutionAgent()

    test_cases = [
        {
            "conversation_history": [],
            "customer_message": "I ordered 5 protein bars but only received 4! I want a refund for the missing one.",
            "customer_context": {
                "name": "Test Customer",
                "phone": "+919876543210",
                "customer_id": "test-id-001",
            },
            "description": "Missing item complaint with refund request",
        },
        {
            "conversation_history": [],
            "customer_message": "My order arrived damaged, the packaging was torn and the product was crushed.",
            "customer_context": {
                "name": "Test Customer",
                "phone": "+919876543210",
                "customer_id": "test-id-001",
            },
            "description": "Damaged product complaint",
        },
        {
            "conversation_history": [],
            "customer_message": "Where is my order? It's been 5 days and I haven't received it.",
            "customer_context": {
                "name": "Test Customer",
                "phone": "+919876543210",
                "customer_id": "test-id-001",
            },
            "description": "Delivery inquiry",
        },
        {
            "conversation_history": [],
            "customer_message": "I got the wrong product, I ordered IronBoost Protein Bars but received Hematime Crackers.",
            "customer_context": {
                "name": "Test Customer",
                "phone": "+919876543210",
                "customer_id": "test-id-001",
            },
            "description": "Wrong product received",
        },
    ]

    for i, test_case in enumerate(test_cases, 1):
        print(f"\n{'=' * 60}")
        print(f"Test Case {i}: {test_case['description']}")
        print(f"{'=' * 60}")
        print(f"Customer message: {test_case['customer_message']}")
        print(f"Customer context: {test_case['customer_context']}")

        try:
            result = agent(
                conversation_history=test_case["conversation_history"],
                customer_message=test_case["customer_message"],
                customer_context=test_case["customer_context"],
            )
            print(f"\nResponse: {result.response}")
            print(f"Needs ticket: {result.needs_ticket}")
            print(f"Ticket priority: {result.ticket_priority}")
            print(f"Ticket summary: {result.ticket_summary}")
            print(f"Needs photo: {result.needs_photo}")
        except Exception as e:
            import traceback

            print(f"Error: {e}")
            traceback.print_exc()
        print("-" * 60)


def test_needs_ticket_flag():
    print("\n" + "=" * 60)
    print("Testing needs_ticket and needs_photo flags")
    print("=" * 60)

    configure_dspy(get_resolution_lm())

    agent = ResolutionAgent()

    complaint_messages = [
        "I'm missing an item from my order",
        "My product arrived damaged",
        "I want a refund",
        "I received the wrong product",
    ]

    for msg in complaint_messages:
        print(f"\nQ: {msg}")
        try:
            result = agent(
                conversation_history=[],
                customer_message=msg,
                customer_context={"name": "Test", "phone": "+919876543210"},
            )
            print(
                f"  needs_ticket={result.needs_ticket}, "
                f"priority={result.ticket_priority}, "
                f"needs_photo={result.needs_photo}"
            )
        except Exception as e:
            print(f"  Error: {e}")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Test Phase 4.6 - Resolution Agent")
    parser.add_argument(
        "--test",
        choices=["resolution", "flags", "all"],
        default="all",
        help="Which component to test",
    )
    args = parser.parse_args()

    if args.test in ("resolution", "all"):
        test_resolution_agent()

    if args.test in ("flags", "all"):
        test_needs_ticket_flag()
