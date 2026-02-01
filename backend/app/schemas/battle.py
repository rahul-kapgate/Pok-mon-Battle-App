from pydantic import BaseModel
from uuid import UUID


class BattleIn(BaseModel):
    team_a_id: UUID
    team_b_id: UUID
