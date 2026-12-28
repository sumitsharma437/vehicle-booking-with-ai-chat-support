"use client";

import { useRealtimeOnline } from "@/hooks/useLiveRefresh";

export default function LiveStatus() {
    const online = useRealtimeOnline();
    return (
        <span role="status" className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700">
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${online ? "bg-teal-500" : "bg-amber-400"}`} />
            {online ? "Live updates" : "Connecting"}
        </span>
    );
}
