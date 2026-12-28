import { auth } from "@/auth";
import connectDb from "@/lib/db";
import { subscribeToChanges } from "@/lib/realtimeStream";
import User from "@/models/user.model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    const session = await auth();
    if (!session?.user?.id) return new Response(null, { status: 401 });

    await connectDb();
    const account = await User.findById(session.user.id).select("role");
    if (!account) return new Response(null, { status: 401 });

    const encoder = new TextEncoder();
    let stop = () => {};
    const response = new ReadableStream<Uint8Array>({
        start(controller) {
            let closed = false;
            let unsubscribe = () => {};
            stop = () => {
                if (closed) return;
                closed = true;
                clearInterval(heartbeat);
                clearTimeout(expires);
                unsubscribe();
                request.signal.removeEventListener("abort", stop);
                try { controller.close(); } catch {}
            };

            function write(frame: string) {
                if (closed) return;
                try { controller.enqueue(encoder.encode(frame)); } catch { stop(); }
            }
            const userId = String(account._id);
            const heartbeat = setInterval(() => write(": heartbeat\n\n"), 15000);
            const expires = setTimeout(stop, 5 * 60 * 1000);
            write("retry: 1800\n: connected\n\n");
            unsubscribe = subscribeToChanges({
                userId,
                admin: account.role === "admin",
                ready: () => write("event: ready\ndata: {}\n\n"),
                unavailable: () => write("event: unavailable\ndata: {}\n\n"),
                send: event => write(`data: ${JSON.stringify(event)}\n\n`),
            });
            if (closed) {
                unsubscribe();
                return;
            }
            request.signal.addEventListener("abort", stop, { once: true });
            if (request.signal.aborted) stop();
        },
        cancel() { stop(); },
    });

    return new Response(response, {
        headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "private, no-cache, no-store, no-transform",
            "X-Accel-Buffering": "no",
        },
    });
}
