from app.schemas.customer import CustomerCreate, CustomerResponse, CustomerLogin
from app.schemas.room import RoomTypeCreate, RoomTypeResponse, RoomTypeUpdate
from app.schemas.booking import BookingCreate, BookingResponse, BookingDetailResponse
from app.schemas.chat import (
    ChatSessionCreate,
    ChatSessionResponse,
    ChatSessionDetailResponse,
    ChatSessionListResponse,
    MessageCreate,
    MessageResponse,
)
from app.schemas.ticket import TicketCreate, TicketResponse, TicketUpdate
from app.schemas.knowledge import (
    KnowledgeBaseCreate,
    KnowledgeBaseResponse,
    KnowledgeBaseUpdate,
)
from app.schemas.analytics import DashboardStatsResponse, RecentMessage
