BEGIN;
SET search_path TO qayyum, public;

-- Bring the account-profile columns used by the live API into this migration
-- stream as well; all additions are idempotent for already-upgraded databases.
ALTER TABLE qayyum.user_profiles ADD COLUMN IF NOT EXISTS avatar_mime_type VARCHAR(80);
ALTER TABLE qayyum.user_profiles ADD COLUMN IF NOT EXISTS cover_object_key TEXT;
ALTER TABLE qayyum.user_profiles ADD COLUMN IF NOT EXISTS cover_mime_type VARCHAR(80);
ALTER TABLE qayyum.user_profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Preserve the reserved owner identity and normalize legacy member IDs once.
CREATE SEQUENCE IF NOT EXISTS qayyum.user_public_id_seq
  START WITH 100000 INCREMENT BY 1 MINVALUE 100000 MAXVALUE 999999 NO CYCLE;
SELECT setval(
  'qayyum.user_public_id_seq',
  GREATEST(100000, COALESCE((
    SELECT MAX(public_id::bigint) FROM qayyum.users
    WHERE public_id ~ '^[0-9]{6}$' AND public_id::bigint BETWEEN 100000 AND 999999
  ), 100000)),
  true
);
ALTER SEQUENCE qayyum.user_public_id_seq MAXVALUE 999999 NO CYCLE;
UPDATE qayyum.users SET public_id='313' WHERE account_type='owner';
DO $$
DECLARE r record; n bigint;
BEGIN
  FOR r IN
    SELECT id FROM qayyum.users
    WHERE account_type<>'owner'
      AND (public_id IS NULL OR public_id !~ '^[0-9]{6}$' OR public_id='313')
    ORDER BY created_at,id
  LOOP
    n := nextval('qayyum.user_public_id_seq');
    IF n > 999999 THEN
      RAISE EXCEPTION 'user_public_id_space_exhausted';
    END IF;
    UPDATE qayyum.users SET public_id=LPAD(n::text,6,'0') WHERE id=r.id;
  END LOOP;
END $$;

-- Existing usernames are normalized to the new alphabetic-only policy.
UPDATE qayyum.user_profiles p
SET username=NULL
FROM qayyum.users u
WHERE u.id=p.user_id AND u.account_type<>'owner'
  AND (p.username !~ '^[A-Za-z]{8,32}$' OR lower(p.username)='k');

WITH ranked AS (
  SELECT p.user_id,
         ROW_NUMBER() OVER (PARTITION BY lower(p.username) ORDER BY p.user_id) AS rn
  FROM qayyum.user_profiles p
  JOIN qayyum.users u ON u.id=p.user_id
  WHERE u.account_type<>'owner' AND p.username IS NOT NULL
)
UPDATE qayyum.user_profiles p SET username=NULL
FROM ranked r WHERE r.user_id=p.user_id AND r.rn>1;

INSERT INTO qayyum.user_profiles(user_id,username)
SELECT id,'K' FROM qayyum.users WHERE account_type='owner'
ON CONFLICT(user_id) DO UPDATE SET username='K',updated_at=now();

-- Existing accounts without a compliant username get a deterministic,
-- unique temporary handle; users can replace it from Account Settings.
DO $$
DECLARE r record; candidate text; salt integer;
BEGIN
  FOR r IN
    SELECT u.id FROM qayyum.users u
    LEFT JOIN qayyum.user_profiles p ON p.user_id=u.id
    WHERE u.account_type<>'owner' AND (p.username IS NULL OR p.username !~ '^[A-Za-z]{8,32}$')
    ORDER BY u.created_at,u.id
  LOOP
    salt := 0;
    LOOP
      candidate := 'Member' || translate(substr(md5(r.id::text || ':' || salt::text),1,16),
                                         '0123456789abcdef','abcdefghijklmnop');
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM qayyum.user_profiles WHERE lower(username)=lower(candidate)
      );
      salt := salt + 1;
    END LOOP;
    INSERT INTO qayyum.user_profiles(user_id,username)
    VALUES(r.id,candidate)
    ON CONFLICT(user_id) DO UPDATE SET username=EXCLUDED.username,updated_at=now();
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_user_profiles_username_ci
  ON qayyum.user_profiles (lower(username))
  WHERE username IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='user_profiles_username_format_check') THEN
    ALTER TABLE qayyum.user_profiles
      ADD CONSTRAINT user_profiles_username_format_check
      CHECK (username IS NULL OR username='K' OR username ~ '^[A-Za-z]{8,32}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='users_public_id_format_check') THEN
    ALTER TABLE qayyum.users
      ADD CONSTRAINT users_public_id_format_check
      CHECK (public_id IS NULL OR (account_type='owner' AND public_id='313') OR
             (account_type<>'owner' AND public_id ~ '^[0-9]{6}$'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION qayyum.enforce_immutable_public_user_id()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.public_id IS DISTINCT FROM OLD.public_id THEN
      RAISE EXCEPTION 'public_id_is_immutable' USING ERRCODE='23514';
    END IF;
    IF NEW.account_type='owner' AND NEW.public_id IS DISTINCT FROM '313' THEN
      RAISE EXCEPTION 'owner_public_id_must_be_313' USING ERRCODE='23514';
    END IF;
    IF NEW.account_type<>'owner' AND NEW.public_id='313' THEN
      RAISE EXCEPTION 'public_id_313_reserved_for_owner' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.account_type='owner' THEN
    NEW.public_id := '313';
  ELSE
    IF NEW.public_id IS NOT NULL THEN
      RAISE EXCEPTION 'public_id_is_database_assigned' USING ERRCODE='23514';
    END IF;
    n := nextval('qayyum.user_public_id_seq');
    IF n > 999999 THEN
      RAISE EXCEPTION 'user_public_id_space_exhausted' USING ERRCODE='22003';
    END IF;
    NEW.public_id := LPAD(n::text,6,'0');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_assign_public_user_id ON qayyum.users;
DROP TRIGGER IF EXISTS trg_qayyum_owner_public_id ON qayyum.users;
DROP TRIGGER IF EXISTS trg_immutable_public_user_id ON qayyum.users;
CREATE TRIGGER trg_immutable_public_user_id
BEFORE INSERT OR UPDATE OF public_id, account_type ON qayyum.users
FOR EACH ROW EXECUTE FUNCTION qayyum.enforce_immutable_public_user_id();

CREATE OR REPLACE FUNCTION qayyum.enforce_account_username()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kind text;
BEGIN
  SELECT account_type INTO kind FROM qayyum.users WHERE id=NEW.user_id;
  IF kind='owner' THEN
    NEW.username := 'K';
  ELSIF NEW.username='K' THEN
    RAISE EXCEPTION 'username_K_reserved_for_owner' USING ERRCODE='23514';
  ELSIF NEW.username IS NOT NULL AND NEW.username !~ '^[A-Za-z]{8,32}$' THEN
    RAISE EXCEPTION 'username_must_be_8_to_32_english_letters' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_enforce_account_username ON qayyum.user_profiles;
CREATE TRIGGER trg_enforce_account_username
BEFORE INSERT OR UPDATE OF username, user_id ON qayyum.user_profiles
FOR EACH ROW EXECUTE FUNCTION qayyum.enforce_account_username();

COMMIT;
