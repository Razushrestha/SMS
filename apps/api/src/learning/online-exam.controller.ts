import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { OnlineExamService } from "./online-exam.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class OnlineExamController {
  constructor(private readonly online: OnlineExamService) {}

  @Get("question-groups")
  groups(@CurrentUser() user: AuthUser) {
    return this.online.listGroups(user.tenantId);
  }

  @Post("question-groups")
  createGroup(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.online.saveGroup(user.tenantId, body);
  }

  @Patch("question-groups/:id")
  updateGroup(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.online.saveGroup(user.tenantId, body, id);
  }

  @Delete("question-groups/:id")
  deleteGroup(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.online.deleteGroup(user.tenantId, id);
  }

  @Get("question-bank")
  bank(@CurrentUser() user: AuthUser) {
    return this.online.listBank(user.tenantId);
  }

  @Post("question-bank")
  createBank(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.online.saveBank(user.tenantId, body);
  }

  @Patch("question-bank/:id")
  updateBank(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.online.saveBank(user.tenantId, body, id);
  }

  @Delete("question-bank/:id")
  deleteBank(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.online.deleteBank(user.tenantId, id);
  }

  @Get("online-exams")
  exams(@CurrentUser() user: AuthUser) {
    return this.online.listOnlineExams(user.tenantId);
  }

  @Post("online-exams")
  createExam(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.online.saveOnlineExam(user.tenantId, body);
  }

  @Patch("online-exams/:id")
  updateExam(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.online.saveOnlineExam(user.tenantId, body, id);
  }

  @Delete("online-exams/:id")
  deleteExam(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.online.deleteOnlineExam(user.tenantId, id);
  }
}
