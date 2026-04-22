import { requireAuth, clerkClient } from "@clerk/express";
import User from "../models/User.js";
import { upsertStreamUser } from "../lib/stream.js";

const protectedRoutesHandlers = [
  requireAuth(),
  async (req, res, next) => {
    try {
      const auth = typeof req.auth === "function" ? req.auth() : req.auth;
      const clerkId = auth?.userId;

      if (!clerkId) {
        return res
          .status(401)
          .json({ message: "Unauthorized — User's Clerk ID is missing!" });
      }

      let user = await User.findOne({ clerkId });

      // Auto-create user if not found (handles local dev where webhooks can't reach localhost)
      if (!user) {
        try {
          const clerkUser = await clerkClient.users.getUser(clerkId);
          const newUserData = {
            clerkId: clerkUser.id,
            name: `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim() || "User",
            email: clerkUser.emailAddresses?.[0]?.emailAddress || "",
            profileImageUrl: clerkUser.imageUrl || "",
          };

          user = await User.findOneAndUpdate(
            { clerkId },
            { $set: newUserData },
            { upsert: true, new: true }
          );

          // Also sync to Stream
          try {
            await upsertStreamUser({
              id: user.clerkId,
              name: user.name,
              image: user.profileImageUrl,
            });
          } catch (streamErr) {
            console.warn("Stream user sync failed (non-blocking):", streamErr.message);
          }

          console.log("Auto-created user from Clerk:", user.email);
        } catch (clerkErr) {
          console.error("Failed to auto-create user from Clerk:", clerkErr);
          return res.status(404).json({ message: "User Not Found!" });
        }
      }

      req.user = user;
      next();
    } catch (error) {
      console.error("Error in protected route handler:", error);
      res.status(500).json({ message: "Internal Server Error!" });
    }
  },
];

export default protectedRoutesHandlers;
