from pydantic import BaseModel, ConfigDict, Field
from typing import Optional
from uuid import UUID
from datetime import datetime


class KnowledgeBaseBase(BaseModel):
    category: str
    title: str
    content: str
    metadata: Optional[dict] = None


class KnowledgeBaseCreate(KnowledgeBaseBase):
    pass


class KnowledgeBaseUpdate(KnowledgeBaseBase):
    pass


class KnowledgeBaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    category: str
    title: str
    content: str
    metadata: Optional[dict] = Field(default=None, validation_alias="kb_metadata")
    created_at: datetime
