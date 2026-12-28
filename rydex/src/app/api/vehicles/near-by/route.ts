import connectDb from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { NextRequest, NextResponse } from "next/server";
import { geoPoint } from "@/lib/geoapify";
import { nearbyPartners } from "@/lib/nearbyPartners";

export async function POST(req:NextRequest) {
    try {
        const { latitude, longitude, vehicleType } = await req.json().catch(() => null) ?? {}
        const pickup = geoPoint(latitude, longitude)
        if (!pickup || !["bike", "auto", "car", "loading", "truck"].includes(vehicleType)) {
            return NextResponse.json(
                {message:"Valid pickup coordinates and a vehicle type are required."},
                {status:400}
            )
        }
        await connectDb()

        const partners = await User.find(nearbyPartners(pickup)).select("_id").lean()

        const partnerIds=partners.map(p=>p._id)

        if(partnerIds.length==0){
             return NextResponse.json(
                 [],
                {status:200}
            )
        }

        const vehicles=await Vehicle.find({
            owner:{$in:partnerIds},
            type:vehicleType,
            status:"approved",
            isActive:true
        }).lean()

       return NextResponse.json(
                vehicles,
                {status:200}
            ) 


    } catch {
        return NextResponse.json(
                {message:"Could not search for nearby vehicles."},
                {status:500}
            )
    }
}
