from fastapi import APIRouter, Depends
from app.db.supabase_client import get_supabase
from app.services.battle_service import BattleService
from app.schemas.battle import BattleIn
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/battle", tags=["Battle"])


def get_service():
    return BattleService(get_supabase())


@router.post("")
def battle(payload: BattleIn, service: BattleService = Depends(get_service)):
    result = service.simulate(payload.team_a_id, payload.team_b_id)
    return ApiResponse(success=True, message="Battle simulated", data=result)
