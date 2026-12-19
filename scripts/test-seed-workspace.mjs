import fs from 'node:fs';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

const db = new PGlite({ extensions: { pgcrypto, pg_trgm } });
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema storage; create schema extensions;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to service_role;
  alter default privileges in schema public grant all on tables to authenticated;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant all on storage.objects to authenticated, service_role;
  create function storage.foldername(text) returns text[] language sql immutable as $$ select (string_to_array($1, '/'))[1:array_length(string_to_array($1, '/'),1)-1] $$;
  create function storage.extension(text) returns text language sql immutable as $$ select reverse(split_part(reverse($1), '.', 1)) $$;
`);
for (const file of fs.readdirSync('external-supabase/migrations').filter(name => name.endsWith('.sql')).sort()) {
  await db.exec(fs.readFileSync(`external-supabase/migrations/${file}`, 'utf8'));
}
const seed = fs.readFileSync('external-supabase/seed-workspace.sql', 'utf8');
await assert.rejects(db.exec(seed), /Set v_owner/);
await db.exec("rollback");
await db.exec("insert into public.profiles(id,region) values ('user_seed', 'Berlin')");
const ready = seed.replace("'REPLACE_WITH_CLERK_USER_ID'", "'user_seed'");
const seedOnce = async () => {
  try { await db.exec(ready); } catch (error) { console.error(error.message); process.exitCode = 1; await db.close(); process.exit(); }
};
const snapshot = async () => (await db.query(`select
  (select count(*)::int from public.ward_listings where case_code like 'EX-SEED-%') as wards,
  (select count(*)::int from public.care_logs) as logs,
  (select count(*)::int from public.document_archive) as documents,
  (select count(*)::int from public.duties) as duties`)).rows[0];

await seedOnce();
const first = await snapshot();
assert.equal(first.wards, 2);
assert.equal(first.logs, 1);
assert.equal(first.duties, 1);
// 00052 generates Ward-flow drafts on Ward insert, so the seed's own
// document is merged in rather than adding a fixed extra row.
assert.ok(first.documents >= 1, `expected generated documents, got ${first.documents}`);

// Already-seeded database: a second run must not duplicate anything.
await seedOnce();
assert.deepEqual(await snapshot(), first, "re-running the seed must not duplicate data");

const enclosure = (await db.query("select enclosures from public.profiles where id='user_seed'")).rows[0].enclosures;
assert.equal(enclosure.length, 1);
assert.equal(enclosure[0].sizeCm, '120 × 60 × 60');
console.log('Workspace seed: schema-compatible, idempotent with an already-seeded database');
await db.close();
