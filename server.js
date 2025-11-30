// =========================
// VEHICLE MANAGEMENT BACKEND
// Node.js + Express + Mongoose
// =========================

import express from "express";
import mongoose from "mongoose";
import cors from "cors";

const app = express();
app.use(express.json());
app.use(cors());

// =============================
// 1. CONNECT TO MONGODB ATLAS
// =============================
const MONGO_URI =
  "mongodb+srv://vehiclemanagmentapplication_db_user:JCfBnh8lfvcN7cYM@clustervm.bpu25ay.mongodb.net/vehicle_management?retryWrites=true&w=majority&appName=ClusterVM";

mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected Successfully"))
  .catch((err) => console.error("❌ MongoDB Connection Error:", err));

// =============================
// 2. VEHICLE SCHEMA + MODEL
// =============================
const vehicleSchema = new mongoose.Schema({
  vehicleNumber: {
    type: String,
    required: [true, "Vehicle number is required"],
    uppercase: true,
    match: [/^[A-Z]{2}\d{2}[A-Z]{1,2}\d{4}$/, "Invalid vehicle number format"],
  },
  vehicleType: { type: String, required: true },
  ownerName: { type: String, required: true },
  phoneNumber: {
    type: String,
    required: true,
    match: [/^\d{10}$/, "Invalid phone number"],
  },
  checkInTime: { type: Date, default: Date.now },
  checkOutTime: { type: Date },
  duration: { type: Number },
  charge: { type: Number },
  status: {
    type: String,
    enum: ["active", "completed"],
    default: "active",
  },
});

const Vehicle = mongoose.model("Vehicle", vehicleSchema);

// =============================
// 3. CRUD APIs
// =============================

// -----------------------------
// CREATE - Check-in Vehicle
// POST /api/vehicles
// -----------------------------
app.post("/api/vehicles", async (req, res) => {
  try {
    const { vehicleNumber } = req.body;

    // Check if same vehicle is already active
    const existing = await Vehicle.findOne({
      vehicleNumber,
      status: "active",
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "Vehicle already checked in",
      });
    }

    const vehicle = new Vehicle(req.body);
    await vehicle.save();

    res.status(201).json({ success: true, vehicle });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// -----------------------------
// READ ALL VEHICLES
// GET /api/vehicles
// -----------------------------
app.get("/api/vehicles", async (req, res) => {
  const vehicles = await Vehicle.find().sort({ checkInTime: -1 });
  res.json(vehicles);
});

// -----------------------------------------------
// GET COMPLETED VEHICLES OF TODAY (MongoDB Version)
// GET /api/vehicles/completed-today
// -----------------------------------------------
app.get("/api/vehicles/completed-today", async (req, res) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const completed = await Vehicle.find({
      status: "completed",
      checkOutTime: { $gte: start, $lte: end },
    }).sort({ checkOutTime: -1 });

    res.json(completed);
  } catch (err) {
    res.status(500).json({ error: "Error fetching completed vehicles" });
  }
});

// -----------------------------------------------
// GET ALL COMPLETED VEHICLES (Revenue History)
// GET /api/vehicles/completed
// -----------------------------------------------
app.get("/api/vehicles/completed", async (req, res) => {
  try {
    const completed = await Vehicle.find({ status: "completed" }).sort({ checkOutTime: -1 });
    res.json(completed);
  } catch (err) {
    res.status(500).json({ error: "Error fetching revenue history" });
  }
});
// GET /api/vehicles/total-revenue
app.get("/api/vehicles/total-revenue", async (req, res) => {
  try {
    const completedVehicles = await Vehicle.find({ status: "completed" });
    const totalRevenue = completedVehicles.reduce((sum, v) => sum + (v.charge || 0), 0);
    res.json({ totalRevenue });
  } catch (err) {
    res.status(500).json({ error: "Error fetching total revenue" });
  }
});

// -----------------------------------------------
// TODAY'S CHECK-IN VEHICLES
// GET /api/vehicles/today
// -----------------------------------------------
app.get("/api/vehicles/today", async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const vehicles = await Vehicle.find({
      checkInTime: { $gte: today },
    }).sort({ checkInTime: -1 });

    res.json(vehicles);
  } catch (err) {
    res.status(500).json({ error: "Error fetching today's check-ins" });
  }
});

// -----------------------------
// READ ACTIVE VEHICLES
// GET /api/vehicles/active
// -----------------------------
app.get("/api/vehicles/active", async (req, res) => {
  const active = await Vehicle.find({ status: "active" });
  res.json(active);
});

// -----------------------------
// UPDATE - Checkout Vehicle
// PUT /api/vehicles/:id/checkout
// -----------------------------
app.put("/api/vehicles/:id/checkout", async (req, res) => {
  try {
    const id = req.params.id;
    const vehicle = await Vehicle.findById(id);

    if (!vehicle) {
      return res.status(404).json({ message: "Vehicle not found" });
    }

    const checkOutTime = new Date();
    const duration = (checkOutTime - vehicle.checkInTime) / (1000 * 60 * 60);

    // Charge calculation
    let charge = 10;
    if (duration > 12) {
      const days = Math.ceil(duration / 24);
      charge = days * 20;
    }

    vehicle.checkOutTime = checkOutTime;
    vehicle.duration = duration;
    vehicle.charge = charge;
    vehicle.status = "completed";

    await vehicle.save();

    res.json({ success: true, vehicle });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// -----------------------------
// DELETE VEHICLE
// DELETE /api/vehicles/:id
// -----------------------------
app.delete("/api/vehicles/:id", async (req, res) => {
  try {
    await Vehicle.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "Vehicle deleted" });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// =============================
// 4. START SERVER
// =============================
const PORT = 5000;
app.listen(PORT, () => {
  console.log(`🚗 Vehicle Management API running on port ${PORT}`);
});
