import http from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import { Server } from "socket.io";
import User from "./models/user.model.js";

dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)), quiet: true });

const port = Number(process.env.PORT ?? 5000);
const mongodbUrl = process.env.MONGODB_URL;
const socketSecret = process.env.SOCKET_AUTH_SECRET;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: process.env.NEXT_BASE_URL },
});

app.get("/health", async (_req, res) => {
    if (mongoose.connection.readyState === 1) {
        try {
            await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
            return res.json({ status: "ok", database: "connected" });
        } catch {
            // The connection can drop between the state check and the ping.
        }
    }
    return res.status(503).json({ status: "unavailable", database: "unavailable" });
});

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (!socketSecret || typeof token !== "string" || token.length > 512) return next(new Error("Unauthorized"));
        const [body, signature, extra] = token.split(".");
        if (!body || !signature || extra !== undefined) return next(new Error("Unauthorized"));
        const expected = createHmac("sha256", socketSecret).update(body).digest();
        const supplied = Buffer.from(signature, "base64url");
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
            return next(new Error("Unauthorized"));
        }
        const { sub, expires } = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
        const now = Date.now();
        if (!mongoose.isObjectIdOrHexString(sub) || !Number.isFinite(expires) || expires <= now || expires > now + 95_000) {
            return next(new Error("Unauthorized"));
        }
        const account = await User.findById(sub).select("role");
        if (!account) return next(new Error("Unauthorized"));
        socket.data.userId = String(account._id);
        socket.data.role = account.role;
        next();
    } catch {
        next(new Error("Unauthorized"));
    }
});

function sendDriverLocation(socket, bookingId, latitude, longitude) {
    socket.to(`ride-${bookingId}`).emit("driver-location", { bookingId, latitude, longitude });
}

io.on("connection", (socket) => {
    const userId = socket.data.userId;
    const isPartner = socket.data.role === "partner";
    const driving = new Set();
    let presence = Promise.resolve();

    socket.on("partner-presence", (data, reply) => {
        const { latitude, longitude } = data ?? {};
        const respond = typeof reply === "function" ? reply : () => {};
        if (!isPartner || !Number.isFinite(latitude) || Math.abs(latitude) > 90
            || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return respond({ ready: false });

        presence = presence.then(async () => {
            if (!socket.connected) return respond({ ready: false });
            try {
                const result = await User.updateOne({
                    _id: userId,
                    role: "partner",
                    partnerStatus: "approved",
                    partnerOnBoardingSteps: { $gte: 7 },
                }, {
                    socketId: socket.id,
                    isOnline: true,
                    location: { type: "Point", coordinates: [longitude, latitude] },
                }, { maxTimeMS: 3500 });
                const ready = result.matchedCount === 1 && socket.connected;
                respond({ ready });
                if (ready) await updateRiders(latitude, longitude);
            } catch (error) {
                console.error("Socket presence update failed:", error.name);
                respond({ ready: false });
            }
        });
    });

    socket.on("join-ride", async (bookingId, reply) => {
        const respond = typeof reply === "function" ? reply : () => {};
        if (!mongoose.isObjectIdOrHexString(bookingId)) return respond({ allowed: false });
        try {
            const member = new mongoose.Types.ObjectId(userId);
            const ride = await mongoose.connection.db.collection("bookings").findOne({
                _id: new mongoose.Types.ObjectId(bookingId),
                $or: [{ user: member }, { driver: member }],
                bookingStatus: { $in: ["confirmed", "started"] },
            }, { projection: { driver: 1 } });
            if (!ride || !socket.connected) return respond({ allowed: false });
            const isDriver = String(ride.driver) === userId;
            if (isDriver) driving.add(bookingId);
            await socket.join(`ride-${bookingId}`);
            if (!isDriver) {
                const driver = await User.findOne({ _id: ride.driver, isOnline: true })
                    .select("socketId location").maxTimeMS(3000).lean().catch(() => null);
                if (driver?.socketId && io.sockets.sockets.has(driver.socketId) && socket.rooms.has(`ride-${bookingId}`)) {
                    const [longitude, latitude] = driver.location?.coordinates ?? [];
                    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
                        socket.emit("driver-location", { bookingId, latitude, longitude });
                    }
                }
            }
            respond({ allowed: true });
        } catch {
            respond({ allowed: false });
        }
    });

    socket.on("leave-ride", (bookingId) => {
        if (!mongoose.isObjectIdOrHexString(bookingId)) return;
        driving.delete(bookingId);
        socket.leave(`ride-${bookingId}`);
    });

    socket.on("driver-location-update", (data) => {
        const { bookingId, latitude, longitude } = data ?? {};
        if (!driving.has(bookingId) || !socket.rooms.has(`ride-${bookingId}`)
            || !Number.isFinite(latitude) || Math.abs(latitude) > 90
            || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return;
        sendDriverLocation(socket, bookingId, latitude, longitude);
    });

    async function updateRiders(latitude, longitude) {
        try {
            const rides = await mongoose.connection.db.collection("bookings").find({
                driver: new mongoose.Types.ObjectId(userId),
                bookingStatus: { $in: ["confirmed", "started"] },
            }, { projection: { _id: 1 }, maxTimeMS: 3000 }).toArray();
            for (const ride of rides) sendDriverLocation(socket, String(ride._id), latitude, longitude);
        } catch (error) {
            console.error("Socket ride location update failed:", error.name);
        }
    }

    async function clearPresence() {
        if (!isPartner) return;
        try {
            const result = await User.updateOne({ _id: userId, socketId: socket.id }, {
                socketId: null,
                isOnline: false,
            });
            if (result.modifiedCount === 1) await updateRiders(null, null);
        } catch (error) {
            console.error("Socket disconnect update failed:", error.name);
        }
    }

    function queueOffline() {
        presence = presence.then(clearPresence);
    }

    socket.on("disconnect", queueOffline);
    socket.on("offline", queueOffline);
});

async function start() {
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("PORT must be an integer from 1 to 65535.");
    }
    if (!/^mongodb(?:\+srv)?:\/\//.test(mongodbUrl ?? "")) {
        throw new Error("Set MONGODB_URL to a MongoDB connection URI.");
    }

    try {
        await mongoose.connect(mongodbUrl, { serverSelectionTimeoutMS: 10000 });
        await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 4000 });
    } catch (error) {
        const code = typeof error.code === "number" ? ` ${error.code}` : "";
        throw new Error(`MongoDB connection failed (${error.name}${code}). Check Atlas credentials, network access and the connection URI.`);
    }
    console.log("MongoDB connected and ping succeeded.");

    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, resolve);
    }).catch((error) => {
        throw new Error(`Could not listen on port ${port} (${error.code ?? error.name}).`);
    });
    console.log(`Socket server listening at http://localhost:${port}`);
}

start().catch(async (error) => {
    console.error(error.message);
    process.exitCode = 1;
    await mongoose.disconnect();
});
