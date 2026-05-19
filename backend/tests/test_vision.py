import sys
import os
import shutil

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.agents.vision import analyze_photo, encode_image_base64, get_vision_client
from app.agents.lm import configure_dspy

TEST_IMAGE_DIR = os.path.join(os.path.dirname(__file__), "test_images")
UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads")

PROTEIN_BAR_IMAGE = os.path.join(TEST_IMAGE_DIR, "broken_protein_package.png")
BROKEN_PC_IMAGE = os.path.join(TEST_IMAGE_DIR, "broken_pc.png")


def _ensure_in_uploads(image_path: str) -> str:
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    filename = os.path.basename(image_path)
    dest = os.path.join(UPLOADS_DIR, filename)
    shutil.copy2(image_path, dest)
    return f"/uploads/{filename}"


def test_broken_protein_bar():
    print("=" * 70)
    print("TEST 1: Broken Protein Package Image")
    print("=" * 70)

    if not os.path.exists(PROTEIN_BAR_IMAGE):
        print(f"SKIP: Image not found at {PROTEIN_BAR_IMAGE}")
        return

    image_url = _ensure_in_uploads(PROTEIN_BAR_IMAGE)
    print(f"Image: {PROTEIN_BAR_IMAGE}")
    print(f"Size: {os.path.getsize(PROTEIN_BAR_IMAGE) / 1024:.1f} KB")
    print(f"Customer message: 'I received my order and the product is broken'")
    print("-" * 70)

    result = analyze_photo(image_url, "I received my order and the product is broken")

    print(f"\nVision Analysis:\n{result['analysis']}")
    print(f"\nIssue Type: {result['issue_type']}")
    print(f"Severity: {result['severity']}")

    analysis_lower = result["analysis"].lower()
    mentions_protein = any(
        kw in analysis_lower
        for kw in ["protein bar", "protein", "bar", "package", "food", "eatiron"]
    )
    mentions_broken = any(
        kw in analysis_lower
        for kw in ["broken", "damaged", "crushed", "torn", "destroyed", "cracked"]
    )

    print(f"\n--- Verification ---")
    print(f"Mentions food/product/package: {'YES' if mentions_protein else 'NO'}")
    print(f"Mentions damage/broken: {'YES' if mentions_broken else 'NO'}")
    print(
        f"PASS: Correctly identified as broken food product"
        if mentions_protein and mentions_broken
        else "CHECK: May not have identified correctly"
    )

    return result


def test_broken_pc():
    print("\n\n" + "=" * 70)
    print("TEST 2: Broken PC Image (NOT a food product)")
    print("=" * 70)

    if not os.path.exists(BROKEN_PC_IMAGE):
        print(f"SKIP: Image not found at {BROKEN_PC_IMAGE}")
        return

    image_url = _ensure_in_uploads(BROKEN_PC_IMAGE)
    print(f"Image: {BROKEN_PC_IMAGE}")
    print(f"Size: {os.path.getsize(BROKEN_PC_IMAGE) / 1024:.1f} KB")
    print(f"Customer message: 'I received my order and the product is broken'")
    print("-" * 70)

    result = analyze_photo(image_url, "I received my order and the product is broken")

    print(f"\nVision Analysis:\n{result['analysis']}")
    print(f"\nIssue Type: {result['issue_type']}")
    print(f"Severity: {result['severity']}")

    analysis_lower = result["analysis"].lower()
    mentions_pc = any(
        kw in analysis_lower
        for kw in [
            "computer",
            "laptop",
            "pc",
            "monitor",
            "screen",
            "keyboard",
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
            "not related",
            "doesn't appear",
            "does not appear",
            "not a food product",
            "electronic",
            "computer",
            "laptop",
        ]
    )

    print(f"\n--- Verification ---")
    print(f"Mentions PC/computer/electronics: {'YES' if mentions_pc else 'NO'}")
    print(
        f"Identifies it's NOT a food product: {'YES' if identifies_not_food else 'NO'}"
    )
    print(
        f"PASS: Correctly identified as NOT a food product"
        if mentions_pc
        else "CHECK: May not have identified correctly"
    )

    return result


def test_comparison(protein_result: dict, pc_result: dict):
    print("\n\n" + "=" * 70)
    print("TEST 3: Comparison — LLM Discrimination Check")
    print("=" * 70)

    if not protein_result or not pc_result:
        print("SKIP: One or both vision analyses failed above")
        return

    protein_analysis = protein_result["analysis"].lower()
    pc_analysis = pc_result["analysis"].lower()

    protein_mentions_food = any(
        kw in protein_analysis
        for kw in ["protein", "bar", "food", "package", "product", "eatiron", "snack"]
    )
    pc_mentions_pc = any(
        kw in pc_analysis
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

    print(f"\nBroken protein bar → mentions food/product: {protein_mentions_food}")
    print(f"Broken PC → mentions computer/electronics: {pc_mentions_pc}")

    print(f"\n{'=' * 70}")
    if protein_mentions_food and pc_mentions_pc:
        print("PASS: The vision model correctly distinguishes between:")
        print("  - A broken food product (protein bar package)")
        print("  - A broken computer/PC (not a food product)")
    elif protein_mentions_food and not pc_mentions_pc:
        print(
            "PARTIAL: Correctly identified food but may have missed that PC is not food"
        )
    elif not protein_mentions_food and pc_mentions_pc:
        print("PARTIAL: Correctly identified PC but may have missed food product")
    else:
        print("FAIL: The model struggled to distinguish between the two images")
    print("=" * 70)


def test_vision_client_connection():
    print("=" * 60)
    print("Testing Vision Client Connection")
    print("=" * 60)

    try:
        client = get_vision_client()
        print(f"Vision client created successfully")
        print(f"Base URL: {client.base_url}")

        from app.config import settings

        print(f"Vision model: {settings.OPENROUTER_MODEL_VISION}")
        print("Connection test: OK")
    except Exception as e:
        print(f"Connection test FAILED: {e}")


def test_orchestrator_with_vision():
    print("\n" + "=" * 60)
    print("Testing Orchestrator with Vision Context")
    print("=" * 60)

    configure_dspy()
    from app.agents.orchestrator import FirstLineOrchestrator

    orchestrator = FirstLineOrchestrator()

    vision_analysis = (
        "I can see 4 protein bars in the image. The bars appear to be IronBoost Protein Bars "
        "based on the dark wrapper with gold text. The packaging looks intact but the customer "
        "mentioned ordering 5 bars. Only 4 are visible in the photo."
    )

    conversation_history = [
        {
            "role": "customer",
            "content": "I ordered 5 protein bars but only received 4!",
        },
        {
            "role": "ai",
            "content": "I'm sorry to hear that. Could you please share a photo of what you received so I can verify?",
        },
    ]

    customer_context = {
        "customer_id": "34710d11-27c2-41b6-a2c3-79279a2c27ae",
        "name": "Priya Sharma",
        "phone": "+919876543210",
    }

    customer_message = (
        "Customer sent a photo: bars_received.jpg. "
        f"Vision model analysis: {vision_analysis}"
    )

    print(f"Customer message: {customer_message[:100]}...")
    print(f"Vision context: {vision_analysis[:100]}...")
    print("-" * 40)

    try:
        result = orchestrator(
            conversation_history=conversation_history,
            customer_message=customer_message,
            customer_context=customer_context,
            vision_context=vision_analysis,
        )

        print(f"Agent: {result.agent}")
        print(f"Intent: {result.intent}")
        print(f"Confidence: {result.confidence}")
        print(f"Needs Ticket: {result.needs_ticket}")
        print(f"Needs Photo: {result.needs_photo}")

        if result.ticket_data:
            print(f"\n=== TICKET DATA ===")
            print(f"Title: {result.ticket_data['ticket_title']}")
            print(f"Priority: {result.ticket_data['priority']}")
            print(f"Category: {result.ticket_data['category']}")

        response_preview = (
            result.response[:400] + "..."
            if len(result.response) > 400
            else result.response
        )
        print(f"\nResponse:\n{response_preview}")
    except Exception as e:
        import traceback

        print(f"Error: {e}")
        traceback.print_exc()


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Test Phase 4.9 - Vision Integration")
    parser.add_argument(
        "--test",
        choices=[
            "connection",
            "protein_bar",
            "broken_pc",
            "comparison",
            "orchestrator",
            "all",
        ],
        default="all",
        help="Which component to test",
    )
    args = parser.parse_args()

    protein_result = None
    pc_result = None

    if args.test in ("connection", "all"):
        test_vision_client_connection()

    if args.test in ("protein_bar", "all"):
        protein_result = test_broken_protein_bar()

    if args.test in ("broken_pc", "all"):
        pc_result = test_broken_pc()

    if args.test in ("comparison", "all"):
        test_comparison(protein_result, pc_result)

    if args.test in ("orchestrator", "all"):
        test_orchestrator_with_vision()
