// The old document and its immutable R2 references are retained in the same
// D1 transaction as the conditional update. A stale writer adds no history.
const schema = `CREATE TABLE IF NOT EXISTS project_versions (
  owner TEXT NOT NULL, project TEXT NOT NULL, revision INTEGER NOT NULL,
  document TEXT NOT NULL, updated INTEGER NOT NULL,
  PRIMARY KEY (owner,project,revision),
  FOREIGN KEY (owner,project) REFERENCES projects(owner,id) ON DELETE CASCADE
)`;
async function withHistory(db, operation) {
  try {
    return await operation();
  } catch (e) {
    if (!/no such table: (?:main\.)?project_versions\b/i.test(e.message)) throw e;
    await db.prepare(schema).run();
    return operation();
  }
}
export function updateVersion(db, space, owner, doc, revision, document, now) {
  const args = [owner, doc.id, revision, doc.workspace];
  const match = `owner=? AND id=? AND revision=? AND ${space}=?`;
  return withHistory(db, async () => {
    const [, write] = await db.batch([
      db
        .prepare(
          `INSERT INTO project_versions(owner,project,revision,document,updated)
        SELECT owner,id,revision,document,updated_at FROM projects WHERE ${match}`,
        )
        .bind(...args),
      db
        .prepare(
          `UPDATE projects SET document=?,revision=revision+1,updated_at=?
        WHERE ${match} RETURNING revision`,
        )
        .bind(document, now, ...args),
      db
        .prepare(
          `DELETE FROM project_versions WHERE owner=? AND project=?
        AND revision <= (SELECT revision-21 FROM projects WHERE owner=? AND id=?)`,
        )
        .bind(owner, doc.id, owner, doc.id),
    ]);
    return { meta: { changes: write.results.length } };
  });
}
export function versionList(db, space, owner, id, workspace) {
  return withHistory(db, async () => {
    const rows = await db
      .prepare(
        `SELECT v.revision,v.document,v.updated
      FROM project_versions v JOIN projects ON v.owner=projects.owner AND v.project=projects.id
      WHERE v.owner=? AND v.project=? AND ${space}=?
      ORDER BY v.revision DESC LIMIT 20`,
      )
      .bind(owner, id, workspace)
      .all();
    return rows.results.map((r) => ({ ...r, document: JSON.parse(r.document) }));
  });
}
