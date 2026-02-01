from fastapi import APIRouter, HTTPException, Depends
from uuid import UUID

from app.db.supabase_client import get_supabase
from app.services.teams_service import TeamsService
from app.schemas.teams import TeamCreateIn
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/teams", tags=["Teams"])


def get_service():
    return TeamsService(get_supabase())


from uuid import uuid4

@router.post("")
def create_team(payload: TeamCreateIn, service: TeamsService = Depends(get_service)):
    if len(payload.pokemon_ids) != 6:
        raise HTTPException(400, "Team must contain exactly 6 pokemons")

    user_id = payload.user_id or uuid4()  # ✅ auto-generate here

    team_id = service.create_team_via_rpc(user_id, payload.name, payload.pokemon_ids)

    return ApiResponse(
        success=True,
        message="Team created",
        data={"team_id": team_id, "user_id": str(user_id)}
    )


@router.get("")
def list_teams(service: TeamsService = Depends(get_service)):
    data = service.list_teams_ordered_by_power()
    return ApiResponse(success=True, message="Teams fetched", data=data)


@router.get("/{team_id}")
def team_detail(team_id: UUID, service: TeamsService = Depends(get_service)):
    members = service.get_team_members(team_id)
    if not members:
        raise HTTPException(404, "Team not found")

    total_power = sum(float(m["pokemon"]["power"]) for m in members)
    return ApiResponse(
        success=True,
        message="Team detail fetched",
        data={"team_id": str(team_id), "total_power": total_power, "members": members},
    )
