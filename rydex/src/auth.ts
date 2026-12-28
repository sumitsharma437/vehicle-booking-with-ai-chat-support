import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import connectDb from "./lib/db"
import User from "./models/user.model"
import bcrypt from "bcryptjs"
import Google from "next-auth/providers/google"
 
export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
  credentials: {
    email: {
      type: "email",
      label: "Email",
      placeholder: "johndoe@gmail.com",
    },
    password: {
      type: "password",
      label: "Password",
      placeholder: "*****",
    },
  },
 async authorize({ email, password }) {
      if (typeof email !== "string" || !email || typeof password !== "string" || !password) {
        return null;
      }
      await connectDb();
      const user = await User.findOne({ email });
      if (!user?.password || !user.isEmailVerified || !await bcrypt.compare(password, user.password)) {
        return null;
      }
      return {
        id:user._id.toString(),
        name:user.name,
        email:user.email,
        role:user.role
      }
  },
}),
Google({
    clientId:process.env.AUTH_GOOGLE_ID,
    clientSecret:process.env.AUTH_GOOGLE_SECRET
})
  ],
  callbacks:{
    async signIn({user,account,profile}){
      if(account?.provider=="google"){
        if (!user.email || profile?.email_verified !== true) return false;
        await connectDb();
        const dbUser = await User.findOneAndUpdate(
          { email: user.email },
          { $setOnInsert: { name: user.name || user.email, isEmailVerified: true } },
          { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
        );
        user.id = dbUser._id.toString();
        user.role = dbUser.role;
      }

      return true
    },
   async jwt({token,user,trigger}){
    if(user){
      token.name = user.name;
      token.id = user.id;
      token.email = user.email;
      token.role = user.role;
    } else if (trigger === "update" && typeof token.id === "string") {
      await connectDb();
      const currentUser = await User.findById(token.id).select("role");
      if (!currentUser) return null;
      token.role = currentUser.role;
    }
   return token
   },
   async session ({token,session}){

    if(session.user){
        session.user.name = token.name;
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.role = token.role as string;
    }
    return session
   }

  },
  pages:{
    signIn:"/",
    error:"/"
  },
  session:{
    strategy:"jwt",
    maxAge:10*24*60*60
  },
  secret:process.env.AUTH_SECRET
})
