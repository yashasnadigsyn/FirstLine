import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.lm import configure_dspy, get_router_lm, get_resolution_lm
from app.agents.policy import PolicyAgent


def test_policy_rag():
    print("=" * 60)
    print("Testing Policy RAG Retrieval")
    print("=" * 60)

    from app.rag.retriever import retrieve_context, format_context

    questions = [
        ("What is the refund policy?", "policy"),
        ("Do you deliver to my area?", "policy"),
        ("What happens if my order arrives damaged?", "policy"),
        ("Can I return a product?", "policy"),
        ("How long do I have to report a missing item?", "policy"),
    ]

    for question, category in questions:
        print(f"\nQuery: '{question}' (category={category})")
        try:
            docs = retrieve_context(
                query=question,
                category=category,
                limit=3,
                similarity_threshold=0.4,
            )
            print(f"Found {len(docs)} documents:")
            for doc in docs:
                print(f"  - [{doc['similarity']:.3f}] {doc['title']}")
        except Exception as e:
            print(f"Error: {e}")
        print("-" * 40)


def test_policy_agent():
    print("\n" + "=" * 60)
    print("Testing Policy Agent")
    print("=" * 60)

    configure_dspy(get_router_lm())

    agent = PolicyAgent()

    questions = [
        "What is the refund policy?",
        "Do you deliver to Bangalore?",
        "I received a damaged product, what should I do?",
        "Can I get a replacement for a missing item?",
        "What are your return conditions?",
    ]

    for question in questions:
        print(f"\nQ: {question}")
        try:
            result = agent(question=question)
            print(f"A: {result.answer}")
            print(f"Policy reference: {result.policy_reference}")
            if result.context_documents:
                print(f"Retrieved {len(result.context_documents)} documents")
                for doc in result.context_documents:
                    print(f"  - [{doc['similarity']:.3f}] {doc['title']}")
        except Exception as e:
            print(f"Error: {e}")
        print("-" * 40)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Test Phase 4.5 - Policy Agent + RAG")
    parser.add_argument(
        "--test",
        choices=["rag", "agent", "all"],
        default="all",
        help="Which component to test",
    )
    args = parser.parse_args()

    if args.test in ("rag", "all"):
        test_policy_rag()

    if args.test in ("agent", "all"):
        test_policy_agent()
