"use client";

import { useState } from "react";
import { Bookmark, Sparkles } from "lucide-react";
import { WatchlistRecommendations } from "@/components/WatchlistRecommendations";
import {
  WatchlistTable,
  type WatchlistTableRow,
} from "@/components/WatchlistTable";

type TabId = "watchlist" | "recommendations";

export function WatchlistTabs({
  initialItems,
}: {
  initialItems: WatchlistTableRow[];
}) {
  const [activeTab, setActiveTab] = useState<TabId>("watchlist");
  const [items, setItems] = useState<WatchlistTableRow[]>(
    Array.isArray(initialItems) ? initialItems : [],
  );

  const handleAddedFromRecommendations = (newItem: WatchlistTableRow) => {
    setItems((prev) => {
      if (prev.some((row) => row.id === newItem.id)) return prev;
      return [newItem, ...prev];
    });
  };

  return (
    <div className="space-y-6">
      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Watchlist sections"
        className="inline-flex rounded-full border border-white/10 bg-zinc-900/80 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "watchlist"}
          onClick={() => setActiveTab("watchlist")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
            activeTab === "watchlist"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Bookmark className="h-4 w-4" />
          My Watchlist
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === "watchlist"
                ? "bg-white/20 text-white"
                : "bg-white/10 text-zinc-300"
            }`}
          >
            {items.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "recommendations"}
          onClick={() => setActiveTab("recommendations")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
            activeTab === "recommendations"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Recommendations
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "watchlist" ? (
        <WatchlistTable
          initialItems={items}
          items={items}
          onItemsChange={setItems}
        />
      ) : (
        <WatchlistRecommendations
          watchlistItems={items}
          onAddedToWatchlist={handleAddedFromRecommendations}
        />
      )}
    </div>
  );
}
