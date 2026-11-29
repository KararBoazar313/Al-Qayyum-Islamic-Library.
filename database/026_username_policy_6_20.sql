BEGIN;
SET search_path TO qayyum, public;
UPDATE qayyum.user_profiles p SET username=NULL
FROM qayyum.users u
WHERE u.id=p.user_id AND u.account_type<>'owner'
  AND (p.username !~ '^[A-Za-z]{6,20}$' OR lower(p.username)='k');
DO $$
DECLARE r record; candidate text; salt integer;
BEGIN
  FOR r IN
    SELECT u.id FROM qayyum.users u
    LEFT JOIN qayyum.user_profiles p ON p.user_id=u.id
    WHERE u.account_type<>'owner' AND
      (p.username IS NULL OR p.username !~ '^[A-Za-z]{6,20}$')
    ORDER BY u.created_at,u.id
  LOOP
    salt := 0;
    LOOP
      candidate := 'Member' || translate(substr(md5(r.id::text || ':' || salt::text),1,10),
        '0123456789abcdef','abcdefghijklmnop');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM qayyum.user_profiles WHERE lower(username)=lower(candidate));
      salt := salt + 1;
    END LOOP;
    INSERT INTO qayyum.user_profiles(user_id,username) VALUES(r.id,candidate)
    ON CONFLICT(user_id) DO UPDATE SET username=EXCLUDED.username,updated_at=now();
  END LOOP;
END $$;
INSERT INTO qayyum.user_profiles(user_id,username)
SELECT id,'K' FROM qayyum.users WHERE account_type='owner'
ON CONFLICT(user_id) DO UPDATE SET username='K',updated_at=now();
ALTER TABLE qayyum.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_username_format_check;
ALTER TABLE qayyum.user_profiles ADD CONSTRAINT user_profiles_username_format_check
  CHECK (username IS NULL OR username='K' OR username ~ '^[A-Za-z]{6,20}$');
CREATE OR REPLACE FUNCTION qayyum.enforce_account_username()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kind text;
BEGIN
  SELECT account_type INTO kind FROM qayyum.users WHERE id=NEW.user_id;
  IF kind='owner' THEN NEW.username := 'K';
  ELSIF NEW.username='K' THEN
    RAISE EXCEPTION 'username_K_reserved_for_owner' USING ERRCODE='23514';
  ELSIF NEW.username IS NOT NULL AND NEW.username !~ '^[A-Za-z]{6,20}$' THEN
    RAISE EXCEPTION 'username_must_be_6_to_20_english_letters' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_enforce_account_username ON qayyum.user_profiles;
CREATE TRIGGER trg_enforce_account_username
BEFORE INSERT OR UPDATE OF username, user_id ON qayyum.user_profiles
FOR EACH ROW EXECUTE FUNCTION qayyum.enforce_account_username();
COMMIT;
