-- Session revocation version for all custom JWT sessions.
BEGIN;
ALTER TABLE qayyum.users
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='qayyum.users'::regclass
      AND conname='users_token_version_nonnegative'
  ) THEN
    ALTER TABLE qayyum.users
      ADD CONSTRAINT users_token_version_nonnegative CHECK (token_version >= 0);
  END IF;
END $$;
COMMIT;
