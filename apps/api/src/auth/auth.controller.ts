import { Body, Controller, Inject, Post } from "@nestjs/common";
import { LoginSchema } from "@queuescope/schemas";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AuthService } from "./auth.service.js";
import { Public } from "./public.decorator.js";

@Controller("auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Public()
  @Post("login")
  login(@Body(new ZodValidationPipe(LoginSchema)) body: unknown) {
    return this.auth.login(body as never);
  }
}
