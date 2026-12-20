import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { ExamMarksSmsService } from "./exam-marks-sms.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class ExamMarksSmsController {
  constructor(private readonly sms: ExamMarksSmsService) {}

  @Post("exam-marks-sms")
  send(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.sms.send(user.tenantId, body);
  }
}
