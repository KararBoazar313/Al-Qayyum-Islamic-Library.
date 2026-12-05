# Read-only API database security inspection

Run this one-off diagnostic in a trusted shell using the **same DATABASE_URL and PGSSL settings as the Railway API service**:

```bash
node server/scripts/inspect-api-db-role.js
```

The script performs SELECT-only catalog inspection. It prints database role metadata, aggregate relation/RLS counts, RLS policy definitions, grants by grantee, schema access for common Supabase roles, and relevant role attributes/membership. It does not print the connection URL, credentials, certificates, table contents, or user records. It makes no schema, role, grant, policy, or data changes.

## Review the output

- `identity.current_role` and `identity.session_role`: effective and login roles.
- `identity.is_superuser` / `identity.bypasses_rls`: either being true means RLS cannot be relied on as the database enforcement boundary for that connection.
- `access`: total relations, those selectable by the API role, and how many have RLS enabled or forced.
- `policy_summary` and `policies`: policies actually defined on objects in the `qayyum` schema, including command, target roles, and USING / WITH CHECK expressions. An RLS-enabled table with no applicable policy is normally default-deny for roles subject to RLS.
- `table_grants`: relation privileges grouped by grantee and privilege. Check especially `PUBLIC`, `anon`, `authenticated`, and `service_role`.
- `schema_access`: whether common Supabase roles can use or create objects in the private schema.
- `relevant_roles`: role attributes and whether the current API role is a member of each listed role.

## Safety

Do not paste or send `DATABASE_URL`, passwords, or certificates into chat, GitHub issues, logs, or pull requests. Share only the JSON diagnostic output after reviewing it for unexpected identifiers.

This diagnostic is not an RLS migration and does not change production. Do not apply grants, change the Railway connection role, or enable/force policies based only on its output. First map every API query to its required privileges and user/tenant boundary, then test a least-privilege role and transaction-scoped identity on the isolated restore-test database. A `service_role` or role with `BYPASSRLS` still bypasses RLS.
