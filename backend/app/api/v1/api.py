from fastapi import APIRouter

from app.api.v1.controllers.pokemons_controller import router as pokemons_router
from app.api.v1.controllers.teams_controller import router as teams_router
from app.api.v1.controllers.battle_controller import router as battle_router

api_router = APIRouter()
api_router.include_router(pokemons_router)
api_router.include_router(teams_router)
api_router.include_router(battle_router)
