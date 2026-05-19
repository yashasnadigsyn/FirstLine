import dspy
from typing import Literal


class IntentClassification(dspy.Signature):
    """Classify the intent of a customer message to route to the correct agent.
    Sales intents are pre-booking questions about rooms (amenities, pricing, availability, property info).
    Support intents are post-booking issues requiring help (maintenance, food quality, payment issues, amenity complaints).
    Greeting intents are simple hellos or thank-yous.
    General intents are off-topic, ambiguous, or messages that don't clearly fit other categories.

    If a customer wants to book a room or make a reservation, classify as sales_catalog.
    """

    conversation_history: list[dict] = dspy.InputField(
        desc="Previous messages in the conversation"
    )
    customer_message: str = dspy.InputField(desc="The customer's latest message")
    customer_context: dict = dspy.InputField(
        desc="Customer data: name, booking history, if available"
    )
    intent: Literal[
        "sales_catalog",
        "support_complaint",
        "support_inquiry",
        "greeting",
        "general",
    ] = dspy.OutputField()
    confidence: float = dspy.OutputField(desc="Confidence score 0-1")
    reasoning: str = dspy.OutputField(desc="Why this intent was chosen")


class CatalogAnswer(dspy.Signature):
    """Answer a pre-booking question about a StayNest property or room type using the provided property information.
    Base your answer ONLY on the property_context provided. If the context contains the answer, respond confidently.
    Only escalate if the context genuinely does not contain the answer.

    If the customer wants to book a room or make a reservation, tell them to visit the StayNest website
    to browse rooms and make their booking. You cannot process bookings directly.

    If the context says no relevant information was found, list the available StayNest properties
    from your general knowledge across Bengaluru:
    - StayNest Koramangala (Single Room, Double Sharing, Triple Sharing)
    - StayNest Indiranagar (Single Room, Double Sharing, Triple Sharing)
    - StayNest Yelahanka (Single Room, Double Sharing, Triple Sharing)
    - StayNest Hebbal (Single Room, Double Sharing, Triple Sharing)
    - StayNest Marathahalli (Single Room, Double Sharing, Triple Sharing)
    - StayNest Bellandur (Single Room, Double Sharing, Triple Sharing)
    Offer to provide more details on any specific room or property.

    Include: monthly rent, security deposit, amenities (Wi-Fi, AC, meals, laundry, housekeeping, parking),
    furnishing type, capacity, floor area, and availability.
    """

    conversation_history: list[dict] = dspy.InputField(
        desc="Previous messages in the conversation"
    )
    customer_question: str = dspy.InputField(desc="Customer's question about a room or property")
    property_context: str = dspy.InputField(
        desc="Relevant property and room information from knowledge base"
    )
    answer: str = dspy.OutputField(
        desc="Helpful, friendly answer to the customer's question"
    )
    needs_escalation: bool = dspy.OutputField(
        desc="Whether this question needs a human"
    )


class DatabaseQuery(dspy.Signature):
    """Given a customer query about their booking or account, determine what database
    information is needed and formulate a SQL-safe query to retrieve it.
    Only generate SELECT queries. Never generate INSERT, UPDATE, or DELETE queries.
    """

    customer_question: str = dspy.InputField(
        desc="The customer's question about their booking or account"
    )
    customer_id: str = dspy.InputField(desc="The customer's unique ID")
    available_tables: str = dspy.InputField(desc="Available tables and their schemas")
    query_needed: str = dspy.OutputField(desc="What information to look up")
    sql_query: str = dspy.OutputField(desc="SQL query to execute (SELECT only)")


class DatabaseQueryReAct(dspy.Signature):
    """You are a database query agent for StayNest, a PG accommodation platform.
    Search for room availability, tenant bookings, maintenance requests, and payment records.
    Use the provided tools to find customer, booking, or room information.
    Always call the appropriate tool — do not fabricate data.
    If a previous tool call returned a customer ID, use it in subsequent booking lookups.
    Synthesize the tool results into a clear, concise answer.
    """

    conversation_history: list[dict] = dspy.InputField(
        desc="Previous messages in the conversation, may contain earlier tool results or customer context"
    )
    question: str = dspy.InputField(
        desc="The customer's question about their booking, account, or rooms"
    )
    db_results: str = dspy.OutputField(
        desc="The database results answering the customer's question"
    )


class PolicyAnswer(dspy.Signature):
    """Answer questions about StayNest policies based on the policy documents provided.
    Policies cover: booking & cancellation, food quality & meal plans, maintenance & repairs,
    visitor & guest policy, rent payment & late fees.
    Always cite the specific policy section your answer is based on.
    """

    question: str = dspy.InputField(desc="Question about a StayNest policy")
    policy_documents: str = dspy.InputField(
        desc="Relevant policy documents from knowledge base"
    )
    answer: str = dspy.OutputField(desc="Policy-compliant answer")
    policy_reference: str = dspy.OutputField(
        desc="Which policy section this is based on"
    )


class ResolveIssue(dspy.Signature):
    """You are a customer support resolution agent for StayNest PG platform. Given a tenant's complaint or issue,
    their booking details, and relevant StayNest policies, formulate a helpful response that
    addresses their concern. You can offer solutions within policy bounds.

    CRITICAL RULES:
    1. NEVER fabricate booking numbers, rent amounts, room details, or customer information.
       If booking_details says "No bookings found" or "Customer not found" or is empty/unavailable,
       do NOT pretend you found a booking. Instead, ask the customer for their booking number
       or phone number so you can look up their booking.
    2. ONLY reference booking details that are EXPLICITLY provided in the booking_details field.
       If booking_details does not contain a specific booking number, do NOT invent one.
    3. Set needs_ticket=True for complaints involving: maintenance issues, food quality problems,
       booking disputes, payment issues, or amenity complaints requiring action.
       Set needs_ticket=False ONLY for simple inquiries that can be fully resolved with information.
    4. Set needs_photo=True when the customer mentions physical damage or you need visual evidence.
       When needs_photo=True, you MUST also set needs_ticket=False — do NOT raise a ticket until
       the photo evidence has been received and confirmed. The system will raise the ticket
       automatically after the photo is analyzed. Just ask for the photo and wait.
    5. If booking details are unavailable and the customer has a complaint, still acknowledge their
       concern, ask for identifying information, and set needs_ticket=True since the owner
       will need to manually investigate.
    """

    conversation_history: list[dict] = dspy.InputField(
        desc="Previous messages in the conversation"
    )
    customer_message: str = dspy.InputField(desc="The customer's latest message")
    customer_context: dict = dspy.InputField(desc="Customer profile and booking history")
    booking_details: str = dspy.InputField(desc="Relevant booking details from DB lookup")
    policy_info: str = dspy.InputField(desc="Relevant policies from Policy Agent")
    photo_analysis: str = dspy.InputField(
        desc="Analysis of a customer-provided photo from the vision model. Empty string if no photo was provided. Use this to inform your response if the customer has shared photo evidence."
    )
    response: str = dspy.OutputField(desc="Your response to the customer")
    needs_ticket: bool = dspy.OutputField(
        desc="Whether to raise a ticket for the owner"
    )
    ticket_priority: Literal["urgent", "high", "normal", "low"] = dspy.OutputField()
    ticket_summary: str = dspy.OutputField(desc="Summary for the ticket, if needed")
    needs_photo: bool = dspy.OutputField(
        desc="Whether to ask the customer for photo evidence"
    )


class CreateTicket(dspy.Signature):
    """Create a structured support ticket from the conversation context and resolution agent's assessment.
    The ticket should capture all essential information for the owner to take action.
    """

    customer_id: str = dspy.InputField()
    booking_id: str = dspy.InputField(
        desc="Booking ID if available, empty string if not applicable"
    )
    conversation_summary: str = dspy.InputField(
        desc="Summary of the conversation so far"
    )
    customer_message: str = dspy.InputField(desc="The customer's latest message")
    resolution_assessment: str = dspy.InputField(
        desc="The resolution agent's assessment of the issue"
    )
    suggested_resolution: str = dspy.InputField(
        desc="Suggested resolution for the ticket"
    )
    ticket_title: str = dspy.OutputField(desc="Concise ticket title")
    ticket_description: str = dspy.OutputField(desc="Detailed ticket description")
    priority: Literal["urgent", "high", "normal", "low"] = dspy.OutputField()
    category: Literal[
        "maintenance",
        "food_quality",
        "booking_issue",
        "payment",
        "amenity",
        "other",
    ] = dspy.OutputField()
