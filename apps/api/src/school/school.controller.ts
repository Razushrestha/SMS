import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { SchoolService } from "./school.service";

@Controller()
@UseGuards(AuthGuard)
export class SchoolController {
  constructor(private readonly school: SchoolService) {}

  @Get("summary")
  summary(@CurrentUser() user: AuthUser) {
    return this.school.summary(user.tenantId);
  }

  @Get("employees")
  employees(@CurrentUser() user: AuthUser) {
    return this.school.listEmployees(user.tenantId);
  }

  @Get("employees/report")
  employeeReport(@CurrentUser() user: AuthUser) {
    return this.school.employeeReport(user.tenantId);
  }

  @Get("employees/cards")
  staffCards(@CurrentUser() user: AuthUser) {
    return this.school.staffCards(user.tenantId);
  }

  @Get("employees/form-settings")
  employeeFormSettings(@CurrentUser() user: AuthUser) {
    return this.school.employeeFormSettings(user.tenantId);
  }

  @Patch("employees/form-settings")
  saveEmployeeFormSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.saveEmployeeFormSettings(user.tenantId, body);
  }

  @Get("employees/logins")
  employeeLogins(@CurrentUser() user: AuthUser) {
    return this.school.listEmployeeLogins(user.tenantId);
  }

  @Get("employees/:id")
  employee(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.getEmployee(user.tenantId, id);
  }

  @Patch("employees/:id/login")
  saveEmployeeLogin(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.saveEmployeePortal(user.tenantId, id, body);
  }

  @Post("employees")
  createEmployee(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.createEmployee(user.tenantId, body);
  }

  @Patch("employees/:id/status")
  setEmployeeStatus(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.setEmployeeStatus(user.tenantId, id, body);
  }

  @Patch("employees/:id")
  updateEmployee(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.updateEmployee(user.tenantId, id, body);
  }

  @Delete("employees/:id")
  deleteEmployee(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteEmployee(user.tenantId, id);
  }

  @Get("classes")
  classes(@CurrentUser() user: AuthUser) {
    return this.school.listClasses(user.tenantId);
  }

  @Post("classes")
  createClass(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.createClass(user.tenantId, body);
  }

  @Patch("classes/:id")
  updateClass(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.updateClass(user.tenantId, id, body);
  }

  @Delete("classes/:id")
  deleteClass(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteClass(user.tenantId, id);
  }

  @Get("class-teachers")
  classTeachers(@CurrentUser() user: AuthUser) {
    return this.school.listClassTeachers(user.tenantId);
  }

  @Post("class-teachers")
  saveClassTeacher(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.saveClassTeacher(user.tenantId, body);
  }

  @Patch("class-teachers/:id")
  updateClassTeacher(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.saveClassTeacher(user.tenantId, body, id);
  }

  @Delete("class-teachers/:id")
  deleteClassTeacher(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteClassTeacher(user.tenantId, id);
  }

  @Get("sections")
  sections(@CurrentUser() user: AuthUser) {
    return this.school.listSections(user.tenantId);
  }

  @Post("sections")
  addSection(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.addSection(user.tenantId, body);
  }

  @Patch("sections/:id")
  updateSection(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.updateSection(user.tenantId, id, body);
  }

  @Delete("sections/:id")
  deleteSection(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteSection(user.tenantId, id);
  }

  @Get("subject-catalog")
  subjectCatalog(@CurrentUser() user: AuthUser, @Query("optional") optional?: string) {
    return this.school.listSubjectCatalog(user.tenantId, optional);
  }

  @Post("subject-catalog")
  addCatalogSubject(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.addCatalogSubject(user.tenantId, body);
  }

  @Patch("subject-catalog/:id")
  updateCatalogSubject(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.updateCatalogSubject(user.tenantId, id, body);
  }

  @Delete("subject-catalog/:id")
  deleteCatalogSubject(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteCatalogSubject(user.tenantId, id);
  }

  @Get("assigned-subjects")
  assignedSubjects(
    @CurrentUser() user: AuthUser,
    @Query("classId") classId: string,
    @Query("sectionId") sectionId: string,
  ) {
    return this.school.listAssignedSubjects(user.tenantId, classId, sectionId);
  }

  @Put("assigned-subjects")
  saveAssignedSubjects(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.saveAssignedSubjects(user.tenantId, body);
  }

  @Delete("assigned-subjects/:id")
  deleteAssignedSubject(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteAssignedSubject(user.tenantId, id);
  }

  @Get("subjects")
  subjects(@CurrentUser() user: AuthUser, @Query("classId") classId: string, @Query("optional") optional?: string) {
    return this.school.listSubjects(user.tenantId, classId, optional);
  }

  @Post("subjects")
  addSubject(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.addSubject(user.tenantId, body);
  }

  @Get("subjects/:id/optional-students")
  optionalSubjectStudents(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Query("sectionId") sectionId?: string,
  ) {
    return this.school.listOptionalSubjectStudents(user.tenantId, id, sectionId);
  }

  @Put("subjects/:id/optional-students")
  saveOptionalSubjectStudents(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.saveOptionalSubjectStudents(user.tenantId, id, body);
  }

  @Delete("subjects/:id")
  deleteSubject(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteSubject(user.tenantId, id);
  }

  @Get("families")
  families(@CurrentUser() user: AuthUser) {
    return this.school.listFamilies(user.tenantId);
  }

  @Get("families/records")
  familyRecords(@CurrentUser() user: AuthUser, @Query() query: Record<string, string>) {
    return this.school.familyRecords(user.tenantId, query);
  }

  @Get("families/:id")
  family(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.getFamily(user.tenantId, id);
  }

  @Post("families")
  createFamily(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.createFamily(user.tenantId, body);
  }

  @Patch("families/:id")
  updateFamily(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.updateFamily(user.tenantId, id, body);
  }

  @Post("families/:id/deactivate")
  deactivateFamily(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.deactivateFamily(user.tenantId, id, user, body);
  }

  @Post("families/:id/reactivate")
  reactivateFamily(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.reactivateFamily(user.tenantId, id, user);
  }

  @Post("families/:id/students")
  linkFamilyStudents(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.linkFamilyStudents(user.tenantId, id, body);
  }

  @Delete("families/:id/students/:studentId")
  unlinkFamilyStudent(@CurrentUser() user: AuthUser, @Param("id") id: string, @Param("studentId") studentId: string) {
    return this.school.unlinkFamilyStudent(user.tenantId, id, studentId);
  }

  @Delete("families/:id")
  deleteFamily(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteFamily(user.tenantId, id);
  }

  @Get("students/meta")
  studentMeta(@CurrentUser() user: AuthUser) {
    return this.school.studentMeta(user.tenantId);
  }

  @Patch("students/admission/settings")
  saveAdmissionSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.saveAdmissionSettings(user.tenantId, body);
  }

  @Post("students/import")
  importStudents(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.importStudents(user.tenantId, body);
  }

  @Get("students/me")
  meStudent(@CurrentUser() user: AuthUser) {
    return this.school.meStudent(user);
  }

  @Get("students/children")
  children(@CurrentUser() user: AuthUser) {
    return this.school.listChildren(user);
  }

  @Get("students")
  students(@CurrentUser() user: AuthUser) {
    return this.school.listStudents(user.tenantId);
  }

  @Get("students/lookup")
  lookupStudents(@CurrentUser() user: AuthUser, @Query("q") q = "") {
    return this.school.lookupStudents(user.tenantId, q);
  }

  @Get("students/basic")
  basicList(@CurrentUser() user: AuthUser) {
    return this.school.basicList(user.tenantId);
  }

  @Patch("students/basic/settings")
  saveStudentListSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.saveListSettings(user.tenantId, body);
  }

  @Post("students/basic/print")
  logStudentListPrint(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.logListPrint(user.tenantId, user.id, body);
  }

  @Get("students/contacts")
  contactReport(@CurrentUser() user: AuthUser) {
    return this.school.contactReport(user.tenantId);
  }

  @Get("students/info")
  infoReport(@CurrentUser() user: AuthUser) {
    return this.school.infoReport(user.tenantId);
  }

  @Get("students/logins")
  studentLogins(@CurrentUser() user: AuthUser) {
    return this.school.listStudentLogins(user.tenantId);
  }

  @Patch("students/logins/settings")
  saveStudentLoginSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.saveLoginSettings(user.tenantId, body);
  }

  @Get("students/id-cards")
  studentIdCards(@CurrentUser() user: AuthUser) {
    return this.school.studentIdCards(user.tenantId);
  }

  @Patch("students/id-cards/settings")
  saveStudentIdCardSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.saveIdCardSettings(user.tenantId, "student", body);
  }

  @Post("students/id-cards/print")
  logStudentIdCardPrint(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.logIdCardPrint(user.tenantId, user.id, "student", body);
  }

  @Get("students/promote")
  promotionList(@CurrentUser() user: AuthUser) {
    return this.school.promotionList(user.tenantId);
  }

  @Patch("students/promote/settings")
  savePromoteSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.savePromoteSettings(user.tenantId, body);
  }

  @Post("students/promote")
  promoteStudents(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.promoteStudents(user.tenantId, user.id, body);
  }

  @Get("students/:id")
  student(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.getStudent(user.tenantId, id);
  }

  @Get("students/:id/login")
  portalLogin(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.portalLogin(user.tenantId, id);
  }

  @Patch("students/:id/login")
  savePortalUsername(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.savePortalUsername(user.tenantId, id, body);
  }

  @Post("students/:id/login/reset")
  resetPortalPassword(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.resetPortalPassword(user.tenantId, id);
  }

  @Post("students/:id/login/sms")
  sendPortalSms(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.sendPortalSms(user.tenantId, id, body);
  }

  @Post("students")
  createStudent(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.school.createStudent(user.tenantId, body);
  }

  @Patch("students/:id")
  updateStudent(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.school.updateStudent(user.tenantId, id, body);
  }

  @Delete("students/:id")
  deleteStudent(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.school.deleteStudent(user.tenantId, id);
  }
}
