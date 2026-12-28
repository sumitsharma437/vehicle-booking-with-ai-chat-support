import { rideCode } from "@/lib/rideCode";

export async function POST(request: Request) {
    return rideCode(request, "pickup", "verify");
}
