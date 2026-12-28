import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";

const VEHICLE_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,2}[0-9]{4}$/;
export async function POST(req: Request) {
    try {
        await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return Response.json({ message: "user not found" }
                , { status: 400 }
            )
        }

        const { type, number, vehicleModel } = await req.json().catch(() => null) ?? {}
        const model = typeof vehicleModel === "string" ? vehicleModel.trim() : ""
        const vehicleNumber = typeof number === "string" ? number.replace(/[\s-]+/g, "").toUpperCase() : ""
        if (!["bike", "auto", "car", "loading", "truck"].includes(type) || !vehicleNumber || !model) {
            return Response.json({ message: "missing Required details" }
                , { status: 400 }
            )
        }

        if (!VEHICLE_REGEX.test(vehicleNumber)) {
            return Response.json(
                { message: "Invalid Vehicle Number Format" }
                , { status: 400 }
            )
        }
       



        let vehicle = await Vehicle.findOne({ owner: user._id })
        if (vehicle) {
            vehicle.type = type
            vehicle.number = vehicleNumber
            vehicle.vehicleModel = model
            vehicle.status = "pending"
            await vehicle.save()
             if(user.partnerOnBoardingSteps<2){
                user.partnerOnBoardingSteps=2
                user.partnerStatus="pending"
                await user.save()
             }else{
                user.partnerOnBoardingSteps=3
                user.partnerStatus="pending"
                await user.save()
             }
            return Response.json(vehicle, { status: 200 })
        }

 const duplicate = await Vehicle.findOne({ number: vehicleNumber })
        if (duplicate) {
            return Response.json(
                { message: "Vehicle already registered" }
                , { status: 400 }
            )
        }

        vehicle = await Vehicle.create({
            owner:user._id,
            type,
            number: vehicleNumber,
            vehicleModel: model
        })


        if (user.partnerOnBoardingSteps < 1) {
            user.partnerOnBoardingSteps = 1
        }
        user.role = "partner"
        user.partnerStatus="pending"
        await user.save()


        return Response.json(vehicle, { status: 201 })

    } catch (error) {
        if (error instanceof Error && "code" in error && error.code === 11000) {
            return Response.json({ message: "Vehicle already registered" }, { status: 409 })
        }
        return Response.json({ message: "Could not save vehicle details." },
            { status: 500 })
    }
}

export async function GET(){
    try {
         await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return Response.json({ message: "user not found" }
                , { status: 400 }
            )
        }
        const vehicle = await Vehicle.findOne({ owner: user._id })
        return Response.json(vehicle)

    } catch {
        return Response.json({ message: "Could not load vehicle details." },
            { status: 500 })
    }
}
