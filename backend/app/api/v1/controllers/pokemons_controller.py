from fastapi import APIRouter, HTTPException, Depends
from uuid import UUID

from app.db.supabase_client import get_supabase
from app.services.pokemons_service import PokemonsService
from app.schemas.pokemons import PokemonUpdateIn
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/pokemons", tags=["Pokemons"])


def get_service():
    sb = get_supabase()
    return PokemonsService(sb)


@router.get("")
def list_pokemons(service: PokemonsService = Depends(get_service)):
    data = service.list_pokemons()
    return ApiResponse(success=True, message="Pokemons fetched", data=data)


@router.patch("/{pokemon_id}")
def update_pokemon(pokemon_id: UUID, payload: PokemonUpdateIn, service: PokemonsService = Depends(get_service)):
    patch = payload.model_dump(exclude_unset=True)
    if not patch:
        raise HTTPException(400, "No fields provided")

    updated = service.update_pokemon(pokemon_id, patch)
    if not updated:
        raise HTTPException(404, "Pokemon not found")

    return ApiResponse(success=True, message="Pokemon updated", data=updated)
