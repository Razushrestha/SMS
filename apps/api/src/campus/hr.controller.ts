import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { HrService } from "./hr.service";

@Controller("hr")
@UseGuards(AuthGuard)
export class HrController {
  constructor(private readonly hr: HrService) {}

  @Get("designations")
  list(@CurrentUser() user: AuthUser) {
    return this.hr.listDesignations(user.tenantId);
  }

  @Post("designations")
  create(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.saveDesignation(user.tenantId, body);
  }

  @Patch("designations/:id")
  update(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.hr.saveDesignation(user.tenantId, body, id);
  }

  @Delete("designations/:id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.hr.deleteDesignation(user.tenantId, id);
  }

  @Get("departments")
  listDepartments(@CurrentUser() user: AuthUser) {
    return this.hr.listDepartments(user.tenantId);
  }

  @Post("departments")
  createDepartment(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.saveDepartment(user.tenantId, body);
  }

  @Patch("departments/:id")
  updateDepartment(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.hr.saveDepartment(user.tenantId, body, id);
  }

  @Delete("departments/:id")
  removeDepartment(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.hr.deleteDepartment(user.tenantId, id);
  }

  @Get("evaluation-settings")
  evaluationSettings(@CurrentUser() user: AuthUser) {
    return this.hr.getEvaluationSettings(user.tenantId);
  }

  @Patch("evaluation-settings")
  saveEvaluationSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.saveEvaluationSettings(user.tenantId, body);
  }

  @Get("due-fees-login")
  dueFeesLogin(@CurrentUser() user: AuthUser) {
    return this.hr.getDueFeesLogin(user.tenantId);
  }

  @Patch("due-fees-login")
  saveDueFeesLogin(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.saveDueFeesLogin(user.tenantId, body);
  }

  @Get("evaluations")
  listEvaluations(
    @CurrentUser() user: AuthUser,
    @Query("status") status?: string,
    @Query("classId") classId?: string,
    @Query("subjectId") subjectId?: string,
    @Query("sectionId") sectionId?: string,
    @Query("teacherId") teacherId?: string,
    @Query("submittedBy") submittedBy?: string,
  ) {
    return this.hr.listEvaluations(user.tenantId, { status, classId, subjectId, sectionId, teacherId, submittedBy });
  }

  @Post("evaluations")
  createEvaluation(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.createEvaluation(user, body);
  }

  @Patch("evaluations/:id")
  updateEvaluation(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.hr.setEvaluationStatus(user.tenantId, id, body);
  }

  @Delete("evaluations/:id")
  removeEvaluation(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.hr.deleteEvaluation(user.tenantId, id);
  }

  @Get("leave-types")
  listLeaveTypes(@CurrentUser() user: AuthUser) {
    return this.hr.listLeaveTypes(user.tenantId);
  }

  @Post("leave-types")
  createLeaveType(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.saveLeaveType(user.tenantId, body);
  }

  @Patch("leave-types/:id")
  updateLeaveType(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.hr.saveLeaveType(user.tenantId, body, id);
  }

  @Delete("leave-types/:id")
  removeLeaveType(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.hr.deleteLeaveType(user.tenantId, id);
  }

  @Get("leave-defines")
  listLeaveDefines(@CurrentUser() user: AuthUser) {
    return this.hr.listLeaveDefines(user.tenantId);
  }

  @Post("leave-defines")
  createLeaveDefine(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.saveLeaveDefine(user.tenantId, body);
  }

  @Patch("leave-defines/:id")
  updateLeaveDefine(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.hr.saveLeaveDefine(user.tenantId, body, id);
  }

  @Delete("leave-defines/:id")
  removeLeaveDefine(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.hr.deleteLeaveDefine(user.tenantId, id);
  }

  @Get("leave-balance")
  leaveBalance(@CurrentUser() user: AuthUser) {
    return this.hr.leaveBalance(user);
  }

  @Get("leaves")
  listLeaves(@CurrentUser() user: AuthUser, @Query("scope") scope?: string, @Query("status") status?: string) {
    if (scope === "all") return this.hr.listAllLeaves(user.tenantId, status);
    return this.hr.listMyLeaves(user);
  }

  @Post("leaves")
  applyLeave(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.hr.applyLeave(user, body);
  }

  @Patch("leaves/:id")
  updateLeave(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.hr.setLeaveStatus(user.tenantId, id, body);
  }

  @Delete("leaves/:id")
  removeLeave(@CurrentUser() user: AuthUser, @Param("id") id: string, @Query("scope") scope?: string) {
    if (scope === "all") return this.hr.deleteLeave(user.tenantId, id);
    return this.hr.deleteMyLeave(user, id);
  }
}
