/**
 * 界面调用游戏逻辑的入口。表面上和远程接口一样是
 * `api.buyOffer({ offerId })` 这样的异步函数，实际上直接在浏览器里
 * 执行 game/actions.ts 里的本地函数，存档保存在这台设备上。
 *
 * 所有调用排成一队串行执行，避免心跳、擦石上报和买石同时改存档打架；
 * 多个标签页之间再用 Web Locks 串行化（不支持的浏览器自动跳过）。
 */
import type { z } from "zod";
import type { ActionDefinition } from "./game/runtime";

type Actions = typeof import("./game/actions").Actions;

/** 从 api 客户端函数的签名里取请求/响应类型，如 ApiResponse<typeof api, "getState"> */
export type ApiRequest<T, K extends keyof T> =
  T[K] extends (args: infer Args) => unknown ? Args : never;

export type ApiResponse<T, K extends keyof T> =
  T[K] extends (args: never) => Promise<infer Result> ? Result : never;

type ApiClient = {
  [K in keyof Actions]: (
    args: z.infer<Actions[K]["request"]>,
  ) => Promise<z.infer<Actions[K]["response"]>>;
};

let actionsPromise: Promise<typeof import("./game/actions")> | null = null;
let dbPromise: Promise<typeof import("./game/db")> | null = null;

function loadActions() {
  actionsPromise ??= import("./game/actions");
  return actionsPromise;
}

function loadDb() {
  dbPromise ??= import("./game/db");
  return dbPromise;
}

async function runAction(name: string, args: unknown): Promise<unknown> {
  const [{ Actions }, db] = await Promise.all([loadActions(), loadDb()]);
  const action = Actions[name as keyof typeof Actions] as
    | ActionDefinition<z.ZodType, z.ZodType>
    | undefined;
  if (!action) throw new Error("这个操作不存在，再试一次");

  const execute = async (): Promise<unknown> => {
    await db.ensureSaveLoaded();
    let parsedArgs: unknown;
    try {
      parsedArgs = action.request.parse(args ?? {});
    } catch {
      throw new Error("参数不对，再试一次");
    }
    try {
      const result = await action.handler(
        { db: () => db.localDb, invalidateQueries: () => {} },
        parsedArgs,
      );
      return action.response.parse(result);
    } finally {
      // 不管成功还是中途报错，已经发生的改动都要落盘，和逐条写库一致
      await db.flushSave();
    }
  };

  if (navigator.locks) {
    return navigator.locks.request("jade-stone-game-save", execute);
  }
  return execute();
}

let queue: Promise<unknown> = Promise.resolve();

function callAction(name: string, args: unknown): Promise<unknown> {
  const run = queue.then(
    () => runAction(name, args),
    () => runAction(name, args),
  );
  // 队列本身吞掉错误，下一个调用照常执行；错误只抛给这次的调用方
  queue = run.catch(() => {});
  return run;
}

export const api = new Proxy({} as ApiClient, {
  get(_target, prop) {
    if (typeof prop !== "string") return undefined;
    return (args: unknown) => callAction(prop, args);
  },
});
