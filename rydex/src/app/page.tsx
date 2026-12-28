import { auth } from "@/auth";
import AdminDashboard from "@/components/AdminDashboard";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import PartnerDashboard from "@/components/PartnerDashboard";
import PublicHome from "@/components/PublicHome";
import connectDb from "@/lib/db";
import User from "@/models/user.model";

export default async function Home({ searchParams }: { searchParams: Promise<{ onboarding?: string | string[] }> }) {
  const session = await auth();
  const { onboarding } = await searchParams;
  let user = null;
  if (session?.user?.email) {
    await connectDb();
    user = await User.findOne({ email: session.user.email }).select("role");
  }
  const isPublicHome = user?.role !== "partner" && user?.role !== "admin";
  const pageTheme = isPublicHome
    ? "home-dark chennai-backdrop bg-home-base text-home-text"
    : user?.role === "admin"
      ? "chennai-backdrop bg-home-base"
      : "bg-white";
  return (
   <div className={`min-h-screen w-full ${pageTheme}`}>
    {user?.role=="partner"
    ?
    <>
    <Nav/>
    <PartnerDashboard openPricing={onboarding === "pricing"}/>
    </>

    :
    (
      user?.role=="admin"
      ?
      <AdminDashboard/>
      :
      <>
      <Nav publicHome/>
      <PublicHome/>
      </>
     
    )
    }
   
    <Footer/>
   </div>
  );
}
