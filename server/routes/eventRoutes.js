
import express from "express";
import path from "path";

import {
  createEvent,
  getEventById,
  uploadPhotos,
  updatePhotoFaces,
  getEventFaceData,
  findPhotos,
  deletePhoto,
  creatorLogin,
  deleteEvent,
  verifyEventPassword,
} from "../controllers/eventController.js";

import requireAuth from "../middleware/requireAuth.js";
import requireEventOwner from "../middleware/requireEventOwner.js";

import upload, { uploadMemory } from "../middleware/upload.js";

const router = express.Router();

// Create a new event
router.post("/", requireAuth, createEvent);

// Creator login: find an existing event using its name and password
router.post("/creator-login", creatorLogin);

// Verify password before allowing access through a shared event link
router.post("/:id/verify-password", verifyEventPassword);

// Download a photo
router.get("/:id/photos/:filename/download", (req, res) => {
  const filePath = path.resolve("uploads", req.params.filename);

  res.download(filePath, req.params.filename, (error) => {
    if (error) {
      console.error("DOWNLOAD ERROR:", error);
    }
  });
});

router.delete(
  "/:id/photos/:filename",
  requireAuth,
  requireEventOwner,
  deletePhoto
);

router.delete(
  "/:id",
  requireAuth,
  requireEventOwner,
  deleteEvent
);

// Get event details
router.get("/:id", getEventById);

// Get face data for an event
router.get("/:id/faces", getEventFaceData);

// Upload event photos
router.post(
  "/:id/photos",
  upload.array("photos", 50),
  uploadPhotos
);

// Find photos matching an uploaded face
router.post(
  "/find-photos",
  uploadMemory.single("image"),
  findPhotos
);

// Update photo face data
router.post("/faces", updatePhotoFaces);

export default router;
