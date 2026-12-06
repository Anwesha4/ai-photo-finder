import mongoose from "mongoose";
import Event from "../models/Event.js";

const requireEventOwner = async (req, res, next) => {
  try {
    const eventId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({
        message: "Invalid event ID",
      });
    }

    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    if (
      !event.organiserId ||
      event.organiserId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: "You do not have permission to manage this event",
      });
    }

    req.event = event;
    next();
  } catch (error) {
    console.error("EVENT OWNERSHIP ERROR:", error);

    return res.status(500).json({
      message: "Failed to verify event ownership",
    });
  }
};

export default requireEventOwner;