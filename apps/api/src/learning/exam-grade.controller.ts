import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { ExamGradeService } from "./exam-grade.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class ExamGradeController {
  constructor(private readonly grades: ExamGradeService) {}

  @Get("exam-grades")
  list(@CurrentUser() user: AuthUser) {
    return this.grades.list(user.tenantId);
  }

  @Post("exam-grades")
  create(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.grades.save(user.tenantId, body);
  }

  @Patch("exam-grades/:id")
  update(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.grades.save(user.tenantId, body, id);
  }

  @Delete("exam-grades/:id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.grades.delete(user.tenantId, id);
  }
}
