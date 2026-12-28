import mongoose from "mongoose";

const cached = global.mongooseConn ??= { conn: null, promise: null };

export default async function connectDb() {
    if (cached.conn) return cached.conn;

    const mongodbUrl = process.env.MONGODB_URL;
    if (!mongodbUrl || !/^mongodb(?:\+srv)?:\/\//.test(mongodbUrl)) {
        throw new Error("Set MONGODB_URL to a MongoDB connection URI.");
    }

    try {
        cached.promise ??= mongoose
            .connect(mongodbUrl, { serverSelectionTimeoutMS: 10000 })
            .then((client) => client.connection);
        cached.conn = await cached.promise;
        return cached.conn;
    } catch (error) {
        cached.promise = null;
        const name = error instanceof Error ? error.name : "Error";
        console.error(`MongoDB connection failed (${name}).`);
        throw new Error("Database connection unavailable.");
    }
}
