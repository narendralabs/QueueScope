import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { APP_GUARD, Reflector } from "@nestjs/core";
import { PrismaService } from "../prisma/prisma.service.js";
import { config } from "../config.js";
import { AuthController } from "./auth.controller.js";
import { JwtAuthGuard } from "./jwt-auth.guard.js";
import { AuthService } from "./auth.service.js";

@Module({
  imports: [JwtModule.register({ secret: config.jwtSecret, signOptions: { expiresIn: "12h" } })],
  controllers: [AuthController],
  providers: [
    AuthService,
    PrismaService,
    Reflector,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard
    }
  ],
  exports: [AuthService]
})
export class AuthModule {}
