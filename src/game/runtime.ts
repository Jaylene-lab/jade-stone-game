/**
 * 浏览器版 action 运行时：每个 action 还是「请求 schema + 响应 schema +
 * handler」的形状，只是 handler 直接在页面里跑，数据落在本地存档（db.ts），
 * 不再经过任何服务器。api.ts 负责排队执行、校验和落盘。
 */
import type { z } from "zod";
import type { LocalDb } from "./db";

export { z } from "zod";

export interface Ctx {
  /** T 只是标注调用方以为的表结构，本地存档不分表结构版本 */
  db<T = unknown>(): LocalDb & { readonly __schema?: T };
  /** 界面层自己会在 mutation 后刷新状态，这里保留为空操作 */
  invalidateQueries: () => void;
}

export interface ActionDefinition<
  RequestSchema extends z.ZodType,
  ResponseSchema extends z.ZodType,
> {
  description: string;
  request: RequestSchema;
  response: ResponseSchema;
  handler: (
    ctx: Ctx,
    args: z.infer<RequestSchema>,
  ) => Promise<z.infer<ResponseSchema>>;
}

export type ActionsModule = Record<
  string,
  ActionDefinition<z.ZodType, z.ZodType>
>;

export function defineAction<
  RequestSchema extends z.ZodType,
  ResponseSchema extends z.ZodType,
>(
  definition: ActionDefinition<RequestSchema, ResponseSchema>,
): ActionDefinition<RequestSchema, ResponseSchema> {
  return definition;
}
