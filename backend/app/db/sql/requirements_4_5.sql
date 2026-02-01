
CREATE OR REPLACE VIEW v_team_total_power AS
SELECT
  t.id AS team_id,
  COALESCE(t.name, 'Untitled Team') AS team_name,
  COALESCE(SUM(p.power), 0)::FLOAT AS total_power
FROM teams t
LEFT JOIN team_members tm ON tm.team_id = t.id
LEFT JOIN pokemons p ON p.id = tm.pokemon_id
GROUP BY t.id, t.name;


CREATE OR REPLACE FUNCTION fn_list_teams()
RETURNS TABLE (
  team_id UUID,
  team_name TEXT,
  total_power FLOAT
)
LANGUAGE sql
STABLE
AS $$
  SELECT team_id, team_name, total_power
  FROM v_team_total_power
  ORDER BY total_power DESC, team_name ASC;
$$;


CREATE OR REPLACE FUNCTION fn_team_detail(p_team_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
WITH base AS (
  SELECT
    t.id AS team_id,
    COALESCE(t.name, 'Untitled Team') AS team_name
  FROM teams t
  WHERE t.id = p_team_id
),
members AS (
  SELECT
    tm.slot,
    jsonb_build_object(
      'id', p.id,
      'life', p.life,
      'name', p.name,
      'image', p.image,
      'power', p.power,
      'type_id', p.type_id,
      'pokemon_type', jsonb_build_object('name', pt.name)
    ) AS pokemon
  FROM team_members tm
  JOIN pokemons p ON p.id = tm.pokemon_id
  JOIN pokemon_types pt ON pt.id = p.type_id
  WHERE tm.team_id = p_team_id
  ORDER BY tm.slot
),
agg AS (
  SELECT
    b.team_id,
    b.team_name,
    COALESCE((SELECT SUM((m->'pokemon'->>'power')::INT) FROM (
      SELECT jsonb_build_object('pokemon', pokemon) AS m
      FROM members
    ) x), 0)::FLOAT AS total_power,
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'slot', slot,
          'pokemon', pokemon
        )
        ORDER BY slot
      ),
      '[]'::jsonb
    ) AS members
  FROM base b
  LEFT JOIN members ON true
  GROUP BY b.team_id, b.team_name
)
SELECT jsonb_build_object(
  'team_id', team_id,
  'team_name', team_name,
  'total_power', total_power,
  'members', members
)
FROM agg;
$$;

