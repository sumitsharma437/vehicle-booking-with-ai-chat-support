"use client";

import { useEffect, useEffectEvent, useSyncExternalStore } from "react";
import type { RealtimeEvent, RealtimeTopic } from "@/lib/realtimeEvents";

type Signal = RealtimeEvent | { topic: "resync" };
const updates = new EventTarget();
const connection = new EventTarget();
let online = false;

function setOnline(value: boolean) {
    if (online === value) return;
    online = value;
    connection.dispatchEvent(new Event("change"));
}

function publish(signal: Signal) {
    updates.dispatchEvent(new CustomEvent<Signal>("change", { detail: signal }));
}

export function useRealtimeConnection(enabled: boolean) {
    useEffect(() => {
        if (!enabled) return;
        const source = new EventSource("/api/realtime");
        source.addEventListener("ready", () => {
            setOnline(true);
            publish({ topic: "resync" });
        });
        source.addEventListener("unavailable", () => setOnline(false));
        source.onmessage = ({ data }) => {
            try { publish(JSON.parse(data) as RealtimeEvent); } catch {}
        };
        source.onerror = () => setOnline(false);
        return () => {
            source.close();
            setOnline(false);
        };
    }, [enabled]);
}

function subscribeConnection(notify: () => void) {
    connection.addEventListener("change", notify);
    return () => connection.removeEventListener("change", notify);
}

export function useRealtimeOnline() {
    return useSyncExternalStore(subscribeConnection, () => online, () => false);
}

export default function useLiveRefresh(
    topics: readonly RealtimeTopic[],
    refresh: (signal: AbortSignal) => Promise<unknown>,
    { enabled = true, key = "", bookingId, debounceMs = 150, fallbackMs = 12000 }: {
        enabled?: boolean;
        key?: string | number;
        bookingId?: string;
        debounceMs?: number;
        fallbackMs?: number;
    } = {},
) {
    const run = useEffectEvent(refresh);
    const matches = useEffectEvent((event: Signal) => event.topic === "resync" ||
        (topics.includes(event.topic) && (!bookingId || !event.bookingId || bookingId === event.bookingId)));

    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        let running = false;
        let pending = false;

        async function load() {
            if (controller.signal.aborted) return;
            if (running) {
                pending = true;
                return;
            }
            running = true;
            try {
                await run(controller.signal);
            } catch {
                // Each screen keeps its last result or shows its own loading error.
            } finally {
                running = false;
                if (pending && !controller.signal.aborted) {
                    pending = false;
                    enqueue();
                }
            }
        }

        function enqueue() {
            if (timer !== undefined || controller.signal.aborted) return;
            timer = setTimeout(() => {
                timer = undefined;
                void load();
            }, debounceMs);
        }
        const handleChange = (message: Event) => {
            if (matches((message as CustomEvent<Signal>).detail)) enqueue();
        };
        const onFocus = () => {
            if (document.visibilityState === "visible") enqueue();
        };
        updates.addEventListener("change", handleChange);
        document.addEventListener("visibilitychange", onFocus);
        const fallback = setInterval(() => {
            if (!online && document.visibilityState === "visible") enqueue();
        }, fallbackMs);
        void load();
        return () => {
            controller.abort();
            clearTimeout(timer);
            clearInterval(fallback);
            updates.removeEventListener("change", handleChange);
            document.removeEventListener("visibilitychange", onFocus);
        };
    }, [enabled, key, debounceMs, fallbackMs]);
}
