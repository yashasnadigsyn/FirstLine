import os
import sys
import dspy

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.lm import configure_dspy, get_router_lm
from app.agents.router import RouterAgent


def test_router_agent():
    if not os.environ.get("OPENROUTER_API_KEY"):
        print("ERROR: OPENROUTER_API_KEY environment variable is required.")
        print("Set it with: export OPENROUTER_API_KEY=your-key-here")
        sys.exit(1)

    lm = get_router_lm()
    configure_dspy(lm)

    router = RouterAgent()

    test_cases = [
        {
            "message": "Hi there!",
            "history": [],
            "context": {},
            "expected_intent": "greeting",
            "description": "Simple greeting",
        },
        {
            "message": "Hello, thanks!",
            "history": [],
            "context": {},
            "expected_intent": "greeting",
            "description": "Thank-you greeting",
        },
        {
            "message": "Is the IronBoost Protein Bar gluten free?",
            "history": [],
            "context": {},
            "expected_intent": "sales_catalog",
            "description": "Product question - allergen",
        },
        {
            "message": "What's the iron content of FerroGranola?",
            "history": [],
            "context": {},
            "expected_intent": "sales_catalog",
            "description": "Product question - nutrition",
        },
        {
            "message": "How much does the GreenIron Smoothie Mix cost?",
            "history": [],
            "context": {},
            "expected_intent": "sales_catalog",
            "description": "Product question - price",
        },
        {
            "message": "I ordered 5 protein bars but only received 4! I want a refund.",
            "history": [],
            "context": {"customer_id": "123", "name": "Rahul"},
            "expected_intent": "support_complaint",
            "description": "Missing item complaint",
        },
        {
            "message": "My order arrived damaged, the packaging was torn.",
            "history": [],
            "context": {},
            "expected_intent": "support_complaint",
            "description": "Damaged product complaint",
        },
        {
            "message": "What's your return policy?",
            "history": [],
            "context": {},
            "expected_intent": "support_inquiry",
            "description": "Policy inquiry",
        },
        {
            "message": "Do you deliver to Bangalore?",
            "history": [],
            "context": {},
            "expected_intent": "support_inquiry",
            "description": "Delivery inquiry",
        },
        {
            "message": "What's the weather like?",
            "history": [],
            "context": {},
            "expected_intent": "general",
            "description": "Off-topic question",
        },
        {
            "message": "Can you help me with something?",
            "history": [],
            "context": {},
            "expected_intent": "general",
            "description": "Vague request",
        },
        {
            "message": "I'd like to know more about your products",
            "history": [
                {"role": "customer", "content": "Hi"},
                {"role": "ai", "content": "Hello! How can I help?"},
            ],
            "context": {},
            "expected_intent": "sales_catalog",
            "description": "Follow-up catalog inquiry",
        },
    ]

    print("\n" + "=" * 70)
    print("TESTING: RouterAgent with ChainOfThought(IntentClassification)")
    print("=" * 70)

    correct = 0
    total = len(test_cases)

    for i, tc in enumerate(test_cases):
        print(f"\n--- Test Case {i + 1}: {tc['description']} ---")
        print(f"Message: {tc['message']}")

        result = router(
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
        if match:
            correct += 1
        print(f"Expected: {tc['expected_intent']} | {'PASS' if match else 'FAIL'}")

    print("\n" + "=" * 70)
    print(f"RESULTS: {correct}/{total} correct ({correct / total * 100:.1f}%)")
    print("=" * 70)


if __name__ == "__main__":
    test_router_agent()
