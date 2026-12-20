import { Body, Controller, Delete, Get, Param, Put, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { ExamRegisterService } from "./exam-register.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class ExamRegisterController {
  constructor(private readonly register: ExamRegisterService) {}

  @Get("exam-register/draft")
  draft(
    @CurrentUser() user: AuthUser,
    @Query("typeId") typeId: string,
    @Query("classId") classId: string,
    @Query("subjectId") subjectId: string,
    @Query("sectionId") sectionId: string,
  ) {
    return this.register.draft(user.tenantId, typeId, classId, subjectId, sectionId);
  }

  @Get("exam-register")
  list(
    @CurrentUser() user: AuthUser,
    @Query("typeId") typeId?: string,
    @Query("classId") classId?: string,
    @Query("subjectId") subjectId?: string,
    @Query("sectionId") sectionId?: string,
  ) {
    return this.register.list(user.tenantId, typeId, classId, subjectId, sectionId);
  }

  @Put("exam-register")
  save(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.register.save(user.tenantId, body);
  }

  @Delete("exam-register/:id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.register.delete(user.tenantId, id);
  }
}
