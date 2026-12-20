import { Body, Controller, Delete, Get, Param, Put, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { ExamScheduleService } from "./exam-schedule.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class ExamScheduleController {
  constructor(private readonly schedules: ExamScheduleService) {}

  @Get("exam-schedules/draft")
  draft(
    @CurrentUser() user: AuthUser,
    @Query("typeId") typeId: string,
    @Query("classId") classId: string,
    @Query("sectionId") sectionId: string,
  ) {
    return this.schedules.draft(user.tenantId, typeId, classId, sectionId);
  }

  @Get("exam-schedules")
  list(
    @CurrentUser() user: AuthUser,
    @Query("typeId") typeId?: string,
    @Query("classId") classId?: string,
    @Query("sectionId") sectionId?: string,
  ) {
    return this.schedules.list(user.tenantId, typeId, classId, sectionId);
  }

  @Put("exam-schedules")
  save(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.schedules.save(user.tenantId, body);
  }

  @Delete("exam-schedules/:id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.schedules.delete(user.tenantId, id);
  }
}
