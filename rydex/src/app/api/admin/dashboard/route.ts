import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        await connectDb()
        const session = await auth()
        if (!session || !session.user?.email || session.user.role !== "admin") {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }
        const [partnerTotals, pendingPartnerUsers, pendingVehicles] = await Promise.all([
            User.aggregate<{ _id: string; count: number }>([
                { $match: { role: "partner" } },
                { $group: { _id: "$partnerStatus", count: { $sum: 1 } } },
            ]),
            User.find({ role: "partner", partnerStatus: "pending", partnerOnBoardingSteps: { $gte: 3 } }).select("name email"),
            Vehicle.find({ status: "pending", baseFare: { $exists: true }, pricePerKM: { $exists: true } }).populate("owner", "name email"),
        ])
        const totalPartners = partnerTotals.reduce((sum, group) => sum + group.count, 0)
        const counts = new Map(partnerTotals.map(group => [group._id, group.count]))
        const partnerIds = pendingPartnerUsers.map((p) => p._id)
        const partnerVehicles = await Vehicle.find({
            owner: { $in: partnerIds }
        }).select("owner type")
        const vehicleTypeMap = new Map(
            partnerVehicles.map((v) => [String(v.owner), v.type])
        )

        const pendingPartnersReviews = pendingPartnerUsers.map((p) => ({
            _id: p._id,
            name: p.name,
            email: p.email,
            vehicleType: vehicleTypeMap.get(String(p._id))
        }))


        return NextResponse.json({
            pendingVehicles,
            stats:{ 
                totalPartners,
                totalApprovedPartners: counts.get("approved") ?? 0,
                totalPendingPartners: counts.get("pending") ?? 0,
                totalRejectedPartners: counts.get("rejected") ?? 0,
        },
            pendingPartnersReviews
        }, {
            status: 200
        })

    } catch (error) {
        return NextResponse.json({
            message: `admin dashboard error ${error}`
        }, {
            status: 500
        })
    }
}
