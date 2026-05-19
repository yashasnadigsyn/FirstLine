import os
import sys
import dspy

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.lm import configure_dspy, get_router_lm, get_resolution_lm
from app.agents.signatures import (
    IntentClassification,
    CatalogAnswer,
    DatabaseQuery,
    PolicyAnswer,
    ResolveIssue,
    CreateTicket,
)


def setup_lm(use_resolution: bool = False):
    if use_resolution:
        lm = get_resolution_lm()
    else:
        lm = get_router_lm()
    configure_dspy(lm)
    return lm


def test_intent_classification():
    lm = setup_lm(use_resolution=False)

    test_cases = [
        {
            "message": "Hi there!",
            "history": [],
            "context": {},
            "expected_intent": "greeting",
        },
        {
            "message": "Do you have Wi-Fi in your rooms?",
            "history": [],
            "context": {},
            "expected_intent": "sales_catalog",
        },
        {
            "message": "My AC is not working and the room is leaking!",
            "history": [],
            "context": {"customer_id": "123", "name": "Rahul"},
            "expected_intent": "support_complaint",
        },
        {
            "message": "What's your visitor policy?",
            "history": [],
            "context": {},
            "expected_intent": "support_inquiry",
        },
        {
            "message": "How much is the monthly rent for a single room?",
            "history": [],
            "context": {},
            "expected_intent": "sales_catalog",
        },
    ]

    print("\n" + "=" * 70)
    print("TESTING: IntentClassification Signature")
    print("=" * 70)

    for i, tc in enumerate(test_cases):
        print(f"\n--- Test Case {i + 1} ---")
        print(f"Message: {tc['message']}")

        predictor = dspy.ChainOfThought(IntentClassification)
        result = predictor(
            conversation_history=tc["history"],
            customer_message=tc["message"],
            customer_context=tc["context"],
        )

        print(f"Intent: {result.intent}")
        print(f"Confidence: {result.confidence}")
        print(
            f"Reasoning: {result.reasoning[:200]}..."
            if len(result.reasoning) > 200
            else f"Reasoning: {result.reasoning}"
        )
        match = result.intent == tc["expected_intent"]
        print(
            f"Expected: {tc['expected_intent']} | Match: {'PASS' if match else 'FAIL'}"
        )


def test_catalog_answer():
    lm = setup_lm(use_resolution=False)

    property_context = (
        "StayNest Koramangala - Premium Single Room: ₹12,000/month. "
        "Fully furnished with Wi-Fi, AC, meals, laundry, housekeeping. "
        "Single occupancy, 120 sqft. Available from 2024-06-01."
    )

    test_cases = [
        {
            "question": "Do you have Wi-Fi in the Premium Single Room?",
            "property_context": property_context,
        },
        {
            "question": "How much is the monthly rent?",
            "property_context": property_context,
        },
    ]

    print("\n" + "=" * 70)
    print("TESTING: CatalogAnswer Signature")
    print("=" * 70)

    for i, tc in enumerate(test_cases):
        print(f"\n--- Test Case {i + 1} ---")
        print(f"Question: {tc['question']}")

        predictor = dspy.ChainOfThought(CatalogAnswer)
        result = predictor(
            conversation_history=[],
            customer_question=tc["question"],
            property_context=tc["property_context"],
        )

        print(f"Answer: {result.answer}")
        print(f"Needs Escalation: {result.needs_escalation}")


def test_database_query():
    lm = setup_lm(use_resolution=False)

    available_tables = (
        "customers(id, name, email, phone), "
        "bookings(id, booking_number, customer_id, room_type_id, status, total, monthly_rent, security_deposit, check_in_date, check_out_date, created_at), "
        "room_types(id, name, property_name, property_address, category, monthly_rent, security_deposit, capacity, amenities, furnishing_type, floor_area_sqft, available_from, available)"
    )

    test_cases = [
        {
            "question": "What did customer +91-9876543210 book recently?",
            "customer_id": "abc-123",
        },
    ]

    print("\n" + "=" * 70)
    print("TESTING: DatabaseQuery Signature")
    print("=" * 70)

    for i, tc in enumerate(test_cases):
        print(f"\n--- Test Case {i + 1} ---")
        print(f"Question: {tc['question']}")

        predictor = dspy.ChainOfThought(DatabaseQuery)
        result = predictor(
            customer_question=tc["question"],
            customer_id=tc["customer_id"],
            available_tables=available_tables,
        )

        print(f"Query Needed: {result.query_needed}")
        print(f"SQL Query: {result.sql_query}")


def test_policy_answer():
    lm = setup_lm(use_resolution=False)

    policy_documents = (
        "Booking & Cancellation Policy: Bookings can be cancelled within 7 days of check-in for full deposit refund. "
        "Notice period for vacating is 30 days.\n"
        "Rent Payment & Late Fees: Rent is due on the 1st of every month. "
        "Late fee of ₹100/day applies after the 5th."
    )

    test_cases = [
        {
            "question": "What is the cancellation policy?",
            "policy_documents": policy_documents,
        },
    ]

    print("\n" + "=" * 70)
    print("TESTING: PolicyAnswer Signature")
    print("=" * 70)

    for i, tc in enumerate(test_cases):
        print(f"\n--- Test Case {i + 1} ---")
        print(f"Question: {tc['question']}")

        predictor = dspy.ChainOfThought(PolicyAnswer)
        result = predictor(
            question=tc["question"],
            policy_documents=tc["policy_documents"],
        )

        print(f"Answer: {result.answer}")
        print(f"Policy Reference: {result.policy_reference}")


def test_create_ticket():
    lm = setup_lm(use_resolution=False)

    print("\n" + "=" * 70)
    print("TESTING: CreateTicket Signature")
    print("=" * 70)

    predictor = dspy.ChainOfThought(CreateTicket)
    result = predictor(
        customer_id="cust-001",
        booking_id="bk-001",
        conversation_summary="Tenant reported AC not working in room 302 and water leakage from bathroom ceiling.",
        customer_message="My AC is not working and there is water leaking from the ceiling!",
        resolution_assessment="Tenant has a valid maintenance complaint. AC repair and plumbing fix needed.",
        suggested_resolution="Schedule maintenance visit within 24 hours. Provide temporary fan if needed.",
    )

    print(f"Ticket Title: {result.ticket_title}")
    print(f"Ticket Description: {result.ticket_description}")
    print(f"Priority: {result.priority}")
    print(f"Category: {result.category}")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Test DSPy Signatures")
    parser.add_argument(
        "--signature",
        choices=[
            "intent",
            "catalog",
            "database",
            "policy",
            "ticket",
            "all",
        ],
        default="all",
        help="Which signature to test",
    )
    args = parser.parse_args()

    if not os.environ.get("OPENROUTER_API_KEY"):
        print("ERROR: OPENROUTER_API_KEY environment variable is required.")
        print("Set it with: export OPENROUTER_API_KEY=your-key-here")
        sys.exit(1)

    if args.signature in ("intent", "all"):
        test_intent_classification()

    if args.signature in ("catalog", "all"):
        test_catalog_answer()

    if args.signature in ("database", "all"):
        test_database_query()

    if args.signature in ("policy", "all"):
        test_policy_answer()

    if args.signature in ("ticket", "all"):
        test_create_ticket()
