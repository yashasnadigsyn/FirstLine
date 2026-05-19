import base64
import os

from openai import OpenAI

from app.config import settings

_vision_client = None

VISION_ANALYSIS_PROMPT = """You are analyzing a photo sent by a StayNest tenant.
Identify:
- Maintenance issues (leakage, broken fixtures, electrical problems)
- Cleanliness issues (room condition, hygiene)
- Amenity problems (AC not working, Wi-Fi router issues)
- Food quality issues (if photo of meal)

Properties: StayNest Koramangala, StayNest Indiranagar, StayNest Yelahanka, StayNest Hebbal, StayNest Marathahalli, StayNest Bellandur
Do not diagnose medical conditions or identify people.

Look at this image carefully and describe:
1. What do you see? Identify the room area, amenity, or item if possible.
2. Is there any visible damage to fixtures, furniture, or appliances?
3. Are there cleanliness or hygiene issues?
4. Is there an amenity problem (AC, Wi-Fi, plumbing, electrical)?
5. If it's a meal photo, describe the food quality, portion, and presentation.
6. What is the overall condition of what's shown?

Be specific and factual. Only describe what you can actually see in the image."""


def get_vision_client() -> OpenAI:
    global _vision_client
    if _vision_client is None:
        _vision_client = OpenAI(
            base_url=settings.OPENROUTER_BASE_URL,
            api_key=settings.OPENROUTER_API_KEY,
        )
    return _vision_client


def encode_image_base64(image_path: str) -> str:
    with open(image_path, "rb") as f:
        return base64.b64encode(f.read()).decode("utf-8")


def _get_mime_type(filename: str) -> str:
    ext = os.path.splitext(filename)[1].lower()
    mime_types = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".gif": "image/gif",
        ".webp": "image/webp",
    }
    return mime_types.get(ext, "image/jpeg")


def analyze_photo(image_url: str, customer_message: str = "") -> dict:
    """
    Analyze a tenant's complaint photo using the vision model.

    Args:
        image_url: The URL of the uploaded image (e.g., /uploads/abc123.jpg)
        customer_message: Optional message from the customer describing the issue

    Returns:
        dict with keys: analysis (str), issue_type (str), severity (str)
    """
    filename = image_url.replace("/uploads/", "")
    image_path = os.path.join(settings.UPLOAD_DIR, filename)

    if not os.path.exists(image_path):
        return {
            "analysis": "Image file not found for analysis.",
            "issue_type": "unknown",
            "severity": "unknown",
        }

    base64_image = encode_image_base64(image_path)
    mime_type = _get_mime_type(filename)
    client = get_vision_client()

    prompt = VISION_ANALYSIS_PROMPT
    if customer_message:
        prompt += f"\n\nCustomer's complaint: {customer_message}"

    try:
        response = client.chat.completions.create(
            model=settings.OPENROUTER_MODEL_VISION,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{mime_type};base64,{base64_image}"
                            },
                        },
                    ],
                }
            ],
            max_tokens=500,
        )

        analysis_text = response.choices[0].message.content

        return {
            "analysis": analysis_text,
            "issue_type": "identified",
            "severity": "medium",
        }
    except Exception as e:
        return {
            "analysis": f"Vision analysis could not be completed: {str(e)}",
            "issue_type": "unknown",
            "severity": "unknown",
        }
