from typing import AsyncGenerator
import asyncio


GREETING_RESPONSE = (
    "Hello! I'm FirstLine, your StayNest assistant. I can help you with:\n\n"
    "\u2022 Room availability, amenities, pricing, and property details\n"
    "\u2022 Booking inquiries (check-in, check-out, rent, deposits)\n"
    "\u2022 Maintenance requests and amenity issues\n\n"
    "How can I help you today?"
)

CATALOG_RESPONSE = (
    "That's a great question! Let me check our room catalog for you.\n\n"
    "Our StayNest properties offer comfortable PG living in Bengaluru with fully furnished rooms, "
    "home-style meals, high-speed Wi-Fi, and daily housekeeping. "
    "I'd be happy to help you find specific room details, pricing, or amenity information.\n\n"
    "Could you tell me which property or room type you're interested in? We have six properties across Bengaluru: "
    "StayNest Koramangala, StayNest Indiranagar, StayNest Yelahanka, StayNest Hebbal, "
    "StayNest Marathahalli, and StayNest Bellandur. Each offers Single, Double Sharing, and Triple Sharing rooms."
)

SUPPORT_RESPONSE = (
    "I understand your concern and I'm here to help!\n\n"
    "Could you please provide more details about the issue? For example:\n"
    "\u2022 Your booking number\n"
    "\u2022 What went wrong\n"
    "\u2022 Any photos of the issue\n\n"
    "This will help me assist you faster. If this requires the owner's attention, "
    "I can escalate it right away."
)

DEFAULT_RESPONSE = (
    "Thanks for your message! I'm here to assist you with anything related to "
    "StayNest.\n\n"
    "I can help with:\n"
    "\u2022 Room information and recommendations\n"
    "\u2022 Booking status and details\n"
    "\u2022 Maintenance, food quality, and amenity issues\n"
    "\u2022 Rent payment and deposit questions\n"
    "\u2022 Any other questions\n\n"
    "What would you like to know?"
)

GREETING_WORDS = {
    "hi",
    "hello",
    "hey",
    "good morning",
    "good afternoon",
    "good evening",
    "howdy",
    "what's up",
    "sup",
    "greetings",
}

SUPPORT_KEYWORDS = {
    "booking",
    "maintenance",
    "repair",
    "cleaning",
    "food",
    "meal",
    "rent",
    "payment",
    "check-in",
    "check-out",
    "deposit",
    "wifi",
    "laundry",
    "ac",
    "housekeeping",
    "complaint",
    "problem",
    "issue",
    "broken",
    "not working",
    "leak",
    "dirty",
}

CATALOG_KEYWORDS = {
    "room",
    "property",
    "rent",
    "deposit",
    "amenities",
    "wifi",
    "ac",
    "furnished",
    "single",
    "double",
    "shared",
    "studio",
    "koramangala",
    "indiranagar",
    "yelahanka",
    "hebbal",
    "marathahalli",
    "bellandur",
    "meals",
    "laundry",
    "parking",
    "housekeeping",
    "price",
    "available",
    "capacity",
    "floor area",
    "sqft",
    "what is",
    "how much",
    "tell me about",
}


def classify_intent(message: str) -> str:
    message_lower = message.lower().strip()

    if any(message_lower.startswith(w) or message_lower == w for w in GREETING_WORDS):
        if len(message_lower.split()) <= 6:
            return "greeting"

    if any(kw in message_lower for kw in SUPPORT_KEYWORDS):
        return "support"

    if any(kw in message_lower for kw in CATALOG_KEYWORDS):
        return "catalog"

    return "default"


def get_mock_response(message: str) -> dict:
    intent = classify_intent(message)

    responses = {
        "greeting": {
            "response": GREETING_RESPONSE,
            "agent": "router",
            "intent": "greeting",
            "confidence": 0.95,
        },
        "catalog": {
            "response": CATALOG_RESPONSE,
            "agent": "catalog",
            "intent": "sales_catalog",
            "confidence": 0.88,
        },
        "support": {
            "response": SUPPORT_RESPONSE,
            "agent": "resolution",
            "intent": "support_complaint",
            "confidence": 0.85,
        },
        "default": {
            "response": DEFAULT_RESPONSE,
            "agent": "router",
            "intent": "general",
            "confidence": 0.70,
        },
    }

    return responses.get(intent, responses["default"])


async def stream_response(text: str, delay: float = 0.03) -> AsyncGenerator[str, None]:
    words = text.split(" ")
    for i, word in enumerate(words):
        if i == 0:
            yield word
        else:
            yield " " + word
        await asyncio.sleep(delay)
