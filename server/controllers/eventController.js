import "dotenv/config";
import Event from "../models/Event.js";
import path from "path";
import fs from "fs";
import axios from "axios";
import bcrypt from "bcryptjs";

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const S3_BUCKET = process.env.AWS_S3_BUCKET;
const AI_SERVICE_URL = "http://127.0.0.1:8000";

// --------------------------------------------------
// CREATE EVENT
// --------------------------------------------------

export const createEvent = async (req, res) => {
  try {
    const { name, description, deletePin, eventPassword } = req.body;

    if (!name || !deletePin) {
      return res.status(400).json({
        message: "Event name and delete PIN are required",
      });
    }

    if (!/^\d{4}$/.test(deletePin)) {
      return res.status(400).json({
        message: "Delete PIN must be exactly 4 digits",
      });
    }

    if (
      typeof eventPassword !== "string" ||
      eventPassword.length < 8
    ) {
      return res.status(400).json({
        message: "Event password must be at least 8 characters long",
      });
    }

    const hashedEventPassword = await bcrypt.hash(eventPassword, 12);

    const event = await Event.create({
      name,
      description,
      deletePin,
      eventPassword: hashedEventPassword,
      organiserId: req.user._id,
      photos: [],
    });

    const eventResponse = event.toObject();
    delete eventResponse.eventPassword;

    return res.status(201).json(eventResponse);
  } catch (error) {
    console.error("CREATE EVENT ERROR:", error);

    return res.status(500).json({
      message: "Failed to create event",
    });
  }
};

// --------------------------------------------------
// GET EVENT BY ID
// --------------------------------------------------

export const getEventById = async (req, res) => {
  try {
    console.log("Requested ID:", req.params.id);

    const event = await Event.findById(req.params.id);

    console.log("Found event:", event);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    return res.status(200).json(event);
  } catch (error) {
    console.error("GET EVENT ERROR:", error);

    return res.status(500).json({
      message: "Failed to fetch event",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// UPLOAD PHOTOS AND EXTRACT FACE EMBEDDINGS
// --------------------------------------------------

export const uploadPhotos = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "No photos uploaded",
      });
    }

    const processedPhotos = [];

    console.log("========================================");
    console.log("UPLOAD PHOTOS STARTED");
    console.log("Event ID:", event._id);
    console.log("Uploaded photos:", req.files.length);

    for (const file of req.files) {
      const photo = {
        url: `/uploads/${file.filename}`,
        filename: file.filename,
        faces: [],
      };

      event.photos.push(photo);

      const imagePath = path.resolve(file.path);

      // Upload the photo to Amazon S3.
      try {
        const fileBuffer = await fs.promises.readFile(file.path);

        await s3.send(
          new PutObjectCommand({
            Bucket: S3_BUCKET,
            Key: `events/${req.params.id}/${file.filename}`,
            Body: fileBuffer,
            ContentType: file.mimetype,
          })
        );

        console.log(
          `Uploaded ${file.filename} to S3 successfully`
        );
      } catch (s3Error) {
        console.error(
          `S3 upload failed for ${file.filename}:`,
          s3Error.message
        );
      }

      // Process the photo using Flask and InsightFace.
      try {
        const aiResponse = await axios.post(
          `${AI_SERVICE_URL}/process-photo`,
          { imagePath },
          { timeout: 120000 }
        );

        const faces = Array.isArray(aiResponse.data?.faces)
          ? aiResponse.data.faces
          : [];

        console.log(
          `AI processed ${file.filename}: ${faces.length} faces detected`
        );

        console.log(
          "First embedding length:",
          faces[0]?.embedding?.length ?? 0
        );

        const savedPhoto = event.photos.find(
          (p) => p.filename === file.filename
        );

        if (savedPhoto) {
          savedPhoto.faces = faces;

          console.log(
            `Assigned ${savedPhoto.faces.length} faces to ${file.filename}`
          );
        } else {
          console.error(
            "Could not find photo in event:",
            file.filename
          );
        }

        processedPhotos.push({
          filename: file.filename,
          faceCount: faces.length,
          aiProcessingFailed: false,
        });
      } catch (aiError) {
        console.error(
          `AI processing failed for ${file.filename}:`,
          aiError.response?.data || aiError.message
        );

        processedPhotos.push({
          filename: file.filename,
          faceCount: 0,
          aiProcessingFailed: true,
        });
      }
    }

    // Save photos and extracted embeddings to MongoDB.
    await event.save();

    console.log("EVENT SAVED:", event._id);

    // Read the document back to verify what MongoDB retained.
    const savedEvent = await Event.findById(req.params.id).lean();

    console.log(
      "UPLOAD VERIFICATION:",
      (savedEvent?.photos || []).map((photo) => ({
        filename: photo.filename,
        facesStored: photo.faces?.length ?? 0,
        embeddingLength:
          photo.faces?.[0]?.embedding?.length ?? 0,
      }))
    );

    return res.status(200).json({
      message: "Photos uploaded and processed successfully",
      photos: processedPhotos,
    });
  } catch (error) {
    console.error("UPLOAD PHOTOS ERROR:", error);

    return res.status(500).json({
      message: "Failed to upload photos",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// UPDATE PHOTO FACE DATA
// --------------------------------------------------

export const updatePhotoFaces = async (req, res) => {
  try {
    const { eventId, filename, faces } = req.body;

    if (!eventId || !filename || !Array.isArray(faces)) {
      return res.status(400).json({
        message: "eventId, filename and faces array are required",
      });
    }

    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    const photo = event.photos.find(
      (photo) => photo.filename === filename
    );

    if (!photo) {
      return res.status(404).json({
        message: "Photo not found",
      });
    }

    photo.faces = faces;

    await event.save();

    console.log(
      `Updated face data for ${filename}: ${faces.length} faces`
    );

    return res.status(200).json({
      message: "Face data saved successfully",
      filename,
      faceCount: faces.length,
    });
  } catch (error) {
    console.error("UPDATE FACE ERROR:", error);

    return res.status(500).json({
      message: "Failed to save face data",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// GET ALL FACE EMBEDDINGS FOR AN EVENT
// --------------------------------------------------

export const getEventFaceData = async (req, res) => {
  try {
    const { id: eventId } = req.params;

    const event = await Event.findById(eventId).lean();

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    console.log("========================================");
    console.log("GET FACE DATA: Event ID:", eventId);

    console.log(
      "GET FACE DATA: Photos in event:",
      event.photos?.length ?? 0
    );

    const faceData = [];

    for (const photo of event.photos || []) {
      const faces = Array.isArray(photo.faces)
        ? photo.faces
        : [];

      console.log(
        `GET FACE DATA: ${photo.filename} | Stored faces: ${faces.length}`
      );

      for (const face of faces) {
        const embedding = face?.embedding;

        if (
          !Array.isArray(embedding) ||
          embedding.length !== 512
        ) {
          console.log(
            `Skipping invalid embedding for ${photo.filename}`
          );
          continue;
        }

        faceData.push({
          filename: photo.filename,
          url: photo.url,
          embedding,
          boundingBox: face.boundingBox,
        });
      }
    }

    console.log(
      "GET FACE DATA: Total valid face records:",
      faceData.length
    );

    return res.status(200).json({
      eventId,
      faces: faceData,
    });
  } catch (error) {
    console.error("GET FACE DATA ERROR:", error);

    return res.status(500).json({
      message: "Failed to get face data",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// FIND PHOTOS USING A SELFIE
// --------------------------------------------------

export const findPhotos = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "No selfie uploaded",
      });
    }

    const { eventId } = req.body;

    if (!eventId) {
      return res.status(400).json({
        message: "eventId is required",
      });
    }

    const formData = new FormData();

    formData.append(
      "image",
      new Blob([req.file.buffer]),
      req.file.originalname
    );

    formData.append("eventId", eventId);

    const response = await axios.post(
      `${AI_SERVICE_URL}/find-photos`,
      formData,
      { timeout: 120000 }
    );

    return res.status(200).json(response.data);
  } catch (error) {
    console.error(
      "FIND PHOTOS ERROR:",
      error.response?.data || error.message
    );

    if (error.response) {
      return res
        .status(error.response.status)
        .json(error.response.data);
    }

    return res.status(500).json({
      message: "Failed to find photos",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// DELETE A PHOTO
// --------------------------------------------------

export const deletePhoto = async (req, res) => {
  try {
    const { id, filename } = req.params;
    const { deletePin } = req.body;

    if (!deletePin) {
      return res.status(400).json({
        message: "Delete PIN is required",
      });
    }

    const event = await Event.findById(id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    if (event.deletePin !== deletePin) {
      return res.status(403).json({
        message: "Incorrect delete PIN",
      });
    }

    const photoIndex = event.photos.findIndex(
      (photo) => photo.filename === filename
    );

    if (photoIndex === -1) {
      return res.status(404).json({
        message: "Photo not found",
      });
    }

    // Delete from the local uploads folder.
    const filePath = path.resolve("uploads", filename);

    try {
      await fs.promises.unlink(filePath);
    } catch (fileError) {
      console.error("FILE DELETE ERROR:", fileError.message);
    }

    // Delete from S3.
    try {
      await s3.send(
        new DeleteObjectCommand({
          Bucket: S3_BUCKET,
          Key: `events/${id}/${filename}`,
        })
      );

      console.log(`Deleted ${filename} from S3 successfully`);
    } catch (s3Error) {
      console.error(
        `S3 delete failed for ${filename}:`,
        s3Error.message
      );
    }

    event.photos.splice(photoIndex, 1);

    await event.save();

    return res.status(200).json({
      message: "Photo deleted successfully",
    });
  } catch (error) {
    console.error("DELETE PHOTO ERROR:", error);

    return res.status(500).json({
      message: "Failed to delete photo",
    });
  }
};

// --------------------------------------------------
// EVENT CREATOR LOGIN
// --------------------------------------------------

export const creatorLogin = async (req, res) => {
  try {
    const { name, eventPassword } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof eventPassword !== "string" ||
      !eventPassword
    ) {
      return res.status(400).json({
        message: "Event name and event password are required",
      });
    }

    const event = await Event.findOne({
      name: name.trim(),
    }).select("+eventPassword _id name");

    if (!event) {
      return res.status(401).json({
        message: "Invalid event name or password",
      });
    }

    const passwordMatches = await bcrypt.compare(
      eventPassword,
      event.eventPassword
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid event name or password",
      });
    }

    return res.status(200).json({
      message: "Event login successful",
      eventId: event._id,
      eventName: event.name,
    });
  } catch (error) {
    console.error("EVENT LOGIN ERROR:", error);

    return res.status(500).json({
      message: "Event login failed",
    });
  }
};

// --------------------------------------------------
// DELETE AN EVENT
// --------------------------------------------------

export const deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const { deletePin } = req.body;

    if (!/^\d{4}$/.test(deletePin || "")) {
      return res.status(400).json({
        message: "A valid 4-digit creator PIN is required",
      });
    }

    const event = await Event.findById(id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    if (event.deletePin !== deletePin) {
      return res.status(403).json({
        message: "Incorrect delete PIN",
      });
    }

    // Remove locally stored photos on a best-effort basis.
    for (const photo of event.photos) {
      const filePath = path.resolve("uploads", photo.filename);

      try {
        await fs.promises.unlink(filePath);
      } catch (fileError) {
        if (fileError.code !== "ENOENT") {
          console.error(
            `Could not delete local file ${photo.filename}:`,
            fileError.message
          );
        }
      }

      // Delete the corresponding S3 copy.
      try {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: S3_BUCKET,
            Key: `events/${id}/${photo.filename}`,
          })
        );
      } catch (s3Error) {
        console.error(
          `S3 cleanup failed for ${photo.filename}:`,
          s3Error.message
        );
      }
    }

    await Event.findByIdAndDelete(id);

    return res.status(200).json({
      message: "Event deleted successfully",
    });
  } catch (error) {
    console.error("DELETE EVENT ERROR:", error);

    return res.status(500).json({
      message: "Failed to delete event",
    });
  }
};

// --------------------------------------------------
// VERIFY EVENT PASSWORD
// --------------------------------------------------

export const verifyEventPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { eventPassword } = req.body;

    if (
      typeof eventPassword !== "string" ||
      !eventPassword
    ) {
      return res.status(400).json({
        message: "Event password is required",
      });
    }

    const event = await Event.findById(id).select("+eventPassword");

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    if (!event.eventPassword) {
      console.error("Event password hash is missing:", id);

      return res.status(500).json({
        message: "Event password is not configured",
      });
    }

    const passwordMatches = await bcrypt.compare(
      eventPassword,
      event.eventPassword
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Incorrect event password",
      });
    }

    return res.status(200).json({
      message: "Password verified",
      eventId: event._id,
    });
  } catch (error) {
    console.error("VERIFY EVENT PASSWORD ERROR:", error);

    return res.status(500).json({
      message: "Could not verify event password",
    });
  }
};