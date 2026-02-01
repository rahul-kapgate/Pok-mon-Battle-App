from pydantic import BaseModel, Field
from uuid import UUID
from typing import List, Optional


class TeamCreateIn(BaseModel):
    user_id: Optional[UUID] = None   
    name: Optional[str] = None
    pokemon_ids: List[UUID] = Field(min_length=6, max_length=6)


class TeamSummaryOut(BaseModel):
    team_id: UUID
    user_id: UUID
    team_name: Optional[str] = None
    total_power: float


class TeamMemberOut(BaseModel):
    slot: int
    pokemon: dict  # pokemon object from supabase join


class TeamDetailOut(BaseModel):
    team_id: UUID
    total_power: float
    members: List[TeamMemberOut]
