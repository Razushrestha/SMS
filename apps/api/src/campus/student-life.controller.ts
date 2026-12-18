import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { StudentLifeService } from "./student-life.service";

@Controller()
@UseGuards(AuthGuard)
export class StudentLifeController {
  constructor(private readonly life: StudentLifeService) {}

  @Get("student-categories")
  categories(@CurrentUser() user: AuthUser) {
    return this.life.listCategories(user.tenantId);
  }

  @Post("student-categories")
  createCategory(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveCategory(user.tenantId, body);
  }

  @Patch("student-categories/:id")
  updateCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveCategory(user.tenantId, body, id);
  }

  @Delete("student-categories/:id")
  deleteCategory(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteCategory(user.tenantId, id);
  }

  @Get("student-groups")
  groups(@CurrentUser() user: AuthUser) {
    return this.life.listGroups(user.tenantId);
  }

  @Post("student-groups")
  createGroup(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveGroup(user.tenantId, body);
  }

  @Patch("student-groups/:id")
  updateGroup(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveGroup(user.tenantId, body, id);
  }

  @Delete("student-groups/:id")
  deleteGroup(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteGroup(user.tenantId, id);
  }

  @Post("student-groups/members")
  addMember(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.addGroupMember(user.tenantId, body);
  }

  @Delete("student-groups/members/:id")
  removeMember(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.removeGroupMember(user.tenantId, id);
  }

  @Get("student-extra-classes")
  extraClasses(@CurrentUser() user: AuthUser) {
    return this.life.listExtraClasses(user.tenantId);
  }

  @Post("student-extra-classes")
  addExtra(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.addExtraClass(user.tenantId, body);
  }

  @Delete("student-extra-classes/:id")
  deleteExtra(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteExtraClass(user.tenantId, id);
  }

  @Get("student-info-settings")
  settings(@CurrentUser() user: AuthUser) {
    return this.life.getSettings(user.tenantId);
  }

  @Patch("student-info-settings")
  saveSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveSettings(user.tenantId, body);
  }

  @Get("sms-sending-times")
  smsTimes(@CurrentUser() user: AuthUser) {
    return this.life.listSmsTimes(user.tenantId);
  }

  @Post("sms-sending-times")
  createSmsTime(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveSmsTime(user.tenantId, body);
  }

  @Patch("sms-sending-times/:id")
  updateSmsTime(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveSmsTime(user.tenantId, body, id);
  }

  @Delete("sms-sending-times/:id")
  deleteSmsTime(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteSmsTime(user.tenantId, id);
  }

  @Get("behaviour/settings")
  behaviourSettings(@CurrentUser() user: AuthUser) {
    return this.life.getBehaviourSettings(user.tenantId);
  }

  @Patch("behaviour/settings")
  saveBehaviourSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveBehaviourSettings(user, body);
  }

  @Get("behaviour/incidents")
  incidents(@CurrentUser() user: AuthUser) {
    return this.life.listIncidents(user.tenantId);
  }

  @Post("behaviour/incidents")
  createIncident(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveIncident(user.tenantId, body);
  }

  @Patch("behaviour/incidents/:id")
  updateIncident(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveIncident(user.tenantId, body, id);
  }

  @Delete("behaviour/incidents/:id")
  deleteIncident(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteIncident(user.tenantId, id);
  }

  @Get("behaviour/assignments")
  assigned(@CurrentUser() user: AuthUser) {
    return this.life.listAssignedIncidents(user);
  }

  @Post("behaviour/assignments")
  assign(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.assignIncident(user, body);
  }

  @Patch("behaviour/assignments/:id")
  commentAssigned(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveAssignmentComment(user, id, body);
  }

  @Delete("behaviour/assignments/:id")
  deleteAssigned(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteAssignedIncident(user, id);
  }

  @Get("library/categories")
  bookCategories(@CurrentUser() user: AuthUser) {
    return this.life.listBookCategories(user.tenantId);
  }

  @Post("library/categories")
  createBookCategory(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveBookCategory(user.tenantId, body);
  }

  @Patch("library/categories/:id")
  updateBookCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveBookCategory(user.tenantId, body, id);
  }

  @Delete("library/categories/:id")
  deleteBookCategory(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteBookCategory(user.tenantId, id);
  }

  @Get("library/books")
  books(@CurrentUser() user: AuthUser) {
    return this.life.listBooks(user.tenantId);
  }

  @Post("library/books")
  createBook(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveBook(user.tenantId, body);
  }

  @Patch("library/books/:id")
  updateBook(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveBook(user.tenantId, body, id);
  }

  @Delete("library/books/:id")
  deleteBook(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteBook(user.tenantId, id);
  }

  @Get("library/members")
  members(@CurrentUser() user: AuthUser) {
    return this.life.listMembers(user.tenantId);
  }

  @Post("library/members")
  createMember(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.addMember(user.tenantId, body);
  }

  @Delete("library/members/:id")
  deleteLibraryMember(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteMember(user.tenantId, id);
  }

  @Get("library/issues")
  issues(@CurrentUser() user: AuthUser, @Query("open") open?: string) {
    return this.life.listIssues(user.tenantId, open === "1" || open === "true");
  }

  @Post("library/issues")
  issueBook(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.issueBook(user.tenantId, body);
  }

  @Patch("library/issues/:id/return")
  returnBook(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.returnBook(user.tenantId, id);
  }

  @Get("dormitory/types")
  types(@CurrentUser() user: AuthUser) {
    return this.life.listDormitoryTypes(user.tenantId);
  }

  @Post("dormitory/types")
  createType(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveDormitoryType(user.tenantId, body);
  }

  @Patch("dormitory/types/:id")
  updateType(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveDormitoryType(user.tenantId, body, id);
  }

  @Delete("dormitory/types/:id")
  deleteType(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteDormitoryType(user.tenantId, id);
  }

  @Get("dormitory")
  dormitories(@CurrentUser() user: AuthUser) {
    return this.life.listDormitories(user.tenantId);
  }

  @Post("dormitory")
  createDorm(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveDormitory(user.tenantId, body);
  }

  @Patch("dormitory/:id")
  updateDorm(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveDormitory(user.tenantId, body, id);
  }

  @Delete("dormitory/:id")
  deleteDorm(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteDormitory(user.tenantId, id);
  }

  @Get("dormitory-rooms")
  rooms(@CurrentUser() user: AuthUser) {
    return this.life.listRooms(user.tenantId);
  }

  @Post("dormitory-rooms")
  createRoom(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.life.saveRoom(user.tenantId, body);
  }

  @Patch("dormitory-rooms/:id")
  updateRoom(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.life.saveRoom(user.tenantId, body, id);
  }

  @Delete("dormitory-rooms/:id")
  deleteRoom(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.life.deleteRoom(user.tenantId, id);
  }
}
