import "./env.js";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { config } from "./config.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: true,
    credentials: true
  });

  await app.listen(config.apiPort, "0.0.0.0");
  console.log(`QueueScope API listening on http://localhost:${config.apiPort}`);
}

bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
