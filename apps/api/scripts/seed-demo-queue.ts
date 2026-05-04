import "../src/env.js";
import { Queue } from "bullmq";
import IORedis from "ioredis";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue("email-notifications", { connection });

async function main() {
  await queue.add("send-welcome-email", {
    userId: "usr_demo_001",
    email: "demo@queuescope.local",
    template: "welcome"
  });

  await queue.add(
    "send-weekly-summary",
    {
      userId: "usr_demo_002",
      email: "summary@queuescope.local",
      template: "weekly-summary"
    },
    { delay: 60_000 }
  );

  await queue.add("sync-contact-list", {
    source: "crm",
    batchId: "batch_demo_2026_05_01"
  });

  console.log("Seeded BullMQ queue: email-notifications");
}

main()
  .finally(async () => {
    await queue.close();
    await connection.quit();
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
