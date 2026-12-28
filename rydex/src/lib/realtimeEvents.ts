export type RealtimeTopic = "profile" | "bookings" | "vehicle" | "nearby" | "admin" | "earnings" | "chat";

export type RealtimeEvent = {
    topic: RealtimeTopic;
    bookingId?: string;
};
