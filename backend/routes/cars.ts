import { Router } from "express";

import {
  getCars,
  getCarById,
  createCar,
  updateCar,
  deleteCarById,
  buyCar,
} from "../db.js";
import { broadcastSse } from "./sse.js";
import { requireAuth } from "../auth.js";
import { UpdateCarRequest } from "../../shared/types.js";

const router = Router();

router.get("/", async (req, res) => {
  const cars = await getCars();
  res.status(200).json(cars);
});

router.get("/:id", async (req, res) => {
  const car = await getCarById(Number(req.params.id));

  if (!car) {
    return res.status(404).json({ error: "Samochod nie istnieje" });
  }

  res.status(200).json(car);
});

router.post("/", async (req, res) => {
  const currentUser = await requireAuth(req, res);
  if (!currentUser) return;

  const { model, price, ownerId } = req.body;

  if (!model || typeof price !== "number") {
    return res.status(400).json({ error: "Model i price sa wymagane" });
  }

  const newCar = await createCar({
    model,
    price,
    ownerId:
      currentUser.role === "admin"
        ? Number(ownerId ?? null)
        : Number(currentUser.id),
  });

  return res.status(201).json(newCar);
});

router.put("/:id", async (req, res) => {
  const currentUser = await requireAuth(req, res);
  if (!currentUser) return;

  const { model, price, ownerId } = req.body;

  const carId = Number(req.params.id);
  const car = await getCarById(carId);

  if (!car) {
    return res.status(404).json({
      error: "Samochod nie istnieje",
    });
  }

  if (currentUser.role !== "admin" && car.ownerId !== currentUser.id) {
    return res.status(403).json({
      error: "Brak uprawnien",
    });
  }

  const updateData: UpdateCarRequest = {
    model,
    price,
  };

  if (currentUser.role === "admin") {
    updateData.ownerId = ownerId;
  }

  const updatedCar = await updateCar(carId, updateData);

  return res.json(updatedCar);
});

router.delete("/:id", async (req, res) => {
  const currentUser = await requireAuth(req, res);
  if (!currentUser) return;

  const carId = Number(req.params.id);
  const car = await getCarById(carId);

  if (!car) {
    return res.status(404).json({ error: "Samochod nie istnieje" });
  }

  if (currentUser.role !== "admin" && car.ownerId !== currentUser.id) {
    return res.status(403).json({ error: "Brak uprawnien" });
  }

  await deleteCarById(car.id);
  return res.status(200).json({ status: "deleted" });
});

router.post("/:id/buy", async (req, res) => {
  const currentUser = await requireAuth(req, res);
  if (!currentUser) return;

  const carId = Number(req.params.id);
  const car = await getCarById(carId);

  if (!car) {
    return res.status(404).json({ error: "Samochod nie istnieje" });
  }

  try {
    const boughtCar = await buyCar(carId, currentUser.id);

    broadcastSse({
      event: "car_bought",
      carId: car.id,
      buyerId: currentUser.id,
    });

    return res.status(200).json(boughtCar);
  } catch (error) {
    return res.status(409).json({
      error:
        error instanceof Error
          ? error.message
          : "Nie udalo sie kupic samochodu",
    });
  }
});

export default router;
