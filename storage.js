export function sqliteStorage(db) {
  return {
    first: (sql, ...args) => db.prepare(sql).get(...args),
    all: (sql, ...args) => db.prepare(sql).all(...args),
    run: (sql, ...args) => db.prepare(sql).run(...args)
  };
}

export function d1Storage(db) {
  return {
    first: (sql, ...args) => db.prepare(sql).bind(...args).first(),
    all: async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results,
    run: (sql, ...args) => db.prepare(sql).bind(...args).run()
  };
}
