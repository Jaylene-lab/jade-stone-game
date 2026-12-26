import { useState } from "react";
import { Coins, Globe2, Landmark, Sparkles } from "lucide-react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { AuctionHall, type AuctionSound } from "./AuctionHall";
import {
  MAX_MUSEUM_LEVEL,
  donorTitle,
  museumLevelInfo,
  museumSlots,
  type FieldBatchMode,
} from "./game/catalog";
import { Charity, type CharityRow } from "./Charity";
import { WorldJadeMap } from "./WorldJadeMap";
import type {
  AppraisalHandlers,
  AppraisalProgress,
  AppraisalRecord,
} from "./Appraisal";

type Auction = ApiResponse<typeof api, "getState">["auction"];
type BidResult = ApiResponse<typeof api, "placeAuctionBid">;
type BuyoutResult = ApiResponse<typeof api, "buyoutAuction">;
type GiveUpResult = ApiResponse<typeof api, "giveUpAuction">;
type DonateResult = ApiResponse<typeof api, "donate">;

interface MarketProps {
  coins: number;
  gameDay: number;
  auction: Auction;
  museumLevel: number;
  totalDonated: number;
  totalSpent: number;
  charity: CharityRow[];
  fmt: (n: number) => string;
  bidding: boolean;
  buyingBatch: boolean;
  upgrading: boolean;
  donating: boolean;
  onBid: (amount: number) => Promise<BidResult>;
  onBuyout: () => Promise<BuyoutResult>;
  onGiveUp: () => Promise<GiveUpResult>;
  onAuctionSound?: (kind: AuctionSound) => void;
  onBuyBatch: (fieldKey: string, mode: FieldBatchMode) => void;
  onUpgrade: () => void;
  onDonate: (amount: number, projectKey: string) => Promise<DonateResult>;
  onGoGrind: (pieceId: number) => void;
  onGoMuseum: () => void;
  appraisalProgress?: AppraisalProgress;
  appraisalRecords?: AppraisalRecord[];
  appraisalHandlers?: AppraisalHandlers;
  onGoGrowth?: () => void;
}

export function Market({
  coins,
  gameDay,
  auction,
  museumLevel,
  totalDonated,
  totalSpent,
  charity,
  fmt,
  bidding,
  buyingBatch,
  upgrading,
  donating,
  onBid,
  onBuyout,
  onGiveUp,
  onAuctionSound,
  onBuyBatch,
  onUpgrade,
  onDonate,
  onGoGrind,
  onGoMuseum,
  appraisalProgress,
  appraisalRecords,
  appraisalHandlers,
  onGoGrowth,
}: MarketProps) {
  const [confirmUpgrade, setConfirmUpgrade] = useState(false);

  const nextLevel =
    museumLevel < MAX_MUSEUM_LEVEL ? museumLevelInfo(museumLevel + 1) : null;
  const title = donorTitle(totalDonated);

  return (
    <section aria-label="玉市">
      <h2 className="font-display mt-5 text-xl font-semibold">玉市 · 花钱的地方</h2>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        金币攒着只是个数字，花出去才叫排面：抢标王、包名坑、扩建博物馆，或者捐出去得个善人称号。
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        <span className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 ring-1 ring-[var(--border)]">
          <Coins className="h-3.5 w-3.5 text-[var(--gold)]" aria-hidden />
          手头 {fmt(coins)} 金币
        </span>
        {totalSpent > 0 && (
          <span className="rounded-full bg-[var(--surface)] px-2.5 py-1 ring-1 ring-[var(--border)]">
            已在玉市花掉 {fmt(totalSpent)}
          </span>
        )}
        {title && (
          <span className="rounded-full bg-[#8e2f28] px-2.5 py-1 font-display font-bold tracking-wider text-amber-100">
            {title}
          </span>
        )}
      </div>

      {/* ---------- 每日标王拍卖：拍卖厅现场 ---------- */}
      <AuctionHall
        coins={coins}
        gameDay={gameDay}
        auction={auction}
        fmt={fmt}
        bidding={bidding}
        onBid={onBid}
        onBuyout={onBuyout}
        onGiveUp={onGiveUp}
        onGoGrind={onGoGrind}
        onSound={onAuctionSound}
        appraisalProgress={appraisalProgress}
        appraisalRecords={appraisalRecords}
        appraisalHandlers={appraisalHandlers}
        onGoGrowth={onGoGrowth}
      />

      {/* ---------- 世界地图包场 ---------- */}
      <h3 className="font-display mt-6 flex items-center gap-1.5 text-lg font-semibold">
        <Globe2 className="h-5 w-5 text-[var(--accent)]" aria-hidden />
        世界地图包场
      </h3>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        玉不止缅甸有：新疆和田、日本糸鱼川、危地马拉莫塔瓜、加拿大碧玉、新西兰青玉……
        全球 36 个玉石产地都标在地图上了。点一个产地，整批包下它的大料，送到擦石台。想包几次包几次。
      </p>
      <WorldJadeMap
        coins={coins}
        fmt={fmt}
        buyingBatch={buyingBatch}
        onBuyBatch={onBuyBatch}
      />

      {/* ---------- 博物馆扩建 ---------- */}
      <h3 className="font-display mt-6 flex items-center gap-1.5 text-lg font-semibold">
        <Landmark className="h-5 w-5 text-[var(--accent)]" aria-hidden />
        博物馆扩建
      </h3>
      <div className="mt-3 rounded-3xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <p className="text-sm">
          现在是
          <span className="font-display text-base font-bold">
            「{museumLevelInfo(museumLevel).name}」
          </span>
          ，{museumSlots(museumLevel)} 个展台
          {museumLevel > 0 && `，已扩建 ${museumLevel} 层`}。
        </p>
        {nextLevel ? (
          <>
            <p className="mt-1.5 text-sm leading-snug text-[var(--dim)]">
              扩建到「{nextLevel.name}」：{nextLevel.desc}
              展台变成 {museumSlots(nextLevel.level)} 个，游客留下的金币也多 8%。
            </p>
            {confirmUpgrade ? (
              <div className="mt-3 flex items-center gap-2">
                <span className="flex-1 text-sm">
                  花 {fmt(nextLevel.cost)} 金币扩建？
                </span>
                <button
                  type="button"
                  disabled={upgrading}
                  onClick={() => {
                    setConfirmUpgrade(false);
                    onUpgrade();
                  }}
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
                >
                  扩！
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmUpgrade(false)}
                  className="rounded-full bg-[var(--surface-2)] px-4 py-2 text-sm font-medium"
                >
                  算了
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={coins < nextLevel.cost || upgrading}
                onClick={() => setConfirmUpgrade(true)}
                className="mt-3 w-full rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)] transition active:scale-[0.99] disabled:opacity-45"
              >
                {coins >= nextLevel.cost
                  ? `扩建到「${nextLevel.name}」· ${fmt(nextLevel.cost)} 金币`
                  : `扩建要 ${fmt(nextLevel.cost)}，还差 ${fmt(nextLevel.cost - coins)}`}
              </button>
            )}
          </>
        ) : (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[var(--dim)]">
            <Sparkles className="h-4 w-4 text-[var(--gold)]" aria-hidden />
            已经扩到顶啦——翡翠圣殿，八间展厅，扩无可扩。
          </p>
        )}
        <button
          type="button"
          onClick={onGoMuseum}
          className="mt-2.5 text-sm font-medium text-[var(--accent)] underline-offset-2 hover:underline"
        >
          去博物馆看看现在的样子
        </button>
      </div>

      {/* ---------- 善行长廊：慈善工程 ---------- */}
      <Charity
        coins={coins}
        totalDonated={totalDonated}
        charity={charity}
        fmt={fmt}
        donating={donating}
        onDonate={onDonate}
      />

      <p className="mt-5 text-center text-xs text-[var(--dim)]">
        钱花出去才叫钱。花完了没关系，石摊每天还有一块免费的。
      </p>
    </section>
  );
}
