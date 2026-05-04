import "../src/env.js";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_USER_EMAIL ?? "admin@queuescope.local";
  const password = process.env.SEED_USER_PASSWORD ?? "queuescope";

  await prisma.user.upsert({
    where: { email },
    update: { role: "admin" },
    create: {
      email,
      passwordHash: await hash(password, 12),
      role: "admin"
    }
  });

  const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
  await prisma.redisConnection.upsert({
    where: { id: "default" },
    update: { url: redisUrl, active: true },
    create: {
      id: "default",
      name: "Local Redis",
      url: redisUrl,
      active: true
    }
  });

  await prisma.redisConnection.updateMany({
    where: { id: { not: "default" }, active: true },
    data: { active: false }
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
