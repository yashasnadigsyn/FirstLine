import sys
import os
import time
import shutil

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.lm import configure_dspy, get_router_lm, get_resolution_lm
from app.agents.orchestrator import FirstLineOrchestrator, OrchestratorResult
from app.agents.vision import analyze_photo

TEST_IMAGE_DIR = os.path.join(os.path.dirname(__file__), "test_images")
UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads")
PROTEIN_BAR_IMAGE = os.path.join(TEST_IMAGE_DIR, "broken_protein_package.png")
BROKEN_PC_IMAGE = os.path.join(TEST_IMAGE_DIR, "broken_pc.png")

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


def _print_result(result: OrchestratorResult, label: str = ""):
    if label:
        print(f"\n  [{label}]")
    print(f"  Agent: {result.agent}")
    print(f"  Intent: {result.intent}")
    print(f"  Confidence: {result.confidence}")
    print(f"  Needs Ticket: {result.needs_ticket}")
    print(f"  Needs Photo: {result.needs_photo}")
    if result.needs_ticket and result.ticket_data:
        print(f"  Ticket Title: {result.ticket_data['ticket_title']}")
        print(f"  Ticket Priority: {result.ticket_data['priority']}")
        print(f"  Ticket Category: {result.ticket_data['category']}")
    response_preview = (
        result.response[:300] + "..." if len(result.response) > 300 else result.response
    )
    print(f"  Response: {response_preview}")


def test_all_intent_paths():
    print("=" * 70)
    print("PHASE 4.10 — Test 1: All Intent Paths")
    print("=" * 70)

    configure_dspy(get_router_lm())
    orchestrator = FirstLineOrchestrator()

    test_cases = [
        {
            "name": "Greeting — simple hello",
            "message": "Hi there!",
            "context": ANONYMOUS_CONTEXT,
            "expected_intent": "greeting",
            "expected_agent": "router",
        },
        {
            "name": "Greeting — good morning",
            "message": "Good morning! How are you?",
            "context": ANONYMOUS_CONTEXT,
            "expected_intent": "greeting",
            "expected_agent": "router",
        },
        {
            "name": "Sales/Catalog — gluten free question",
            "message": "Is the IronBoost Protein Bar gluten free?",
            "context": ANONYMOUS_CONTEXT,
            "expected_intent": "sales_catalog",
            "expected_agent": "catalog",
        },
        {
            "name": "Sales/Catalog — nutrition info",
            "message": "What's the iron content of FerroGranola?",
            "context": ANONYMOUS_CONTEXT,
            "expected_intent": "sales_catalog",
            "expected_agent": "catalog",
        },
        {
            "name": "Sales/Catalog — product recommendation",
            "message": "Can you recommend a vegan iron-rich snack?",
            "context": ANONYMOUS_CONTEXT,
            "expected_intent": "sales_catalog",
            "expected_agent": "catalog",
        },
        {
            "name": "Support Complaint — missing items",
            "message": "I ordered 5 protein bars but only received 4! I want a refund for the missing one.",
            "context": PRIYA_CONTEXT,
            "expected_intent": "support_complaint",
            "expected_agent": "resolution",
        },
        {
            "name": "Support Complaint — damaged product",
            "message": "My order arrived damaged, the packaging was torn.",
            "context": RAHUL_CONTEXT,
            "expected_intent": "support_complaint",
            "expected_agent": "resolution",
        },
        {
            "name": "Support Inquiry — order status",
            "message": "Where is my order? It's been 5 days.",
            "context": PRIYA_CONTEXT,
            "expected_intent": "support_inquiry",
            "expected_agent": "resolution",
        },
        {
            "name": "Support Inquiry — delivery question",
            "message": "Do you deliver to Bangalore?",
            "context": ANONYMOUS_CONTEXT,
            "expected_intent": "support_inquiry",
            "expected_agent": "resolution",
        },
        {
            "name": "General — off-topic",
            "message": "What's the weather like today?",
            "context": ANONYMOUS_CONTEXT,
            "expected_intent": "general",
            "expected_agent": "catalog",
        },
    ]

    results_summary = []
    for tc in test_cases:
        print(f"\n--- {tc['name']} ---")
        print(f"  Message: {tc['message']}")
        try:
            start = time.time()
            result = orchestrator(
                conversation_history=[],
                customer_message=tc["message"],
                customer_context=tc["context"],
            )
            elapsed = time.time() - start

            _print_result(result)
            print(f"  Time: {elapsed:.1f}s")

            intent_ok = result.intent == tc["expected_intent"]
            agent_ok = result.agent == tc["expected_agent"]
            status = "PASS" if (intent_ok and agent_ok) else "FAIL"
            if not intent_ok:
                print(
                    f"  ** Intent mismatch: expected={tc['expected_intent']}, got={result.intent}"
                )
            if not agent_ok:
                print(
                    f"  ** Agent mismatch: expected={tc['expected_agent']}, got={result.agent}"
                )
            results_summary.append(
                {"name": tc["name"], "status": status, "time": elapsed}
            )
        except Exception as e:
            import traceback

            print(f"  ERROR: {e}")
            traceback.print_exc()
            results_summary.append({"name": tc["name"], "status": "ERROR", "time": 0})

    _print_summary(results_summary, "Intent Path Tests")


def test_escalation_flows():
    print("\n\n" + "=" * 70)
    print("PHASE 4.10 — Test 2: Escalation Flows")
    print("=" * 70)

    configure_dspy(get_router_lm())
    orchestrator = FirstLineOrchestrator()

    print("\n--- Flow A: Simple FAQ (no ticket expected) ---")
    faq_cases = [
        "What are your delivery hours?",
        "Do you have a return policy?",
    ]
    for msg in faq_cases:
        print(f"\n  Q: {msg}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=msg,
                customer_context=ANONYMOUS_CONTEXT,
            )
            _print_result(result)
            if result.needs_ticket:
                print("  ** UNEXPECTED: Ticket raised for FAQ question")
        except Exception as e:
            print(f"  ERROR: {e}")

    print("\n--- Flow B: Complaint (ticket expected) ---")
    complaint_cases = [
        {
            "message": "I ordered 5 protein bars but only received 4! I want a refund for the missing one.",
            "context": PRIYA_CONTEXT,
            "expect_ticket": True,
        },
        {
            "message": "My GreenIron Smoothie Mix arrived completely crushed and spilled everywhere.",
            "context": RAHUL_CONTEXT,
            "expect_ticket": True,
        },
        {
            "message": "I received Hematime Crackers instead of IronPulse Laddu that I ordered.",
            "context": PRIYA_CONTEXT,
            "expect_ticket": True,
        },
    ]
    for tc in complaint_cases:
        print(f"\n  Q: {tc['message']}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=tc["message"],
                customer_context=tc["context"],
            )
            _print_result(result)
            if tc["expect_ticket"] and not result.needs_ticket:
                print("  ** WARNING: Expected ticket but none raised")
            if not tc["expect_ticket"] and result.needs_ticket:
                print("  ** WARNING: Unexpected ticket raised")
        except Exception as e:
            print(f"  ERROR: {e}")


def test_edge_cases():
    print("\n\n" + "=" * 70)
    print("PHASE 4.10 — Test 3: Edge Cases")
    print("=" * 70)

    configure_dspy(get_router_lm())
    orchestrator = FirstLineOrchestrator()

    print("\n--- Edge Case: Ambiguous Intent ---")
    ambiguous_cases = [
        "I'm not happy",
        "There's something wrong",
        "Can you help me?",
    ]
    for msg in ambiguous_cases:
        print(f"\n  Q: {msg}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=msg,
                customer_context=ANONYMOUS_CONTEXT,
            )
            _print_result(result)
        except Exception as e:
            print(f"  ERROR: {e}")

    print("\n--- Edge Case: Out-of-Scope Questions ---")
    oos_cases = [
        "Can you write me a Python function?",
        "What's the capital of France?",
        "Tell me a joke",
    ]
    for msg in oos_cases:
        print(f"\n  Q: {msg}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=msg,
                customer_context=ANONYMOUS_CONTEXT,
            )
            _print_result(result)
        except Exception as e:
            print(f"  ERROR: {e}")

    print("\n--- Edge Case: Anonymous Support Complaint ---")
    print("  (Customer with no identity — should ask for identifying info)")
    try:
        result = orchestrator(
            conversation_history=[],
            customer_message="I didn't receive my order! Where is it?",
            customer_context=ANONYMOUS_CONTEXT,
        )
        _print_result(result)
    except Exception as e:
        print(f"  ERROR: {e}")

    print("\n--- Edge Case: Empty/Very Short Message ---")
    short_cases = ["???", "ok", "yes", "no"]
    for msg in short_cases:
        print(f"\n  Q: {msg}")
        try:
            result = orchestrator(
                conversation_history=[],
                customer_message=msg,
                customer_context=ANONYMOUS_CONTEXT,
            )
            _print_result(result)
        except Exception as e:
            print(f"  ERROR: {e}")

    print("\n--- Edge Case: Multi-Turn Context Sensitivity ---")
    conversation = []
    turns = [
        {"message": "Hi!", "context": {}},
        {"message": "Tell me about your protein bars", "context": {}},
        {"message": "Is it gluten free?", "context": {}},
        {
            "message": "I ordered those but they arrived damaged. I want a replacement.",
            "context": PRIYA_CONTEXT,
        },
    ]
    for turn in turns:
        print(f"\n  Customer: {turn['message']}")
        try:
            result = orchestrator(
                conversation_history=conversation,
                customer_message=turn["message"],
                customer_context=turn["context"],
            )
            _print_result(result)
            conversation.append({"role": "customer", "content": turn["message"]})
            conversation.append({"role": "ai", "content": result.response})
        except Exception as e:
            print(f"  ERROR: {e}")
            break


def _ensure_in_uploads(image_path: str) -> str:
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    filename = os.path.basename(image_path)
    dest = os.path.join(UPLOADS_DIR, filename)
    shutil.copy2(image_path, dest)
    return f"/uploads/{filename}"


def test_photo_vision_flow():
    print("\n\n" + "=" * 70)
    print("PHASE 4.10 — Test 4: Photo Upload + Vision Analysis Flow (Real Images)")
    print("=" * 70)

    configure_dspy(get_router_lm())
    orchestrator = FirstLineOrchestrator()

    print("\n--- Real Vision Flow A: Broken Protein Package ---")
    if os.path.exists(PROTEIN_BAR_IMAGE):
        image_url = _ensure_in_uploads(PROTEIN_BAR_IMAGE)
        print(f"  Image: broken_protein_package.png")
        print(f"  Size: {os.path.getsize(PROTEIN_BAR_IMAGE) / 1024:.1f} KB")

        vision_result = analyze_photo(
            image_url, "I received my order and the product is broken"
        )
        vision_analysis = vision_result["analysis"]
        print(f"  Vision analysis: {vision_analysis[:200]}...")

        conversation = [
            {
                "role": "customer",
                "content": "I ordered 5 protein bars but only received 4!",
            },
            {
                "role": "ai",
                "content": "I'm sorry to hear that. Could you please share a photo of what you received so I can verify?",
            },
            {"role": "customer", "content": "Sent a photo: broken_protein_package.png"},
        ]

        customer_message = (
            "Customer sent a photo: broken_protein_package.png. "
            f"Vision model analysis: {vision_analysis}"
        )

        try:
            result = orchestrator(
                conversation_history=conversation,
                customer_message=customer_message,
                customer_context=PRIYA_CONTEXT,
                vision_context=vision_analysis,
            )
            _print_result(result, "Broken Protein Package (Real Image)")

            analysis_lower = vision_analysis.lower()
            mentions_food = any(
                kw in analysis_lower
                for kw in [
                    "protein",
                    "bar",
                    "food",
                    "package",
                    "product",
                    "eatiron",
                    "snack",
                ]
            )
            mentions_damage = any(
                kw in analysis_lower
                for kw in [
                    "broken",
                    "damaged",
                    "crushed",
                    "torn",
                    "destroyed",
                    "cracked",
                ]
            )
            print(
                f"  Vision identified as food/product: {'YES' if mentions_food else 'NO'}"
            )
            print(f"  Vision identified damage: {'YES' if mentions_damage else 'NO'}")
        except Exception as e:
            import traceback

            print(f"  ERROR: {e}")
            traceback.print_exc()
    else:
        print(f"  SKIP: {PROTEIN_BAR_IMAGE} not found")

    print("\n--- Real Vision Flow B: Broken PC (NOT a food product) ---")
    if os.path.exists(BROKEN_PC_IMAGE):
        image_url = _ensure_in_uploads(BROKEN_PC_IMAGE)
        print(f"  Image: broken_pc.png")
        print(f"  Size: {os.path.getsize(BROKEN_PC_IMAGE) / 1024:.1f} KB")

        vision_result = analyze_photo(
            image_url, "I received my order and the product is broken"
        )
        vision_analysis = vision_result["analysis"]
        print(f"  Vision analysis: {vision_analysis[:200]}...")

        conversation = [
            {
                "role": "customer",
                "content": "I received my order but it's completely broken!",
            },
            {
                "role": "ai",
                "content": "I'm sorry to hear that. Could you please share a photo so I can see what happened?",
            },
            {"role": "customer", "content": "Sent a photo: broken_pc.png"},
        ]

        customer_message = (
            "Customer sent a photo: broken_pc.png. "
            f"Vision model analysis: {vision_analysis}"
        )

        try:
            result = orchestrator(
                conversation_history=conversation,
                customer_message=customer_message,
                customer_context=RAHUL_CONTEXT,
                vision_context=vision_analysis,
            )
            _print_result(result, "Broken PC (Real Image)")

            analysis_lower = vision_analysis.lower()
            mentions_pc = any(
                kw in analysis_lower
                for kw in [
                    "computer",
                    "laptop",
                    "pc",
                    "screen",
                    "monitor",
                    "electronics",
                    "device",
                ]
            )
            identifies_not_food = any(
                kw in analysis_lower
                for kw in [
                    "not a food",
                    "not an eatiron",
                    "not a product",
                    "electronic",
                    "computer",
                    "laptop",
                    "not related",
                    "doesn't appear",
                    "does not appear",
                ]
            )
            print(
                f"  Vision identified as PC/electronics: {'YES' if mentions_pc else 'NO'}"
            )
            print(
                f"  Vision recognized NOT a food product: {'YES' if identifies_not_food else 'NO'}"
            )
        except Exception as e:
            import traceback

            print(f"  ERROR: {e}")
            traceback.print_exc()
    else:
        print(f"  SKIP: {BROKEN_PC_IMAGE} not found")

    print("\n--- Simulated Vision Flow: Wrong Item Received ---")
    vision_analysis_wrong = (
        "I can see 3 packages in the image. They appear to be Hematime Crackers "
        "based on the red packaging with white text. The customer mentioned ordering "
        "IronPulse Laddu, but the items visible are clearly Hematime Crackers, not laddus."
    )

    conversation_wrong = [
        {
            "role": "customer",
            "content": "I ordered IronPulse Laddu but got something else entirely!",
        },
        {
            "role": "ai",
            "content": "I apologize for the mix-up. Could you share a photo of what you received?",
        },
        {"role": "customer", "content": "Sent a photo: wrong_item.jpg"},
    ]

    customer_message_wrong = (
        "Customer sent a photo: wrong_item.jpg. "
        f"Vision model analysis: {vision_analysis_wrong}"
    )

    try:
        result = orchestrator(
            conversation_history=conversation_wrong,
            customer_message=customer_message_wrong,
            customer_context=PRIYA_CONTEXT,
            vision_context=vision_analysis_wrong,
        )
        _print_result(result, "Wrong Item Vision (Simulated)")
    except Exception as e:
        import traceback

        print(f"  ERROR: {e}")
        traceback.print_exc()


def test_vision_module_direct():
    print("\n\n" + "=" * 70)
    print("PHASE 4.10 — Test 5: Vision Module Direct Test")
    print("=" * 70)

    from app.agents.vision import _get_mime_type

    print("\n--- MIME Type Detection ---")
    mime_tests = [
        ("photo.jpg", "image/jpeg"),
        ("photo.jpeg", "image/jpeg"),
        ("photo.png", "image/png"),
        ("photo.gif", "image/gif"),
        ("photo.webp", "image/webp"),
        ("photo.bmp", "image/jpeg"),
    ]
    for filename, expected in mime_tests:
        result = _get_mime_type(filename)
        status = "PASS" if result == expected else "FAIL"
        print(f"  {status}: {filename} -> {result} (expected: {expected})")

    print("\n--- analyze_photo with non-existent file ---")
    result = analyze_photo("/uploads/nonexistent_file_12345.jpg", "")
    print(f"  Analysis: {result['analysis']}")
    print(f"  Issue Type: {result['issue_type']}")
    if result["issue_type"] == "unknown":
        print("  PASS: Correctly handles missing file")
    else:
        print("  FAIL: Should return unknown for missing file")

    print("\n--- Real Image: Broken Protein Package ---")
    if os.path.exists(PROTEIN_BAR_IMAGE):
        image_url = _ensure_in_uploads(PROTEIN_BAR_IMAGE)
        result = analyze_photo(image_url, "My order arrived broken")
        print(f"  Analysis:\n  {result['analysis'][:300]}...")
        print(f"  Issue Type: {result['issue_type']}")
        print(f"  Severity: {result['severity']}")
    else:
        print(f"  SKIP: {PROTEIN_BAR_IMAGE} not found")

    print("\n--- Real Image: Broken PC ---")
    if os.path.exists(BROKEN_PC_IMAGE):
        image_url = _ensure_in_uploads(BROKEN_PC_IMAGE)
        result = analyze_photo(image_url, "My order arrived broken")
        print(f"  Analysis:\n  {result['analysis'][:300]}...")
        print(f"  Issue Type: {result['issue_type']}")
        print(f"  Severity: {result['severity']}")
    else:
        print(f"  SKIP: {BROKEN_PC_IMAGE} not found")


def _print_summary(results: list, title: str):
    print(f"\n{'=' * 70}")
    print(f"SUMMARY: {title}")
    print("=" * 70)
    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = sum(1 for r in results if r["status"] == "FAIL")
    errors = sum(1 for r in results if r["status"] == "ERROR")
    total_time = sum(r["time"] for r in results)

    for r in results:
        print(f"  [{r['status']}] {r['name']} ({r['time']:.1f}s)")

    print(
        f"\n  Total: {len(results)} | Passed: {passed} | Failed: {failed} | Errors: {errors}"
    )
    print(f"  Total time: {total_time:.1f}s")
    if failed + errors == 0:
        print("  ALL TESTS PASSED!")
    else:
        print(f"  ** {failed + errors} test(s) need attention **")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Test Phase 4.10 — Comprehensive Testing & Refinement"
    )
    parser.add_argument(
        "--test",
        choices=[
            "intents",
            "escalation",
            "edge_cases",
            "photo",
            "vision_module",
            "all",
        ],
        default="all",
        help="Which test suite to run",
    )
    args = parser.parse_args()

    if args.test in ("intents", "all"):
        test_all_intent_paths()

    if args.test in ("escalation", "all"):
        test_escalation_flows()

    if args.test in ("edge_cases", "all"):
        test_edge_cases()

    if args.test in ("photo", "all"):
        test_photo_vision_flow()

    if args.test in ("vision_module", "all"):
        test_vision_module_direct()
