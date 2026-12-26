/**
 * 本地存档层：把游戏逻辑用到的那一小套数据库操作
 * （select / insert / update / delete / eq / and / inArray / isNull / asc）
 * 在浏览器里实现一遍，数据存在 IndexedDB，localStorage 同步一份镜像兜底。
 *
 * - 每个 action 跑完后 api 层会等 IndexedDB 写完才返回，刷新不丢档；
 * - localStorage 镜像是同步写的，就算刚点完就关页面也来得及；
 * - 多个标签页同时开时用 Web Locks 串行化，并靠版本号发现别页的新存档。
 */
import { ALL_TABLES, type ColumnRef, type TableWithColumns } from "./schema";

type RowRecord = Record<string, unknown>;
type Predicate = (row: RowRecord) => boolean;

interface SaveFile {
  version: 1;
  rev: number;
  savedAt: number;
  counters: Record<string, number>;
  tables: Record<string, RowRecord[]>;
}

const LS_SAVE_KEY = "jade-stone-game:save:v1";
const LS_META_KEY = "jade-stone-game:meta:v1";
const IDB_NAME = "jade-stone-game";
const IDB_STORE = "kv";
const IDB_KEY = "save-v1";
/** localStorage 镜像的体积上限，超过就只靠 IndexedDB */
const LS_MIRROR_LIMIT = 4_500_000;

/* ---------------- 条件构造（eq / and / inArray / isNull / asc） ---------------- */

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return a === b;
}

export function eq(column: ColumnRef, value: unknown): Predicate {
  return (row) => valuesEqual(row[column.field], value);
}

export function and(...predicates: Predicate[]): Predicate {
  return (row) => predicates.every((p) => p(row));
}

export function inArray(column: ColumnRef, values: readonly unknown[]): Predicate {
  return (row) => values.some((v) => valuesEqual(row[column.field], v));
}

export function isNull(column: ColumnRef): Predicate {
  return (row) => row[column.field] === null || row[column.field] === undefined;
}

export interface OrderSpec {
  field: string;
  dir: 1 | -1;
}

export function asc(column: ColumnRef): OrderSpec {
  return { field: column.field, dir: 1 };
}

/* ---------------- 存档状态 ---------------- */

class SaveStore {
  tables: Record<string, RowRecord[]> = {};
  counters: Record<string, number> = {};
  rev = 0;
  loaded = false;
  private loadPromise: Promise<void> | null = null;
  private idbWriteTimer: number | undefined;
  private idbWriteChain: Promise<void> = Promise.resolve();
  private pendingIdbPayload: string | null = null;

  constructor() {
    for (const table of ALL_TABLES) this.tables[table.tableName] = [];
    if (typeof window !== "undefined") {
      const flush = () => void this.flushIdb();
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) flush();
      });
    }
  }

  /** 首次使用时从 IndexedDB / localStorage 里挑最新的一份读进来。 */
  ensureLoaded(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    this.loadPromise ??= (async () => {
      const [fromIdb, fromLs] = await Promise.all([
        readIdb().catch(() => null),
        Promise.resolve(readLocalStorage()),
      ]);
      const best = pickNewer(fromIdb, fromLs);
      if (best) this.adopt(best);
      this.loaded = true;
    })();
    return this.loadPromise;
  }

  /**
   * 另一个标签页写了新存档时，重新读进来，避免旧页面把新进度覆盖掉。
   * 靠 localStorage 里的版本号发现（写存档的页面总会更新它）。
   */
  async ensureFresh(): Promise<void> {
    await this.ensureLoaded();
    const metaRev = readMetaRev();
    if (metaRev !== null && metaRev > this.rev) {
      const [fromIdb, fromLs] = await Promise.all([
        readIdb().catch(() => null),
        Promise.resolve(readLocalStorage()),
      ]);
      const best = pickNewer(fromIdb, fromLs);
      if (best && best.rev > this.rev) this.adopt(best);
    }
  }

  private adopt(save: SaveFile): void {
    this.rev = save.rev;
    this.counters = { ...save.counters };
    for (const table of ALL_TABLES) {
      const rows = save.tables[table.tableName] ?? [];
      this.tables[table.tableName] = rows.map((row) =>
        reviveRow(table, row),
      );
    }
  }

  private serialize(): SaveFile {
    const tables: Record<string, RowRecord[]> = {};
    for (const table of ALL_TABLES) {
      tables[table.tableName] = (this.tables[table.tableName] ?? []).map(
        (row) => serializeRow(row),
      );
    }
    return {
      version: 1,
      rev: this.rev,
      savedAt: Date.now(),
      counters: { ...this.counters },
      tables,
    };
  }

  /** 每次写操作后调用：同步镜像到 localStorage，IndexedDB 合并写入。 */
  persistSoon(): void {
    this.rev += 1;
    const payload = JSON.stringify(this.serialize());
    try {
      if (payload.length <= LS_MIRROR_LIMIT) {
        window.localStorage.setItem(LS_SAVE_KEY, payload);
      } else {
        window.localStorage.removeItem(LS_SAVE_KEY);
      }
      window.localStorage.setItem(
        LS_META_KEY,
        JSON.stringify({ rev: this.rev, savedAt: Date.now() }),
      );
    } catch {
      /* localStorage 满了或被禁用：还有 IndexedDB */
    }
    this.pendingIdbPayload = payload;
    window.clearTimeout(this.idbWriteTimer);
    this.idbWriteTimer = window.setTimeout(() => void this.flushIdb(), 200);
  }

  /** 等 IndexedDB 真正写完（api 层在每个 action 结束后调用）。 */
  async flushIdb(): Promise<void> {
    window.clearTimeout(this.idbWriteTimer);
    const payload = this.pendingIdbPayload;
    if (payload !== null) {
      this.pendingIdbPayload = null;
      this.idbWriteChain = this.idbWriteChain
        .then(() => writeIdb(payload))
        .catch(() => {
          /* IndexedDB 不可用时 localStorage 镜像还在 */
        });
    }
    await this.idbWriteChain;
  }
}

function serializeRow(row: RowRecord): RowRecord {
  const out: RowRecord = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = value instanceof Date ? value.toISOString() : value;
  }
  return out;
}

function reviveRow(
  table: { dateFields: readonly string[] },
  row: RowRecord,
): RowRecord {
  const out: RowRecord = { ...row };
  for (const field of table.dateFields) {
    const value = out[field];
    if (typeof value === "string") {
      const date = new Date(value);
      out[field] = Number.isNaN(date.getTime()) ? null : date;
    }
  }
  return out;
}

function parseSave(raw: string | null): SaveFile | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<SaveFile>;
    if (
      data.version !== 1 ||
      typeof data.rev !== "number" ||
      typeof data.tables !== "object" ||
      data.tables === null
    ) {
      return null;
    }
    return {
      version: 1,
      rev: data.rev,
      savedAt: typeof data.savedAt === "number" ? data.savedAt : 0,
      counters:
        typeof data.counters === "object" && data.counters !== null
          ? data.counters
          : {},
      tables: data.tables as Record<string, RowRecord[]>,
    };
  } catch {
    return null;
  }
}

function pickNewer(a: SaveFile | null, b: SaveFile | null): SaveFile | null {
  if (!a) return b;
  if (!b) return a;
  if (a.rev !== b.rev) return a.rev > b.rev ? a : b;
  return a.savedAt >= b.savedAt ? a : b;
}

function readLocalStorage(): SaveFile | null {
  try {
    const raw = window.localStorage.getItem(LS_SAVE_KEY);
    const parsed = parseSave(raw);
    if (raw && !parsed) {
      // 存档损坏时把原文留一份备份再开新档，不悄悄吞掉
      try {
        window.localStorage.setItem(
          `${LS_SAVE_KEY}:corrupt-${Date.now()}`,
          raw,
        );
      } catch {
        /* 备份失败就算了 */
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

function readMetaRev(): number | null {
  try {
    const raw = window.localStorage.getItem(LS_META_KEY);
    if (!raw) return null;
    const meta = JSON.parse(raw) as { rev?: unknown };
    return typeof meta.rev === "number" ? meta.rev : null;
  } catch {
    return null;
  }
}

/* ---------------- IndexedDB 小封装 ---------------- */

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(IDB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readIdb(): Promise<SaveFile | null> {
  if (!window.indexedDB) return null;
  const db = await openIdb();
  try {
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const request = tx.objectStore(IDB_STORE).get(IDB_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return parseSave(typeof raw === "string" ? raw : null);
  } finally {
    db.close();
  }
}

async function writeIdb(payload: string): Promise<void> {
  if (!window.indexedDB) return;
  const db = await openIdb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(payload, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/* ---------------- 查询构造器 ---------------- */

const store = new SaveStore();

export function ensureSaveLoaded(): Promise<void> {
  return store.ensureFresh();
}

export function flushSave(): Promise<void> {
  return store.flushIdb();
}

function cloneRow<Row>(row: RowRecord): Row {
  const out: RowRecord = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = value instanceof Date ? new Date(value.getTime()) : value;
  }
  return out as Row;
}

function stripUndefined(values: RowRecord): RowRecord {
  const out: RowRecord = {};
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

class SelectQuery<Row> implements PromiseLike<Row[]> {
  private predicate: Predicate | null = null;
  private order: OrderSpec | null = null;

  constructor(private table: TableWithColumns<Row>) {}

  where(predicate: Predicate): this {
    this.predicate = predicate;
    return this;
  }

  orderBy(order: OrderSpec): this {
    this.order = order;
    return this;
  }

  private run(): Row[] {
    let rows = [...(store.tables[this.table.tableName] ?? [])];
    if (this.predicate) rows = rows.filter(this.predicate);
    if (this.order) {
      const { field, dir } = this.order;
      rows.sort((a, b) => {
        const av = a[field];
        const bv = b[field];
        const an = av instanceof Date ? av.getTime() : av;
        const bn = bv instanceof Date ? bv.getTime() : bv;
        if (typeof an === "number" && typeof bn === "number") {
          return (an - bn) * dir;
        }
        return String(an ?? "").localeCompare(String(bn ?? "")) * dir;
      });
    }
    return rows.map((row) => cloneRow<Row>(row));
  }

  then<TResult1 = Row[], TResult2 = never>(
    onfulfilled?:
      | ((value: Row[]) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
      | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve()
      .then(() => this.run())
      .then(onfulfilled, onrejected);
  }
}

class InsertValues<Row> implements PromiseLike<void> {
  constructor(
    private table: TableWithColumns<Row>,
    private values: Partial<Row>[],
  ) {}

  private run(onConflictField: string | null): Row[] {
    const rows = store.tables[this.table.tableName] ?? [];
    store.tables[this.table.tableName] = rows;
    const inserted: Row[] = [];
    for (const value of this.values) {
      const row: RowRecord = {
        ...(this.table.defaults() as RowRecord),
        ...stripUndefined(value as RowRecord),
      };
      if (this.table.autoId) {
        if (typeof row.id !== "number") {
          const next = (store.counters[this.table.tableName] ?? 0) + 1;
          store.counters[this.table.tableName] = next;
          row.id = next;
        } else {
          store.counters[this.table.tableName] = Math.max(
            store.counters[this.table.tableName] ?? 0,
            row.id,
          );
        }
      }
      if (onConflictField !== null) {
        const exists = rows.some((r) =>
          valuesEqual(r[onConflictField], row[onConflictField]),
        );
        if (exists) continue;
      } else if (this.table.tableName === "charityProjects") {
        if (rows.some((r) => r.projectKey === row.projectKey)) {
          throw new Error("这个慈善项目已经建好啦");
        }
      } else if (this.table.tableName === "player") {
        if (rows.some((r) => r.id === row.id)) {
          throw new Error("玩家已经初始化啦");
        }
      }
      rows.push(row);
      inserted.push(cloneRow<Row>(row));
    }
    if (inserted.length > 0) store.persistSoon();
    return inserted;
  }

  returning(): Promise<Row[]> {
    return Promise.resolve().then(() => this.run(null));
  }

  onConflictDoNothing(options: { target: ColumnRef }): Promise<void> {
    return Promise.resolve().then(() => {
      this.run(options.target.field);
    });
  }

  then<TResult1 = void, TResult2 = never>(
    onfulfilled?:
      | ((value: void) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
      | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve()
      .then(() => {
        this.run(null);
      })
      .then(onfulfilled, onrejected);
  }
}

class UpdateSet<Row> implements PromiseLike<void> {
  private predicate: Predicate | null = null;

  constructor(
    private table: TableWithColumns<Row>,
    private values: Partial<Row>,
  ) {}

  where(predicate: Predicate): this {
    this.predicate = predicate;
    return this;
  }

  private run(): Row[] {
    const rows = store.tables[this.table.tableName] ?? [];
    const patch = stripUndefined(this.values as RowRecord);
    const updated: Row[] = [];
    for (const row of rows) {
      if (this.predicate && !this.predicate(row)) continue;
      Object.assign(row, patch);
      updated.push(cloneRow<Row>(row));
    }
    if (updated.length > 0) store.persistSoon();
    return updated;
  }

  returning(): Promise<Row[]>;
  returning<Fields extends Record<string, ColumnRef>>(
    fields: Fields,
  ): Promise<Array<{ [K in keyof Fields]: Row[keyof Row] }>>;
  returning(
    fields?: Record<string, ColumnRef>,
  ): Promise<Array<Row | RowRecord>> {
    return Promise.resolve().then(() => {
      const updated = this.run();
      if (!fields) return updated;
      return updated.map((row) => {
        const out: RowRecord = {};
        for (const [key, column] of Object.entries(fields)) {
          out[key] = (row as RowRecord)[column.field];
        }
        return out;
      });
    });
  }

  then<TResult1 = void, TResult2 = never>(
    onfulfilled?:
      | ((value: void) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
      | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve()
      .then(() => {
        this.run();
      })
      .then(onfulfilled, onrejected);
  }
}

export class LocalDb {
  select(): { from: <Row>(table: TableWithColumns<Row>) => SelectQuery<Row> } {
    return {
      from: <Row>(table: TableWithColumns<Row>) => new SelectQuery(table),
    };
  }

  insert<Row>(table: TableWithColumns<Row>): {
    values: (value: Partial<Row> | Partial<Row>[]) => InsertValues<Row>;
  } {
    return {
      values: (value) =>
        new InsertValues(table, Array.isArray(value) ? value : [value]),
    };
  }

  update<Row>(table: TableWithColumns<Row>): {
    set: (values: Partial<Row>) => UpdateSet<Row>;
  } {
    return { set: (values) => new UpdateSet(table, values) };
  }

  delete<Row>(table: TableWithColumns<Row>): Promise<void> {
    return Promise.resolve().then(() => {
      if ((store.tables[table.tableName] ?? []).length > 0) {
        store.tables[table.tableName] = [];
        store.persistSoon();
      }
    });
  }
}

export const localDb = new LocalDb();
