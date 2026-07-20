import { Router, Request, Response } from "express";
import { getCollection, getCollections } from "../lib/mongodb";
import { AuthRequest, verifyAdmin, verifyToken } from "../middleware/auth";
import { ObjectId } from "mongodb";

const router = Router();

router.post(
  "/add/item",
  verifyToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const {
        title,
        shortDescription,
        fullDescription,
        price,
        category,
        imageUrl,
      } = req.body;

      if (!title || typeof title !== "string") {
        return res
          .status(400)
          .json({ success: false, message: "Title is required" });
      }

      if (!shortDescription || typeof shortDescription !== "string") {
        return res
          .status(400)
          .json({ success: false, message: "Short description is required" });
      }

      if (!fullDescription || typeof fullDescription !== "string") {
        return res
          .status(400)
          .json({ success: false, message: "Full description is required" });
      }

      if (!category || typeof category !== "string") {
        return res
          .status(400)
          .json({ success: false, message: "Category is required" });
      }

      if (!imageUrl || typeof imageUrl !== "string") {
        return res
          .status(400)
          .json({ success: false, message: "Image URL is required" });
      }

      const parsedPrice = Number(price);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        return res
          .status(400)
          .json({ success: false, message: "Price must be a positive number" });
      }

      if (!req.user?._id) {
        return res
          .status(401)
          .json({ success: false, message: "Unauthorized Access" });
      }

      const collections = await getCollections();
      const itemDoc = {
        title: title.trim(),
        shortDescription: shortDescription.trim(),
        fullDescription: fullDescription.trim(),
        price: parsedPrice,
        category: category.trim(),
        imageUrl: imageUrl.trim(),
        createdBy:
          typeof req.user._id === "string"
            ? new ObjectId(req.user._id)
            : req.user._id,
        status: "active",
        aiAnalyzed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const result = await collections.items.insertOne(
        itemDoc as Record<string, unknown>,
      );

      return res.status(201).json({
        success: true,
        message: "Item added successfully",
        item: {
          ...itemDoc,
          _id: result.insertedId,
        },
      });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to add item" });
    }
  },
);

router.get("/items", async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 9;
    const skip = (page - 1) * limit;

    const collections = await getCollections();
    const query = { status: "active" };

    const items = await collections.items
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    const totalItems = await collections.items.countDocuments(query);
    const totalPages = Math.ceil(totalItems / limit);

    res.status(200).json({
      success: true,
      items,
      pagination: {
        totalItems,
        totalPages,
        currentPage: page,
        hasNextPage: page < totalPages,
      },
    });
  } catch (error: any) {
    console.error("Error fetching items:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Internal Server Error",
    });
  }
});

router.get("/items/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: "Invalid item ID format",
      });
    }

    const collections = await getCollections();

    const item = await collections.items.findOne({
      _id: new ObjectId(id),
      status: "active",
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        error: "Wellness kit not found",
      });
    }
    const relatedItems = await collections.items
      .find({
        category: item.category,
        _id: { $ne: item._id },
        status: "active",
      })
      .limit(4)
      .toArray();

    res.status(200).json({
      success: true,
      item,
      relatedItems,
    });
  } catch (error: any) {
    console.error("Error fetching item details:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Internal Server Error",
    });
  }
});

router.put("/items/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: "Invalid item ID format",
      });
    }

    const collections = await getCollections();

    const result = await collections.items.findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: {
          ...updateData,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({
        success: false,
        error: "Wellness kit not found or failed to update",
      });
    }

    res.status(200).json({
      success: true,
      message: "Wellness kit updated successfully",
      item: result,
    });
  } catch (error: any) {
    console.error("Error updating item:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Internal Server Error",
    });
  }
});

router.delete("/items/:id", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const user = (req as any).user; //
    if (!id || typeof id !== "string" || !ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: "Invalid or malformed item ID format",
      });
    }
    if (!user) {
      return res
        .status(401)
        .json({ success: false, error: "Unauthorized access" });
    }

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: "Invalid item ID format",
      });
    }

    const collections = await getCollections();
    const itemObjectId = new ObjectId(id);

    const item = await collections.items.findOne({ _id: itemObjectId });

    if (!item) {
      return res.status(404).json({
        success: false,
        error: "Managed item not found",
      });
    }

    const isOwner =
      item.createdBy && item.createdBy.toString() === user._id.toString();
    const isAdmin = user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: You do not have permission to delete this item",
      });
    }

    await collections.items.deleteOne({ _id: itemObjectId });

    res.status(200).json({
      success: true,
      message: "Item deleted from ledger successfully",
    });
  } catch (error: any) {
    console.error("Error deleting item:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Internal Server Error",
    });
  }
});

export default router;
