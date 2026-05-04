import { ForbiddenException } from "@nestjs/common";
import { config } from "../config.js";

export type UserRole = "admin" | "operator" | "viewer";

export type RequestUser = {
  sub?: string;
  email?: string;
  role?: UserRole;
};

export function canMutate(user?: RequestUser) {
  return !config.readOnlyMode && user?.role !== "viewer";
}

export function assertCanMutate(user?: RequestUser) {
  if (config.readOnlyMode) {
    throw new ForbiddenException("QueueScope is running in read-only mode.");
  }

  if (user?.role === "viewer") {
    throw new ForbiddenException("Viewer users cannot mutate queues or connections.");
  }
}

export function assertAdmin(user?: RequestUser) {
  if (user?.role !== "admin") {
    throw new ForbiddenException("Admin role is required.");
  }
}
