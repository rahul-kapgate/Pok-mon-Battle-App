from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID


class PokemonOut(BaseModel):
    id: UUID
    name: str
    image: Optional[str] = None
    power: float
    life: float
    type_id: UUID | None = None
    pokemon_type: dict | None = None  # {"name": "fire"} from Supabase join


class PokemonUpdateIn(BaseModel):
    name: Optional[str] = None
    type_id: Optional[UUID] = None
    image: Optional[str] = None
    power: Optional[float] = Field(default=None, ge=10, le=100)
    life: Optional[float] = Field(default=None, ge=50, le=100)
