-- Stable numeric public identifiers. The owner's reserved identifier is 313.
BEGIN;
SET search_path TO qayyum, public;
CREATE SEQUENCE IF NOT EXISTS qayyum.user_public_id_seq
  START WITH 100000 INCREMENT BY 1 MINVALUE 100000;
SELECT setval(
  'qayyum.user_public_id_seq',
  GREATEST(
    99999,
    COALESCE((
      SELECT MAX(public_id::bigint)
      FROM qayyum.users
      WHERE public_id ~ '^[0-9]+$' AND public_id::bigint >= 100000
    ), 99999)
  ),
  true
);
UPDATE qayyum.users SET public_id = '313' WHERE account_type = 'owner';
UPDATE qayyum.users
SET public_id = LPAD(nextval('qayyum.user_public_id_seq')::text, 6, '0')
WHERE public_id IS NULL OR btrim(public_id) = '' OR (account_type <> 'owner' AND public_id = '313');
CREATE OR REPLACE FUNCTION qayyum.assign_public_user_id()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.account_type = 'owner' THEN
    NEW.public_id := '313';
  ELSIF NEW.public_id IS NULL OR btrim(NEW.public_id) = '' THEN
    NEW.public_id := LPAD(nextval('qayyum.user_public_id_seq')::text, 6, '0');
  ELSIF NEW.public_id = '313' THEN
    RAISE EXCEPTION 'public_id 313 is reserved for the library owner';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_assign_public_user_id ON qayyum.users;
CREATE TRIGGER trg_assign_public_user_id
BEFORE INSERT OR UPDATE OF public_id, account_type ON qayyum.users
FOR EACH ROW EXECUTE FUNCTION qayyum.assign_public_user_id();
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_public_id_numeric
ON qayyum.users(public_id) WHERE public_id IS NOT NULL;
COMMIT;
