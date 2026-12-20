import { Body, Controller, Delete, Get, Param, Put, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { ExamAttendanceService } from "./exam-attendance.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class ExamAttendanceController {
  constructor(private readonly attendance: ExamAttendanceService) {}

  @Get("exam-attendances/draft")
  draft(
    @CurrentUser() user: AuthUser,
    @Query("typeId") typeId: string,
    @Query("classId") classId: string,
    @Query("subjectId") subjectId: string,
    @Query("sectionId") sectionId: string,
  ) {
    return this.attendance.draft(user.tenantId, typeId, classId, subjectId, sectionId);
  }

  @Get("exam-attendances")
  list(
    @CurrentUser() user: AuthUser,
    @Query("typeId") typeId?: string,
    @Query("classId") classId?: string,
    @Query("subjectId") subjectId?: string,
    @Query("sectionId") sectionId?: string,
  ) {
    return this.attendance.list(user.tenantId, typeId, classId, subjectId, sectionId);
  }

  @Put("exam-attendances")
  save(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.attendance.save(user.tenantId, body);
  }

  @Delete("exam-attendances/:id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.attendance.delete(user.tenantId, id);
  }
}
