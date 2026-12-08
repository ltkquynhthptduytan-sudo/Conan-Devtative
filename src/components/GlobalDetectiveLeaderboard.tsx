import React, { useState } from 'react';
import { Trophy, RefreshCw, Award, User } from 'lucide-react';
import { CURRENT_PLAYER_LEADERBOARD_ID, LeaderboardEntry } from '../data/leaderboardServer';

interface GlobalDetectiveLeaderboardProps {
  entries: LeaderboardEntry[];
  onRefresh: () => void;
}

export const GlobalDetectiveLeaderboard: React.FC<GlobalDetectiveLeaderboardProps> = ({
  entries,
  onRefresh,
}) => {
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [brokenAvatarIds, setBrokenAvatarIds] = useState<Record<string, boolean>>({});

  const topTen = entries.slice(0, 10);
  const playerIndex = entries.findIndex(
    (entry) => entry.isCurrentUser || entry.id === CURRENT_PLAYER_LEADERBOARD_ID
  );
  const playerEntry = playerIndex >= 0 ? entries[playerIndex] : null;
  const isPlayerInTopTen = playerIndex >= 0 && playerIndex < 10;

  const handleRefresh = () => {
    setIsRefreshing(true);
    onRefresh();
    window.setTimeout(() => {
      setIsRefreshing(false);
    }, 280);
  };

  const renderRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/60 text-amber-300 flex items-center justify-center font-mono font-black text-xs tabular-nums shrink-0">
          #1
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-8 h-8 rounded-lg bg-slate-300/15 border border-slate-300/45 text-slate-200 flex items-center justify-center font-mono font-black text-xs tabular-nums shrink-0">
          #2
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-400/50 text-orange-300 flex items-center justify-center font-mono font-black text-xs tabular-nums shrink-0">
          #3
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 flex items-center justify-center font-mono font-bold text-xs tabular-nums shrink-0">
        #{rank}
      </div>
    );
  };

  const renderRow = (entry: LeaderboardEntry, rankNumber: number) => {
    const isSelf = Boolean(entry.isCurrentUser || entry.id === CURRENT_PLAYER_LEADERBOARD_ID);
    const showFallbackIcon = !entry.avatarUrl || brokenAvatarIds[entry.id];

    return (
      <div
        key={entry.id}
        className={`flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 rounded-xl border transition-colors ${
          isSelf
            ? 'bg-red-950/35 border-red-500/60'
            : 'bg-slate-950/75 border-slate-800/90 hover:border-slate-700'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          {renderRankBadge(rankNumber)}

          <div className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center">
            {showFallbackIcon ? (
              <User className="w-4 h-4 text-slate-400" />
            ) : (
              <img
                src={entry.avatarUrl}
                alt={entry.username}
                referrerPolicy="no-referrer"
                onError={() => {
                  setBrokenAvatarIds((prev) => ({ ...prev, [entry.id]: true }));
                }}
                className="w-full h-full object-cover"
              />
            )}
          </div>

          <div className="min-w-0 flex-1 text-left">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`text-xs sm:text-sm font-bold truncate ${
                  isSelf ? 'text-amber-300' : 'text-white'
                }`}
              >
                {entry.username}
              </span>
              {isSelf && (
                <span className="text-[11px] font-semibold text-red-400 shrink-0">(Bạn)</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
              <span className="truncate">{entry.rankTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{entry.characterName}</span>
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-300 whitespace-nowrap">
            {entry.casesSolvedCount} vụ án
          </div>
          <div className="font-mono tabular-nums text-[10px] sm:text-[11px] text-slate-400 whitespace-nowrap">
            {entry.totalCoinsEarned.toLocaleString('vi-VN')} xu
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Global Detective Leaderboard"
      className="w-full max-w-4xl mt-8 bg-slate-900/85 backdrop-blur-md border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl text-left"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-slate-800">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="p-2.5 bg-amber-500/15 border border-amber-500/40 rounded-xl shrink-0">
            <Trophy className="w-5 h-5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white tracking-wide truncate">
              Global Detective Leaderboard
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate">
              Top 10 thám tử có số vụ án hoàn thành cao nhất · Lưu trữ máy chủ cục bộ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
          title="Đồng bộ lại dữ liệu bảng xếp hạng từ máy chủ cục bộ"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Top 10 List */}
      <div className="space-y-2">
        {topTen.map((entry, idx) => renderRow(entry, idx + 1))}
      </div>

      {/* Player's own standing outside Top 10 */}
      {!isPlayerInTopTen && playerEntry && (
        <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <Award className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>Thứ hạng hiện tại của bạn — Hãy phá thêm vụ án để lọt vào Top 10</span>
          </div>
          {renderRow(playerEntry, playerIndex + 1)}
        </div>
      )}
    </section>
  );
};
