# Read-only API database-role inspection

Run this one-off diagnostic in a trusted shell using the **same DATABASE_URL and PGSSL settings as the Railway API service**:

```bash
node server/scripts/inspect-api-db-role.js
```

The script prints only database role metadata and aggregate privilege/RLS counts. It does not print the connection URL, credentials, table contents, or user records. It performs SELECT-only inspection and makes no schema, role, grant, or data changes.

Review these fields before designing RLS integration:

- `identity.current_role` and `identity.session_role`: effective and login roles.
- `identity.is_superuser` / `identity.bypasses_rls`: either being true means RLS cannot be relied on for that connection.
- `identity.has_qayyum_usage`: whether the role can access the application schema.
- `access.selectable_relations`: number of relations for which the role has SELECT privilege.

Do not paste or send `DATABASE_URL`, passwords, or certificates into chat, GitHub issues, logs, or pull requests. Share only the JSON diagnostic output after reviewing it for unexpected identifiers.

This diagnostic is not an RLS migration and does not change production. Do not apply grants or enable policies based only on its output.
