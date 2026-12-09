// Идемпотентный DDL (без ORM). Гоняется на старте API и в сиде.
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
  email_verified boolean NOT NULL DEFAULT false,
  verification_token_hash text,
  verification_token_expires timestamptz,
  reset_token_hash text,
  reset_token_expires timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- гостевые пользователи: создаются автоматически при первом входе (без регистрации)
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_guest boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS cars (
  id serial PRIMARY KEY,
  car_id text NOT NULL UNIQUE,
  link text NOT NULL UNIQUE,
  name text NOT NULL,
  price_zl integer NOT NULL,
  year integer NOT NULL,
  color text NOT NULL,
  horsepower integer NOT NULL,
  engine_volume_cm3 integer NOT NULL,
  mileage_km integer NOT NULL,
  brand text NOT NULL,
  model text NOT NULL,
  description text,
  fuel_type text,
  doors integer,
  body_type text,
  transmission text CHECK (transmission IN ('Manual','Automatic','Semi-Automatic')),
  image text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- поля, добавленные позже: ALTER ... IF NOT EXISTS, чтобы старые базы тоже обновлялись
ALTER TABLE cars ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE cars ADD COLUMN IF NOT EXISTS published_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE cars ADD COLUMN IF NOT EXISTS generation text;
ALTER TABLE cars ADD COLUMN IF NOT EXISTS version text;
ALTER TABLE cars ADD COLUMN IF NOT EXISTS trim_level text;
-- is_active=false — объявление «снято» (продано); в поиске не показывается
ALTER TABLE cars ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS cars_brand_idx ON cars (brand);
CREATE INDEX IF NOT EXISTS cars_model_idx ON cars (model);
CREATE INDEX IF NOT EXISTS cars_price_idx ON cars (price_zl);
CREATE INDEX IF NOT EXISTS cars_brand_model_year_idx ON cars (brand, model, year);
CREATE INDEX IF NOT EXISTS cars_active_published_idx ON cars (is_active, published_at DESC);

CREATE TABLE IF NOT EXISTS chats (
  id serial PRIMARY KEY,
  title text,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chats_user_idx ON chats (user_id);

CREATE TABLE IF NOT EXISTS messages (
  id serial PRIMARY KEY,
  chat_id integer NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  message_id text NOT NULL,
  parts jsonb NOT NULL,
  "order" integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chat_id, message_id)
);
CREATE INDEX IF NOT EXISTS messages_chat_order_idx ON messages (chat_id, "order");

-- журнал запросов к ассистенту (трасса tool calling) — для метрик и главы «ewaluacja»
CREATE TABLE IF NOT EXISTS ai_requests (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE SET NULL,
  model text NOT NULL,
  language text,
  user_message text,
  tools jsonb NOT NULL DEFAULT '[]',
  steps integer,
  total_ms integer,
  input_tokens integer,
  output_tokens integer,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_requests_created_idx ON ai_requests (created_at DESC);

-- ───────── panel administratora: blokada konta
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_blocked boolean NOT NULL DEFAULT false;

-- ───────── historia cen: cron symuluje obniżki, admin może zmienić cenę ręcznie
ALTER TABLE cars ADD COLUMN IF NOT EXISTS previous_price_zl integer;
CREATE TABLE IF NOT EXISTS price_history (
  id serial PRIMARY KEY,
  car_id text NOT NULL REFERENCES cars(car_id) ON DELETE CASCADE,
  old_price integer NOT NULL,
  new_price integer NOT NULL,
  source text NOT NULL DEFAULT 'market' CHECK (source IN ('market','admin')),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_history_car_idx ON price_history (car_id, changed_at DESC);

-- ───────── ulubione ogłoszenia użytkownika (także gościa)
CREATE TABLE IF NOT EXISTS favorites (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id text NOT NULL REFERENCES cars(car_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, car_id)
);
CREATE INDEX IF NOT EXISTS favorites_car_idx ON favorites (car_id);

-- ───────── obserwowane wyszukiwania: cron sprawdza nowe ogłoszenia i tworzy powiadomienia
CREATE TABLE IF NOT EXISTS saved_searches (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  params jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS saved_searches_user_idx ON saved_searches (user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('new_match','price_drop')),
  message text NOT NULL,
  car_id text REFERENCES cars(car_id) ON DELETE CASCADE,
  saved_search_id integer REFERENCES saved_searches(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, created_at DESC);
`
