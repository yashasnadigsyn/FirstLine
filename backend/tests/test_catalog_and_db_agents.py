import asyncio
import sys
import os
import json

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.lm import configure_dspy, get_router_lm
from app.agents.catalog import CatalogAgent
from app.agents.db_agent import DBAgent


def test_catalog_agent():
    print("=" * 60)
    print("Testing Catalog Agent + RAG")
    print("=" * 60)

    configure_dspy(get_router_lm())

    agent = CatalogAgent()

    questions = [
        "Do you have Wi-Fi in the rooms?",
        "What is the monthly rent for a single room in Koramangala?",
        "Are meals included in the rent?",
        "What amenities are available at StayNest Indiranagar?",
    ]

    for question in questions:
        print(f"\nQ: {question}")
        try:
            result = agent(
                conversation_history=[],
                customer_question=question,
                category=None,
            )
            print(f"A: {result.answer}")
            print(f"Needs escalation: {result.needs_escalation}")
            if result.context_documents:
                print(f"Retrieved {len(result.context_documents)} documents")
                for doc in result.context_documents:
                    print(f"  - [{doc['similarity']:.3f}] {doc['title']}")
        except Exception as e:
            print(f"Error: {e}")
        print("-" * 40)


def test_db_agent():
    print("\n" + "=" * 60)
    print("Testing DB Agent")
    print("=" * 60)

    configure_dspy(get_router_lm())

    agent = DBAgent()

    conversation_history = []

    queries = [
        "Look up the customer with phone number +919876543210",
        "Search for single rooms with Wi-Fi",
    ]

    for query in queries:
        print(f"\nQ: {query}")
        try:
            result = agent(
                question=query,
                conversation_history=conversation_history,
            )
            print(f"Result: {result.db_results}")
            conversation_history.append({"role": "user", "content": query})
            conversation_history.append(
                {"role": "assistant", "content": str(result.db_results)}
            )
        except Exception as e:
            print(f"Error: {e}")
        print("-" * 40)


def test_db_tools_directly():
    print("\n" + "=" * 60)
    print("Testing DB Tools Directly")
    print("=" * 60)

    from app.agents.db_tools import lookup_customer, lookup_booking, search_rooms

    print("\n1. lookup_customer('+919876543210'):")
    result = lookup_customer("+919876543210")
    print(result)

    print("\n2. search_rooms('single'):")
    result = search_rooms("single")
    print(result)

    print("\n3. search_rooms('wifi'):")
    result = search_rooms("wifi")
    print(result)


def test_rag_directly():
    print("\n" + "=" * 60)
    print("Testing RAG Retriever Directly")
    print("=" * 60)

    from app.rag.retriever import retrieve_context, format_context

    queries = [
        ("Do you have Wi-Fi in the rooms?", None),
        ("Do you have Wi-Fi in the rooms?", "faq"),
        ("What is the visitor policy?", "policy"),
        ("What are the room rents at Koramangala?", None),
    ]

    for query, category in queries:
        print(f"\nQuery: '{query}' (category={category})")
        try:
            docs = retrieve_context(
                query=query, category=category, limit=3, similarity_threshold=0.4
            )
            print(f"Found {len(docs)} documents:")
            for doc in docs:
                print(
                    f"  - [{doc['similarity']:.3f}] {doc['category']}: {doc['title']}"
                )
            formatted = format_context(docs)
            print(f"\nFormatted context (first 200 chars):")
            print(formatted[:200] + "..." if len(formatted) > 200 else formatted)
        except Exception as e:
            print(f"Error: {e}")
        print("-" * 40)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Test Phase 4.3 and 4.4 components")
    parser.add_argument(
        "--test",
        choices=["catalog", "db", "tools", "rag", "all"],
        default="all",
        help="Which component to test",
    )
    args = parser.parse_args()

    if args.test in ("rag", "all"):
        test_rag_directly()

    if args.test in ("tools", "all"):
        test_db_tools_directly()

    if args.test in ("catalog", "all"):
        test_catalog_agent()

    if args.test in ("db", "all"):
        test_db_agent()
