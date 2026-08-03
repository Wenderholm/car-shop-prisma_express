import type { Car, CarWithOwnerName } from "../../shared/types.js";

type PrismaCar = {
  id: number;
  model: string;
  price: unknown;
  ownerId: number | null;
};

type PrismaCarWithOwner = PrismaCar & {
  owner: {
    username: string;
  } | null;
};

export function toCar(car: PrismaCar): Car {
  return {
    id: car.id,
    model: car.model,
    price: Number(car.price),
    ownerId: car.ownerId,
  };
}

export function toCarWithOwner(car: PrismaCarWithOwner): CarWithOwnerName {
  return {
    ...toCar(car),
    ownerName: car.owner?.username ?? null,
  };
}
