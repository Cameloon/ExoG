import fs from 'node:fs';
import assert from 'node:assert/strict';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';

const source = fs.readFileSync(new URL('../src/lib/care-log-validation.ts', import.meta.url), 'utf8');
const { outputText } = transpileModule(source, {
  compilerOptions: { module: ModuleKind.ES2022, target: ScriptTarget.ES2022 },
});
const { RATIONALE_RULES, CARE_METRIC_RANGES, validateRationale } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64')
);

export async function seedLegacyIntegrityFixtures(db) {
  const ward = '46000000-0000-0000-0000-000000000001';
  await db.query("insert into public.ward_listings (id,owner_id,case_code,common_name,background,care_requirements,space_requirements) values ($1,'integrity-legacy','INTEGRITY-LEGACY','Legacy','b','c','s')", [ward]);
  await db.query("insert into public.care_logs (ward_id,author_id,author_name,type,note,rationale,metrics,hash) values ($1,'integrity-legacy','Legacy','Klima','','','{\"tempC\":999}','legacy-hash')", [ward]);
  await db.query("insert into public.document_archive (owner_id,template_id,title,version,ward_id) values ('integrity-legacy','legacy','Legacy',7,$1)", [ward]);
  const snapshot = async () => (await db.query('select (select jsonb_agg(to_jsonb(c)) from public.care_logs c where ward_id=$1) as care, (select jsonb_agg(to_jsonb(d)) from public.document_archive d where ward_id=$1) as documents', [ward])).rows;
  const before = await snapshot();
  return async () => {
    assert.deepEqual(await snapshot(), before, 'Migration replay must not rewrite invalid historical rows');
    await db.query('delete from public.document_archive where ward_id=$1', [ward]);
    await db.query('delete from public.ward_listings where id=$1', [ward]);
    console.log('Integrity migrations replay twice without changing legacy care or archive rows');
  };
}

export async function testDatabaseIntegrity(db, { actor, ward, govWard, caseId }) {
  const query = async (sql, params = []) => (await db.query(sql, params)).rows;
  async function rejects(sql, params, code, label) {
    await db.exec('savepoint integrity_rejection');
    let error;
    try { await db.query(sql, params); } catch (caught) { error = caught; }
    await db.exec('rollback to savepoint integrity_rejection; release savepoint integrity_rejection');
    assert.ok(error, label ?? 'Expected database rejection');
    assert.equal(error.code, code, (label ?? sql) + ': ' + error.message);
  }
  const appendSql = 'select * from public.append_care_log($1,$2,$3,$4,$5,$6::jsonb)';
  const directCareSql = "insert into public.care_logs (ward_id,author_id,author_name,type,note,rationale,metrics,hash) values ($1,'victim',$2,$3,$4,$5,$6::jsonb,'privileged-fixture')";
  const careParams = ({ type, text, metrics, note = 'Documented care' }) =>
    [ward, 'Integrity author', type, note, text, JSON.stringify(metrics)];
  const rationales = Object.fromEntries(Object.entries(RATIONALE_RULES).map(([type, rule]) =>
    [type, rule.groups.map(group => group.any[0]).join(' ').padEnd(rule.minLen, '.')]));
  const defaultMetrics = { tempC: 20, feedItem: 'Maus' };
  const cases = [];
  const add = (type, text = rationales[type], metrics = defaultMetrics) => cases.push({ type, text, metrics });
  for (const [type, rule] of Object.entries(RATIONALE_RULES)) {
    add(type);
    add(type, '');
    add(type, null);
    const shortest = rule.groups.map(group => [...group.any].sort((a, b) => a.length - b.length)[0]).join(' ');
    for (const length of [rule.minLen - 1, rule.minLen, rule.minLen + 1]) {
      add(type, shortest.padEnd(length, '.'));
      add(type, '\uFEFF\t\u00A0' + shortest.padEnd(length, '.') + '\n\u3000');
    }
    add(type, shortest + '😀'.repeat(Math.ceil((rule.minLen - shortest.length) / 2)));
    for (const [index, group] of rule.groups.entries()) {
      add(type, rule.groups.filter((_, i) => i !== index).map(g => g.any[0]).join(' ').padEnd(60, '.'));
      for (const keyword of group.any) {
        const words = rule.groups.map((g, i) => i === index ? keyword : g.any[0]);
        const text = words.join(' ').padEnd(rule.minLen, '.');
        add(type, text);
        add(type, text.toUpperCase());
      }
    }
    for (const [key, { min, max }] of Object.entries(CARE_METRIC_RANGES)) {
      for (const value of [min, max, (min + max) / 2, min - 0.1, max + 0.1, 999,
        null, '0', '', true, false, [], {}, 'NaN', 'Infinity']) {
        add(type, rationales[type], { ...defaultMetrics, [key]: value });
      }
    }
  }
  for (const metrics of [{}, { humidity: 0 }, { tempC: 0 }, { tempC: null }, { humidity: null }]) {
    add('Klima', rationales.Klima, metrics);
  }
  for (const feedItem of [undefined, '', ' \n\t\u00A0\uFEFF', 1, true, null, [], {}, '  Maus ']) {
    add('Fütterung', rationales.Fütterung, { feedItem });
  }
  for (const type of ['Altbestand', 'constructor', 'toString', '__proto__', null]) {
    add(type, rationales.Beobachtung);
  }

  await db.exec('begin');
  try {
    await actor('victim');
    let accepted = 0;
    for (const entry of cases) {
      if (validateRationale(entry.type, entry.text, entry.metrics).ok) {
        await query(appendSql, careParams(entry));
        accepted++;
      } else {
        await rejects(appendSql, careParams(entry), '22023', JSON.stringify(entry));
      }
    }
    assert.equal((await query('select count(*)::int as n from public.care_logs where ward_id=$1', [ward]))[0].n, accepted);
    const invalidNotes = [null, '', ' \t\n\u00A0\uFEFF'];
    for (const note of invalidNotes) {
      await rejects(appendSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {}, note }), '22023');
    }
    for (const metrics of [null, [], 4, 'text', true]) {
      await rejects(appendSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics }), '22023');
    }
    await query(appendSql, [ward, 'SQL null metrics', 'Beobachtung', 'Note', rationales.Beobachtung, null]);
    assert.equal((await query("select count(*)::int as n from public.care_logs where ward_id=$1 and hash <> 'H-' || upper(substr(encode(public.digest(concat_ws('|',ward_id::text,type,note,rationale,author_name,created_at::text,coalesce(prev_hash,'')), 'sha256'), 'hex'),1,32))", [ward]))[0].n, 0);
    const before = (await query('select hash from public.care_logs where ward_id=$1 order by created_at desc,id desc limit 1', [ward]))[0].hash;
    await query(appendSql, [ward, 'Chain continuation', 'Beobachtung', 'Untrimmed note  ', rationales.Beobachtung, '{}']);
    assert.equal((await query("select prev_hash from public.care_logs where author_name='Chain continuation'"))[0].prev_hash, before);
    await rejects(directCareSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {} }), '42501');
    assert.deepEqual(await query('update public.care_logs set note=$1 where ward_id=$2 returning id', ['Changed', ward]), []);
    assert.deepEqual(await query('delete from public.care_logs where ward_id=$1 returning id', [ward]), []);
    await actor('ordinary');
    await rejects(appendSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {} }), '42501');
    await actor(undefined);
    await rejects(appendSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {} }), '28000');
    await db.exec('reset role; set role anon');
    await rejects(appendSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {} }), '42501');
    await actor('admin', 'admin');
    await query(appendSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {} }));
    assert.equal((await query("select count(*)::int as n from public.care_logs where author_id='admin'"))[0].n, 1);
    await db.exec('reset role; set role service_role');
    for (const entry of cases.filter(entry => !validateRationale(entry.type, entry.text, entry.metrics).ok)) {
      await rejects(directCareSql, careParams(entry), '22023', 'Privileged insert: ' + JSON.stringify(entry));
    }
    for (const note of invalidNotes) {
      await rejects(directCareSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {}, note }), '22023');
    }
    for (const metrics of [null, [], 4, 'text', true]) {
      await rejects(directCareSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics }), '22023');
    }
    await query(directCareSql, careParams({ type: 'Beobachtung', text: rationales.Beobachtung, metrics: {} }));
    console.log('Care SQL/TypeScript parity: ' + cases.length + ' cases; privileged inserts, auth, append-only grants and original hash verified');

    await actor('victim');
    const archiveSql = 'select public.archive_document($1,$2,$3,$4,$5,$6,$7::uuid[],$8,$9,$10,$11::jsonb,$12) as id';
    const input = {
      template: 'integrity-template', title: 'Integrity', scope: 'animal', status: 'draft',
      ward, case: null, animals: [ward], reference: null, recipient: null, legal: null, data: '{}', parent: null,
    };
    const params = changes => Object.values({ ...input, ...changes });
    const archive = async changes => (await query(archiveSql, params(changes)))[0].id;
    const first = await archive();
    const firstRow = (await query('select * from public.document_archive where id=$1', [first]))[0];
    for (const change of [
      { template: 'another-template' }, { scope: 'register' }, { ward: null },
      { case: caseId }, { animals: [] }, { template: null }, { title: '' },
    ]) {
      await rejects(archiveSql, params({ ...change, parent: first }),
        change.template === null || change.title === '' ? 'P0001' : '23514');
    }
    const second = await archive({ parent: first, animals: [ward, ward], title: 'New title', status: 'ready', data: '{"changed":true}' });
    assert.equal((await query('select version from public.document_archive where id=$1', [second]))[0].version, 2);
    await rejects(archiveSql, params({ parent: first }), '23514');
    await rejects('update public.document_archive set status=$1 where id=$2', ['final', second], '42501');
    await rejects('update public.document_archive set template_id=$1 where id=$2', ['another-template', first], '42501');

    const directSql = 'insert into public.document_archive (root_id,owner_id,template_id,title,scope,status,version,ward_id,case_file_id,animal_ids,supersedes_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::uuid[],$11) returning id';
    const directInput = {
      root: firstRow.root_id, owner: 'victim', template: input.template, title: 'Direct revision',
      scope: 'animal', status: 'draft', version: 3, ward, case: null, animals: [ward], parent: second,
    };
    const directParams = changes => Object.values({ ...directInput, ...changes });
    for (const change of [
      { template: 'other' }, { scope: 'case' }, { ward: null }, { case: caseId }, { animals: [] },
      { root: '47000000-0000-0000-0000-000000000099' }, { version: 4 },
      { version: 3, parent: null }, { version: 1, parent: null },
    ]) {
      await rejects(directSql, directParams(change), '23514');
    }
    await rejects(directSql, directParams({ owner: 'ordinary' }), '42501');
    for (const change of [{ ward: govWard }, { animals: [govWard] }, { animals: [null] }]) {
      await rejects(directSql, directParams({
        root: '47000000-0000-0000-0000-000000000099', version: 1, parent: null, ...change,
      }), '42501');
    }
    const third = (await query(directSql, directParams()))[0].id;
    assert.equal((await query('select version from public.document_archive where id=$1', [third]))[0].version, 3);
    for (const scope of ['case', 'organization', 'register']) {
      const scoped = { scope, ward: null, case: scope === 'case' ? caseId : null, animals: [] };
      const parent = await archive(scoped);
      const revision = await archive({ ...scoped, parent, status: 'final' });
      assert.equal((await query('select version from public.document_archive where id=$1', [revision]))[0].version, 2);
    }
    const changedContextRoot = await archive({ scope: 'case', ward: null, case: caseId, animals: [ward] });
    await rejects(archiveSql, params({ parent: changedContextRoot, scope: 'case', ward: null, case: caseId, animals: [] }), '23514');
    assert.ok(await archive({ scope: 'case', ward: null, case: caseId, animals: [] }));
    await actor('ordinary');
    await rejects(archiveSql, params({ parent: third, ward: null, animals: [] }), 'P0001');
    await rejects(directSql, directParams({ owner: 'ordinary', parent: third, version: 4 }), '42501');
    await db.exec('reset role; set role service_role');
    await rejects(directSql, directParams({ owner: 'ordinary', parent: third, version: 4 }), '42501');
    await rejects(directSql, directParams({ parent: third, version: 4, template: 'other' }), '23514');
    await query('update public.document_archive set title=$1 where id=$2', ['Trusted maintenance', third]);

    await actor('victim');
    await query('delete from public.document_archive where id=$1', [first]);
    assert.equal((await query('select supersedes_id from public.document_archive where id=$1', [second]))[0].supersedes_id, null);
    await actor('ordinary');
    await rejects(directSql, directParams({
      owner: 'ordinary', parent: null, version: 1, ward: null, animals: [],
    }), '23514');

    await db.exec('reset role; set role service_role');
    const fkWard = '47000000-0000-0000-0000-000000000001';
    await query("insert into public.ward_listings (id,owner_id,case_code,common_name,background,care_requirements,space_requirements) values ($1,'victim','INTEGRITY-FK','Temporary','b','c','s')", [fkWard]);
    await actor('victim');
    const fkCase = (await query("select public.create_case_file('INTEGRITY-FK','Temporary',array[$1]::uuid[]) as id", [fkWard]))[0].id;
    const fkDocument = await archive({ ward: fkWard, case: fkCase, animals: [fkWard] });
    await db.exec('reset role; set role service_role');
    await query('delete from public.case_files where id=$1', [fkCase]);
    await query('delete from public.ward_listings where id=$1', [fkWard]);
    assert.deepEqual((await query('select ward_id,case_file_id,animal_ids from public.document_archive where id=$1', [fkDocument]))[0],
      { ward_id: null, case_file_id: null, animal_ids: [fkWard] });
    console.log('Document RPC/direct-insert context, stale parent, owner/RLS, immutable client grants and native FK cleanup verified');
  } finally {
    await db.exec('rollback');
  }
}
