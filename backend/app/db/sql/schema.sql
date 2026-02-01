

CREATE EXTENSION IF NOT EXISTS pgcrypto;


CREATE TABLE IF NOT EXISTS pokemon_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE
);


CREATE TABLE IF NOT EXISTS pokemons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  image TEXT,
  power INTEGER NOT NULL CHECK (power BETWEEN 10 AND 100),
  life  INTEGER NOT NULL CHECK (life  BETWEEN 50 AND 100),
  type_id UUID NOT NULL REFERENCES pokemon_types(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pokemons_type_id ON pokemons(type_id);
CREATE INDEX IF NOT EXISTS idx_pokemons_name ON pokemons(lower(name));


CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL,
  name TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teams_created_at ON teams(created_at);


CREATE TABLE IF NOT EXISTS team_members (
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  slot SMALLINT NOT NULL CHECK (slot BETWEEN 1 AND 6),
  pokemon_id UUID NOT NULL REFERENCES pokemons(id) ON DELETE RESTRICT,
  PRIMARY KEY (team_id, slot)
);

CREATE INDEX IF NOT EXISTS idx_team_members_team_id ON team_members(team_id);
CREATE INDEX IF NOT EXISTS idx_team_members_pokemon_id ON team_members(pokemon_id);

