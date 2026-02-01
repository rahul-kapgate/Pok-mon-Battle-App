from supabase import Client
from uuid import UUID
from app.utils.supabase_utils import unwrap


class TeamsService:
    def __init__(self, sb: Client):
        self.sb = sb

    def create_team_via_rpc(self, user_id: UUID, team_name: str | None, pokemon_ids: list[UUID]):
        resp = self.sb.rpc(
            "insert_team_of_6",
            {
                "p_user_id": str(user_id),
                "p_team_name": team_name,
                "p_pokemon_ids": [str(x) for x in pokemon_ids],
            },
        ).execute()
        return unwrap(resp)

    def list_teams_ordered_by_power(self):
        resp = self.sb.rpc("list_teams_ordered_by_power").execute()
        return unwrap(resp)

    def get_team_members(self, team_id: UUID):
        resp = (
            self.sb.table("team_member")
            .select("slot,pokemon:pokemon_id(id,name,image,power,life,type_id,pokemon_type(name))")
            .eq("team_id", str(team_id))
            .order("slot", desc=False)
            .execute()
        )
        return unwrap(resp)
