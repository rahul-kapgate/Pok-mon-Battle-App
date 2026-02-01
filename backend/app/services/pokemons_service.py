from supabase import Client
from uuid import UUID
from app.utils.supabase_utils import unwrap


class PokemonsService:
    def __init__(self, sb: Client):
        self.sb = sb

    def list_pokemons(self):
        resp = (
            self.sb.table("pokemon")
            .select("id,name,image,power,life,type_id,pokemon_type(name)")
            .order("name", desc=False)
            .execute()
        )
        return unwrap(resp)

    def update_pokemon(self, pokemon_id: UUID, patch: dict):
        resp = (
            self.sb.table("pokemon")
            .update(patch)
            .eq("id", str(pokemon_id))
            .select("id,name,image,power,life,type_id,pokemon_type(name)")
            .execute()
        )
        data = unwrap(resp)
        return data[0] if data else None
