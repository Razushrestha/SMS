import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { ExamSetupService } from "./exam-setup.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class ExamSetupController {
  constructor(private readonly exams: ExamSetupService) {}

  @Get("exam-types")
  types(@CurrentUser() user: AuthUser) {
    return this.exams.listTypes(user.tenantId);
  }

  @Post("exam-types")
  createType(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.exams.saveType(user.tenantId, body);
  }

  @Patch("exam-types/:id")
  updateType(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.exams.saveType(user.tenantId, body, id);
  }

  @Delete("exam-types/:id")
  deleteType(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.exams.deleteType(user.tenantId, id);
  }

  @Get("exam-setups")
  setups(@CurrentUser() user: AuthUser) {
    return this.exams.listSetups(user.tenantId);
  }

  @Post("exam-setups")
  createSetup(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.exams.saveSetup(user.tenantId, body);
  }

  @Patch("exam-setups/:id")
  updateSetup(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.exams.saveSetup(user.tenantId, body, id);
  }

  @Delete("exam-setups/:id")
  deleteSetup(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.exams.deleteSetup(user.tenantId, id);
  }
}
