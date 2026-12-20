import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { ExamMarksheetService } from "./exam-marksheet.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class ExamMarksheetController {
  constructor(private readonly sheets: ExamMarksheetService) {}

  @Get("exam-marksheets")
  sheet(
    @CurrentUser() user: AuthUser,
    @Query("typeId") typeId: string,
    @Query("subjectId") subjectId: string,
    @Query("classId") classId: string,
    @Query("sectionId") sectionId: string,
  ) {
    return this.sheets.sheet(user.tenantId, typeId, subjectId, classId, sectionId);
  }
}
