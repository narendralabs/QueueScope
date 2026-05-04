import { Controller, Get } from "@nestjs/common";
import { config } from "./config.js";

@Controller("config")
export class AppConfigController {
  @Get()
  show() {
    return { readOnlyMode: config.readOnlyMode };
  }
}
