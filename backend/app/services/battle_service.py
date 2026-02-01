import time
from typing import Dict, Tuple, Any
from supabase import Client
from uuid import UUID
from fastapi import HTTPException

from app.utils.supabase_utils import unwrap
from app.core.config import settings


class BattleService:
    def __init__(self, sb: Client):
        self.sb = sb
        self._weakness_cache: Dict[Tuple[str, str], float] = {}
        self._weakness_cache_at: float = 0.0

    def _get_weakness_map(self) -> Dict[Tuple[str, str], float]:
        now = time.time()
        if self._weakness_cache and (now - self._weakness_cache_at) < settings.WEAKNESS_CACHE_TTL_SECONDS:
            return self._weakness_cache

        resp = (
            self.sb.table("weakness")
            .select("factor,attacker:type1_id(name),defender:type2_id(name)")
            .execute()
        )
        rows = unwrap(resp)

        m: Dict[Tuple[str, str], float] = {}
        for r in rows:
            a = r["attacker"]["name"]
            d = r["defender"]["name"]
            m[(a, d)] = float(r["factor"])

        self._weakness_cache = m
        self._weakness_cache_at = now
        return m

    def _load_team(self, team_id: UUID):
        resp = (
            self.sb.table("team_member")
            .select("slot,pokemon:pokemon_id(id,name,power,life,pokemon_type(name))")
            .eq("team_id", str(team_id))
            .order("slot", desc=False)
            .execute()
        )
        members = unwrap(resp)
        if len(members) != 6:
            raise HTTPException(400, f"Team {team_id} must have exactly 6 members")
        return members

    def simulate(self, team_a_id: UUID, team_b_id: UUID) -> Dict[str, Any]:
        team_a = self._load_team(team_a_id)
        team_b = self._load_team(team_b_id)
        weakness = self._get_weakness_map()

        # Build fighters (copy so we can mutate life)
        A = []
        B = []

        for m in team_a:
            p = m["pokemon"]
            A.append({
                "name": p["name"],
                "type": p["pokemon_type"]["name"],
                "power": float(p["power"]),
                "life": float(p["life"]),
            })

        for m in team_b:
            p = m["pokemon"]
            B.append({
                "name": p["name"],
                "type": p["pokemon_type"]["name"],
                "power": float(p["power"]),
                "life": float(p["life"]),
            })

        def factor(attacker: str, defender: str) -> float:
            return weakness.get((attacker, defender), 1.0)

        ia = 0
        ib = 0
        rounds = []
        r = 0

        while ia < 6 and ib < 6:
            r += 1
            a = A[ia]
            b = B[ib]

            a_start, b_start = a["life"], b["life"]

            dmg_to_b = a["power"] * factor(a["type"], b["type"])
            dmg_to_a = b["power"] * factor(b["type"], a["type"])

            a["life"] = max(0.0, a["life"] - dmg_to_a)
            b["life"] = max(0.0, b["life"] - dmg_to_b)

            a_ko = a["life"] <= 0
            b_ko = b["life"] <= 0

            rounds.append({
                "round": r,
                "team_a": {
                    "slot": ia + 1, "name": a["name"], "type": a["type"],
                    "power": a["power"], "life_before": a_start,
                    "damage_taken": dmg_to_a, "life_after": a["life"], "ko": a_ko
                },
                "team_b": {
                    "slot": ib + 1, "name": b["name"], "type": b["type"],
                    "power": b["power"], "life_before": b_start,
                    "damage_taken": dmg_to_b, "life_after": b["life"], "ko": b_ko
                },
            })

            if a_ko:
                ia += 1
            if b_ko:
                ib += 1

        winner = "A" if ia < 6 and ib >= 6 else ("B" if ib < 6 and ia >= 6 else "DRAW")
        return {"winner": winner, "rounds": rounds}
