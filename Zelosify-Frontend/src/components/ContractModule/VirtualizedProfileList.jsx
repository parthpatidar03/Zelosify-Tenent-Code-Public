"use client";

import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import ProfileCard from "./ProfileCard";

/**
 * Renders a list of hiring-manager ProfileCards.
 *
 * Per the checklist ("Table virtualization for >50 records"), this only pays the
 * virtualization cost when it's warranted: at or below the threshold it renders
 * the cards normally; above it, it windows them with @tanstack/react-virtual so
 * hundreds of profiles never mount hundreds of DOM nodes at once.
 */

const VIRTUALIZE_THRESHOLD = 50;
const ESTIMATED_CARD_HEIGHT = 260; // px, incl. gap

export default function VirtualizedProfileList({
  profiles,
  onShortlist,
  onReject,
  actioningProfileId,
}) {
  const parentRef = useRef(null);
  const shouldVirtualize = profiles.length > VIRTUALIZE_THRESHOLD;

  const virtualizer = useVirtualizer({
    count: profiles.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ESTIMATED_CARD_HEIGHT,
    overscan: 6,
    enabled: shouldVirtualize,
  });

  if (!shouldVirtualize) {
    return (
      <div className="flex flex-col gap-4">
        {profiles.map((p) => (
          <ProfileCard
            key={p.id}
            profile={p}
            onShortlist={onShortlist}
            onReject={onReject}
            isActioning={actioningProfileId === p.id}
          />
        ))}
      </div>
    );
  }

  return (
    <div ref={parentRef} className="max-h-[70vh] overflow-auto">
      <div
        style={{ height: virtualizer.getTotalSize(), position: "relative", width: "100%" }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const p = profiles[virtualRow.index];
          return (
            <div
              key={p.id}
              ref={virtualizer.measureElement}
              data-index={virtualRow.index}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualRow.start}px)`,
                paddingBottom: "1rem",
              }}
            >
              <ProfileCard
                profile={p}
                onShortlist={onShortlist}
                onReject={onReject}
                isActioning={actioningProfileId === p.id}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
