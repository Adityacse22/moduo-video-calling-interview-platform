import { chatClient } from "../lib/stream.js";

/**
 * Generate a Stream token for the user with their Clerk ID,
 * and hand this token to the client in a response
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @returns {Promise<Object>}
 */
export async function handleStreamToken(req, res) {
  try {
    if (!req.user || !req.user.clerkId) {
      console.error("Stream token error: User or clerkId is missing", req.user);
      return res.status(401).json({ message: "User authentication failed!" });
    }

    console.log(`Generating Stream token for user: ${req.user.clerkId}`);
    const token = await chatClient.createToken(req.user.clerkId);

    if (!token) {
      console.error("Stream token generation returned null or empty");
      return res.status(500).json({ message: "Failed to generate Stream token!" });
    }

    const response = {
      streamToken: token,
      userClerkId: req.user.clerkId,
      username: req.user.name || "User",
      userAvatarUrl: req.user.profileImageUrl || "",
    };

    console.log("Stream token generated successfully");
    return res.status(200).json(response);
  } catch (error) {
    console.error("Stream token handler error:", {
      message: error.message,
      status: error.status,
      code: error.code,
      details: error,
    });

    return res.status(500).json({
      message: `Failed to generate token: ${error.message}`,
    });
  }
}
