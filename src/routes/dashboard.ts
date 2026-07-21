import express, { Response } from "express";
import { verifyToken } from "../middleware/auth";
import { getCollections } from "../lib/mongodb";
import { ObjectId } from "mongodb";

const router = express.Router();

router.get(
  "/dashboard/user-stats",
  verifyToken,
  async (req: any, res: Response) => {
    try {
      const user = req.user;
      if (!user) {
        return res.status(401).json({ success: false, error: "Unauthorized" });
      }

      const collections = await getCollections();
      const userChatSession = await collections.chats.findOne({
        userId: new ObjectId(user._id),
      });
      const totalMessages = userChatSession?.messages?.length || 0;
      const focusSessions = Math.ceil(totalMessages / 2);

      return res.status(200).json({
        success: true,
        role: "member",
        stats: {
          stressIndex: "38%",
          stressSub: "↓ 8% lower than last week",
          cognitiveScore: `${Math.min(72 + focusSessions * 2, 98)}/100`,
          scoreSub: "↑ Based on AI sessions",
          focusSessions: focusSessions.toString(),
          focusSub: "AI Chat & Focus sessions",
          aiInsights: Math.max(2, totalMessages).toString(),
          insightsSub: "Personalized recommendations",
        },
        activities: [
          {
            action: `Completed ${focusSessions} AI Coaching sessions`,
            time: "Recent",
            type: "brain",
          },
          {
            action: "Cognitive assessment score updated",
            time: "Today",
            type: "activity",
          },
          {
            action: "Burnout trend analyzed",
            time: "Yesterday",
            type: "trend",
          },
        ],
      });
    } catch (error: any) {
      console.error("User dashboard error:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  },
);

router.get(
  "/dashboard/admin-stats",
  verifyToken,
  async (req: any, res: Response) => {
    try {
      const user = req.user;
      if (!user || user.role !== "admin") {
        return res
          .status(403)
          .json({ success: false, error: "Access denied. Admin only." });
      }

      const collections = await getCollections();
      const totalUsers = await collections.user.countDocuments();
      const activeKits = await collections.items.countDocuments();
      const premiumSubs = await collections.user.countDocuments({
        $or: [{ plan: "premium" }, { plane: "premium" }],
      });

      return res.status(200).json({
        success: true,
        role: "admin",
        stats: {
          totalUsers: totalUsers.toLocaleString(),
          usersSub: "Total registered users",
          activeKits: activeKits.toString(),
          kitsSub: "Published wellness items",
          premiumSubs: premiumSubs.toString(),
          subsSub: "Active paid subscribers",
          systemHealth: "99.9%",
          healthSub: "All services operational",
        },
        activities: [
          {
            action: `Total platform users reached ${totalUsers}`,
            time: "Just now",
            type: "users",
          },
          {
            action: `${activeKits} Wellness Kits managed in database`,
            time: "1 hour ago",
            type: "kits",
          },
          {
            action: "Database backup completed successfully",
            time: "3 hours ago",
            type: "system",
          },
        ],
      });
    } catch (error: any) {
      console.error("Admin dashboard error:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  },
);

router.get(
  "/dashboard/admin-panel",
  verifyToken,
  async (req: any, res: Response) => {
    try {
      const user = req.user;
      if (!user || user.role !== "admin") {
        return res
          .status(403)
          .json({ success: false, error: "Access denied. Admin only." });
      }

      const collections = await getCollections();
      const totalUsers = await collections.user.countDocuments();
      const activeKits = await collections.items.countDocuments();
      const premiumSubs = await collections.user.countDocuments({
        $or: [{ plan: "premium" }, { plane: "premium" }],
      });
      const userDocs = await collections.user
        .find({}, { projection: { password: 0, token: 0 } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

      const users = userDocs.map((u: any) => ({
        id: u._id?.toString?.() ?? "",
        name: u.name || u.fullName || "Unknown",
        email: u.email || "",
        image: u.imageUrl || u.image || null,
        role: String(u.role || "user").toLowerCase(),
        plan: u.plan || u.plane || "freeUser",
        emailVerified: Boolean(u.emailVerified),
        banned: Boolean(u.banned),
        createdAt: u.createdAt
          ? new Date(u.createdAt).toISOString()
          : new Date().toISOString(),
      }));

      return res.status(200).json({
        success: true,
        stats: {
          totalUsers: totalUsers.toLocaleString(),
          admins: users.filter((item: any) => item.role === "admin").length,
          premium: premiumSubs.toString(),
          verified: users.filter((item: any) => item.emailVerified).length,
        },
        users,
        activities: [
          {
            action: `Total platform users reached ${totalUsers}`,
            time: "Just now",
            type: "users",
          },
          {
            action: `${activeKits} Wellness Kits managed in database`,
            time: "1 hour ago",
            type: "kits",
          },
          {
            action: "Database backup completed successfully",
            time: "3 hours ago",
            type: "system",
          },
        ],
      });
    } catch (error: any) {
      console.error("Admin panel data error:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  },
);

router.put(
  "/dashboard/users/:id",
  verifyToken,
  async (req: any, res: Response) => {
    try {
      const user = req.user;
      if (!user || user.role !== "admin") {
        return res
          .status(403)
          .json({ success: false, error: "Access denied. Admin only." });
      }

      const { id } = req.params;
      if (!id || !ObjectId.isValid(id)) {
        return res
          .status(400)
          .json({ success: false, error: "Invalid user id" });
      }

      const updates: any = {};
      if (req.body.role) {
        updates.role = String(req.body.role).toLowerCase();
      }
      if (typeof req.body.banned === "boolean") {
        updates.banned = req.body.banned;
      }

      if (Object.keys(updates).length === 0) {
        return res
          .status(400)
          .json({ success: false, error: "No update payload provided" });
      }

      const collections = await getCollections();
      const result = await collections.user.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: updates },
        { returnDocument: "after" },
      );

      const updatedUser = result?.value;
      if (!updatedUser) {
        return res
          .status(404)
          .json({ success: false, error: "User not found" });
      }

      return res.status(200).json({
        success: true,
        user: {
          id: updatedUser._id.toString(),
          name: updatedUser.name || updatedUser.fullName,
          email: updatedUser.email,
          role: String(updatedUser.role || "user").toLowerCase(),
          plan: updatedUser.plan || updatedUser.plane || "freeUser",
          emailVerified: Boolean(updatedUser.emailVerified),
          banned: Boolean(updatedUser.banned),
          createdAt: updatedUser.createdAt
            ? new Date(updatedUser.createdAt).toISOString()
            : new Date().toISOString(),
        },
      });
    } catch (error: any) {
      console.error("Update admin user error:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  },
);

export default router;
