-- Keep the six-digit public ID sequence inside its declared bounds.
-- The earlier migration used 99999 in setval despite MINVALUE 100000,
-- which fails on a clean PostgreSQL database.
BEGIN;
CREATE SEQUENCE IF NOT EXISTS qayyum.user_public_id_seq
  START WITH 100000 INCREMENT BY 1 MINVALUE 100000 MAXVALUE 999999 NO CYCLE;
ALTER SEQUENCE qayyum.user_public_id_seq
  MINVALUE 100000 MAXVALUE 999999 NO CYCLE;
SELECT setval(
  'qayyum.user_public_id_seq',
  GREATEST(
    100000,
    COALESCE((
      SELECT MAX(public_id::bigint)
      FROM qayyum.users
      WHERE public_id ~ '^[0-9]{6}$'
        AND public_id::bigint BETWEEN 100000 AND 999999
    ), 100000)
  ),
  EXISTS (
    SELECT 1 FROM qayyum.users
    WHERE public_id ~ '^[0-9]{6}$'
      AND public_id::bigint BETWEEN 100000 AND 999999
  )
);
COMMIT;
