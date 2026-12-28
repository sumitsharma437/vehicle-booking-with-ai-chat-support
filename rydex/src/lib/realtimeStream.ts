import type { mongo } from "mongoose";
import connectDb from "@/lib/db";
import type { RealtimeEvent } from "@/lib/realtimeEvents";

type Subscriber = {
    userId: string;
    admin: boolean;
    send: (event: RealtimeEvent) => void;
    ready: () => void;
    unavailable: () => void;
};
type Change = mongo.ChangeStreamDocument<mongo.Document>;

const subscribers = new Set<Subscriber>();
let stream: mongo.ChangeStream<mongo.Document> | undefined;
let watching = false;
let connected = false;
let retry: ReturnType<typeof setTimeout> | undefined;

const collections = ["users", "vehicles", "bookings", "chatmessages", "partnerdocs", "partnerbanks"];
const profileFields = new Set([
    "name", "role", "email", "isEmailVerified", "mobileNumber", "partnerOnBoardingSteps",
    "partnerStatus", "rejectionReason", "videoKycStatus", "videoKycRoomId", "videoKycRejectionReason",
]);

function send(event: RealtimeEvent, audience: (subscriber: Subscriber) => boolean) {
    for (const subscriber of subscribers) {
        if (audience(subscriber)) subscriber.send(event);
    }
}

async function publish(change: Change, database: mongo.Db) {
    if (!("documentKey" in change) || !("ns" in change)) return;

    const documentId = String(change.documentKey._id);
    const document = "fullDocument" in change ? change.fullDocument : null;
    const updated = "updateDescription" in change
        ? [...Object.keys(change.updateDescription.updatedFields ?? {}), ...(change.updateDescription.removedFields ?? [])]
        : null;
    const isAdmin = (subscriber: Subscriber) => subscriber.admin;
    const isAccount = (subscriber: Subscriber) => subscriber.userId === documentId;
    const isOwner = (subscriber: Subscriber) => subscriber.userId === String(document?.owner);
    const everyone = () => true;

    switch (change.ns.coll) {
        case "users":
            if (!updated || updated.some(field => profileFields.has(field))) {
                send({ topic: "profile" }, isAccount);
                send({ topic: "admin" }, isAdmin);
            }
            if (change.operationType === "delete" || (document?.role === "partner" && (
                !updated || updated.some(field => field === "role" || field === "partnerStatus" ||
                    field === "isOnline" || field === "location" || field.startsWith("location."))
            ))) send({ topic: "nearby" }, everyone);
            break;
        case "vehicles":
            send({ topic: "admin" }, isAdmin);
            send({ topic: "vehicle" }, isOwner);
            send({ topic: "nearby" }, everyone);
            break;
        case "partnerdocs":
        case "partnerbanks":
            send({ topic: "admin" }, isAdmin);
            break;
        case "bookings": {
            const isParticipant = (subscriber: Subscriber) =>
                subscriber.userId === String(document?.user) || subscriber.userId === String(document?.driver);
            send({ topic: "bookings", bookingId: documentId }, isParticipant);
            send({ topic: "earnings" }, subscriber => subscriber.admin || isParticipant(subscriber));
            break;
        }
        case "chatmessages": {
            if (change.operationType !== "insert" || !document?.bookingId) break;
            const booking = await database.collection("bookings").findOne(
                { _id: document.bookingId },
                { projection: { user: 1, driver: 1 }, maxTimeMS: 3000 },
            );
            if (booking) {
                send({ topic: "chat", bookingId: String(booking._id) }, subscriber =>
                    subscriber.userId === String(booking.user) || subscriber.userId === String(booking.driver));
            }
            break;
        }
    }
}

async function watch() {
    if (watching || !subscribers.size) return;
    watching = true;
    let current: typeof stream;
    try {
        const database = (await connectDb()).db;
        if (!database || !subscribers.size) return;
        current = database.watch([
            { $match: { "ns.coll": { $in: collections }, operationType: { $in: ["insert", "update", "replace", "delete"] } } },
            { $project: {
                operationType: 1, ns: 1, documentKey: 1, updateDescription: 1,
                "fullDocument.role": 1, "fullDocument.owner": 1, "fullDocument.user": 1,
                "fullDocument.driver": 1, "fullDocument.bookingId": 1,
            } },
        ], { fullDocument: "updateLookup", maxAwaitTimeMS: 1000 });
        stream = current;
        const first = await current.tryNext();
        if (!subscribers.size || current.closed) return;
        connected = true;
        for (const subscriber of subscribers) subscriber.ready();
        if (first) await publish(first, database);
        for await (const change of current) {
            try {
                await publish(change, database);
            } catch {
                // A failed lookup affects one notification. The next change can still be delivered.
            }
        }
    } catch {
        // Reconnect and ask clients to refresh data they could have missed.
    } finally {
        if (connected && subscribers.size) {
            for (const subscriber of subscribers) subscriber.unavailable();
        }
        connected = false;
        if (current && !current.closed) await current.close().catch(() => undefined);
        stream = undefined;
        watching = false;
        if (subscribers.size && !retry) retry = setTimeout(() => {
            retry = undefined;
            void watch();
        }, 1500);
    }
}

export function subscribeToChanges(subscriber: Subscriber) {
    subscribers.add(subscriber);
    if (connected) subscriber.ready();
    else if (!retry) void watch();

    return () => {
        subscribers.delete(subscriber);
        if (subscribers.size) return;
        clearTimeout(retry);
        retry = undefined;
        if (stream) void stream.close().catch(() => undefined);
    };
}
