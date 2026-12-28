import { respondToRideRequest } from "@/lib/bookingDecision";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
    return respondToRideRequest((await context.params).id, "accept");
}
