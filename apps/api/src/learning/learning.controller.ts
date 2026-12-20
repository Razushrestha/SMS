import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { LearningService } from "./learning.service";

@Controller("learning")
@UseGuards(AuthGuard)
export class LearningController {
  constructor(private readonly learning: LearningService) {}

  @Get("settings")
  settings(@CurrentUser() user: AuthUser) {
    return this.learning.settings(user.tenantId);
  }

  @Patch("settings")
  updateSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.updateSettings(user.tenantId, body);
  }

  @Post("settings/reset")
  resetSettings(@CurrentUser() user: AuthUser) {
    return this.learning.resetSettings(user.tenantId);
  }

  @Get("homework")
  homework(
    @CurrentUser() user: AuthUser,
    @Query("date") date?: string,
    @Query("classId") classId?: string,
    @Query("teacherId") teacherId?: string,
    @Query("sectionId") sectionId?: string,
    @Query("subjectId") subjectId?: string,
  ) {
    return this.learning.listHomework(user, date, classId, teacherId, sectionId, subjectId);
  }

  @Post("homework")
  createHomework(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createHomework(user.tenantId, body);
  }

  @Get("homework/:id/file")
  homeworkFile(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.homeworkFile(user, id);
  }

  @Patch("homework/:id/evaluate")
  evaluateHomework(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.evaluateHomework(user, id, body);
  }

  @Patch("homework/:id")
  updateHomework(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updateHomework(user.tenantId, id, body);
  }

  @Delete("homework/:id")
  deleteHomework(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteHomework(user.tenantId, id);
  }

  @Get("materials")
  materials(
    @CurrentUser() user: AuthUser,
    @Query("kind") kind?: string,
    @Query("classId") classId?: string,
    @Query("sectionId") sectionId?: string,
  ) {
    return this.learning.listMaterials(user.tenantId, kind, classId, sectionId);
  }

  @Post("materials")
  addMaterial(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveMaterial(user.tenantId, body);
  }

  @Patch("materials/:id")
  updateMaterial(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.saveMaterial(user.tenantId, body, id);
  }

  @Get("materials/:id/file")
  materialFile(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.materialFile(user.tenantId, id);
  }

  @Delete("materials/:id")
  deleteMaterial(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteMaterial(user.tenantId, id);
  }

  @Get("lessons")
  lessons(
    @CurrentUser() user: AuthUser,
    @Query("classId") classId?: string,
    @Query("subjectId") subjectId?: string,
  ) {
    return this.learning.listLessons(user.tenantId, classId, subjectId);
  }

  @Post("lessons")
  addLessons(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveLessons(user.tenantId, body);
  }

  @Patch("lessons/:id")
  updateLesson(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.saveLessons(user.tenantId, body, id);
  }

  @Delete("lessons/:id")
  deleteLesson(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteLesson(user.tenantId, id);
  }

  @Get("topics")
  topics(
    @CurrentUser() user: AuthUser,
    @Query("classId") classId?: string,
    @Query("sectionId") sectionId?: string,
    @Query("subjectId") subjectId?: string,
    @Query("lessonId") lessonId?: string,
  ) {
    return this.learning.listTopics(user.tenantId, classId, sectionId, subjectId, lessonId);
  }

  @Post("topics")
  addTopics(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveTopics(user.tenantId, body);
  }

  @Patch("topics/:id")
  updateTopic(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.saveTopics(user.tenantId, body, id);
  }

  @Delete("topics/:id")
  deleteTopic(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteTopic(user.tenantId, id);
  }

  @Get("lesson-plans")
  lessonPlans(
    @CurrentUser() user: AuthUser,
    @Query("teacherId") teacherId?: string,
    @Query("classId") classId?: string,
    @Query("sectionId") sectionId?: string,
    @Query("subjectId") subjectId?: string,
  ) {
    return this.learning.listLessonPlans(user.tenantId, teacherId ?? "", classId?.trim(), sectionId?.trim(), subjectId?.trim());
  }

  @Post("lesson-plans")
  addLessonPlan(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveLessonPlan(user.tenantId, body);
  }

  @Patch("lesson-plans/:id")
  updateLessonPlan(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.saveLessonPlan(user.tenantId, body, id);
  }

  @Delete("lesson-plans/:id")
  deleteLessonPlan(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteLessonPlan(user.tenantId, id);
  }

  @Get("exams")
  exams(@CurrentUser() user: AuthUser) {
    return this.learning.listExams(user.tenantId);
  }

  @Get("exams/schedule")
  schedule(@CurrentUser() user: AuthUser) {
    return this.learning.examSchedule(user.tenantId);
  }

  @Post("exams")
  createExam(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createExam(user.tenantId, body);
  }

  @Get("exams/recent")
  async recent(
    @CurrentUser() user: AuthUser,
    @Query("registration") registration: string,
    @Query("last") last?: string,
  ) {
    await this.learning.assertOwnRegistration(user, registration ?? "");
    return this.learning.recentResults(user.tenantId, registration ?? "", Number(last ?? 2));
  }

  @Patch("exams/:id")
  updateExam(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updateExam(user.tenantId, id, body);
  }

  @Delete("exams/:id")
  deleteExam(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteExam(user.tenantId, id);
  }

  @Get("exams/:id/setup")
  examSetup(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.examSetup(user.tenantId, id);
  }

  @Post("exams/:id/setup")
  saveExamSetup(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.saveExamSetup(user.tenantId, id, body);
  }

  @Get("exams/:id/marks")
  examMarks(@CurrentUser() user: AuthUser, @Param("id") id: string, @Query("classId") classId: string) {
    return this.learning.examMarkSheet(user.tenantId, id, classId ?? "");
  }

  @Post("exams/:id/marks")
  saveExamMarks(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.saveExamMarks(user.tenantId, id, body);
  }

  @Delete("exams/:id/marks")
  deleteExamMarks(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Query("studentId") studentId?: string,
    @Query("subjectId") subjectId?: string,
  ) {
    return this.learning.deleteExamMarks(user.tenantId, id, studentId, subjectId);
  }

  @Get("exams/:id/result")
  async examResult(@CurrentUser() user: AuthUser, @Param("id") id: string, @Query("registration") registration: string) {
    await this.learning.assertOwnRegistration(user, registration ?? "");
    return this.learning.examResult(user.tenantId, id, registration ?? "");
  }

  @Get("exams/:id/sheet")
  resultSheet(@CurrentUser() user: AuthUser, @Param("id") id: string, @Query("classId") classId: string) {
    return this.learning.resultSheet(user.tenantId, id, classId ?? "");
  }

  @Get("exams/:id/datesheet")
  dateSheet(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.dateSheet(user.tenantId, id);
  }

  @Get("exams/:id/award")
  blankAward(@CurrentUser() user: AuthUser, @Param("id") id: string, @Query("classId") classId: string) {
    return this.learning.blankAward(user.tenantId, id, classId ?? "");
  }

  @Get("tests")
  testSheet(
    @CurrentUser() user: AuthUser,
    @Query("classId") classId: string,
    @Query("subjectId") subjectId: string,
    @Query("date") date: string,
  ) {
    return this.learning.testSheet(user.tenantId, classId ?? "", subjectId ?? "", date);
  }

  @Post("tests")
  saveTest(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveTest(user.tenantId, body);
  }

  @Delete("tests")
  deleteTest(
    @CurrentUser() user: AuthUser,
    @Query("classId") classId: string,
    @Query("subjectId") subjectId: string,
    @Query("date") date: string,
  ) {
    return this.learning.deleteTest(user.tenantId, classId ?? "", subjectId ?? "", date);
  }

  @Get("tests/results")
  async testResults(
    @CurrentUser() user: AuthUser,
    @Query("classId") classId?: string,
    @Query("subjectId") subjectId?: string,
    @Query("registration") registration?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    if ((user.role === "student" || user.role === "parent") && registration) {
      await this.learning.assertOwnRegistration(user, registration);
    }
    return this.learning.testResults(user.tenantId, { classId, subjectId, registration, from, to });
  }

  @Get("tests/performance")
  testPerformance(@CurrentUser() user: AuthUser, @Query("classId") classId: string) {
    return this.learning.testPerformance(user.tenantId, classId ?? "");
  }

  @Get("progress")
  progress(@CurrentUser() user: AuthUser, @Query("classId") classId: string, @Query("examId") examId?: string) {
    return this.learning.progressReport(user.tenantId, classId ?? "", examId?.trim() || undefined);
  }

  @Get("report-cards")
  async reportCard(
    @CurrentUser() user: AuthUser,
    @Query("registration") registration: string,
    @Query("examId") examId?: string,
  ) {
    await this.learning.assertOwnRegistration(user, registration ?? "");
    return this.learning.reportCard(user.tenantId, registration ?? "", examId?.trim() || undefined);
  }

  @Post("letters/admission")
  admission(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    const studentId = typeof body.studentId === "string" ? body.studentId : "";
    return this.learning.admissionLetterFor(user, studentId, true);
  }

  @Get("letters/admission/:studentId")
  admissionReprint(@CurrentUser() user: AuthUser, @Param("studentId") studentId: string) {
    return this.learning.admissionLetterFor(user, studentId, false);
  }

  @Post("letters/job")
  job(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    const employeeId = typeof body.employeeId === "string" ? body.employeeId : "";
    return this.learning.jobLetter(user.tenantId, employeeId, true, user.id);
  }

  @Get("letters/job/:employeeId")
  jobReprint(@CurrentUser() user: AuthUser, @Param("employeeId") employeeId: string) {
    return this.learning.jobLetter(user.tenantId, employeeId, false, user.id);
  }

  @Get("certificate-templates")
  templates(@CurrentUser() user: AuthUser) {
    return this.learning.listTemplates(user.tenantId);
  }

  @Post("certificate-templates")
  createTemplate(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveTemplate(user.tenantId, body);
  }

  @Patch("certificate-templates/:id")
  updateTemplate(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.saveTemplate(user.tenantId, body, id);
  }

  @Delete("certificate-templates/:id")
  deleteTemplate(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteTemplate(user.tenantId, id);
  }

  @Get("certificates")
  certificates(@CurrentUser() user: AuthUser) {
    return this.learning.listCertificates(user.tenantId);
  }

  @Post("certificates")
  createCertificate(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createCertificate(user.tenantId, body);
  }

  @Get("certificates/:id")
  certificate(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.certificatePrint(user.tenantId, id);
  }

  @Delete("certificates/:id")
  deleteCertificate(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteCertificate(user.tenantId, id);
  }

  @Get("course-categories")
  courseCategories(@CurrentUser() user: AuthUser) {
    return this.learning.listCourseCategories(user.tenantId);
  }

  @Post("course-categories")
  addCourseCategory(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createCourseCategory(user.tenantId, body);
  }

  @Patch("course-categories/:id/status")
  publishCourseCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.setCourseCategoryStatus(user.tenantId, id, String(body.status ?? "active"));
  }

  @Patch("course-categories/:id")
  updateCourseCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updateCourseCategory(user.tenantId, id, body);
  }

  @Delete("course-categories/:id")
  removeCourseCategory(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteCourseCategory(user.tenantId, id);
  }

  @Get("course-levels")
  courseLevels(@CurrentUser() user: AuthUser) {
    return this.learning.listCourseLevels(user.tenantId);
  }

  @Post("course-levels")
  addCourseLevel(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createCourseLevel(user.tenantId, body);
  }

  @Patch("course-levels/:id/status")
  publishCourseLevel(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.setCourseLevelStatus(user.tenantId, id, String(body.status ?? "active"));
  }

  @Patch("course-levels/:id")
  updateCourseLevel(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updateCourseLevel(user.tenantId, id, body);
  }

  @Delete("course-levels/:id")
  removeCourseLevel(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteCourseLevel(user.tenantId, id);
  }

  @Get("vimeo-settings")
  vimeoSettings(@CurrentUser() user: AuthUser) {
    return this.learning.getVimeoSettings(user.tenantId);
  }

  @Patch("vimeo-settings")
  saveVimeoSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveVimeoSettings(user.tenantId, body);
  }

  @Get("lms-settings")
  lmsSettings(@CurrentUser() user: AuthUser) {
    return this.learning.getLmsSettings(user.tenantId);
  }

  @Patch("lms-settings")
  saveLmsSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.saveLmsSettings(user.tenantId, body);
  }

  @Get("course-subcategories")
  courseSubcategories(@CurrentUser() user: AuthUser, @Query("categoryId") categoryId?: string) {
    return this.learning.listCourseSubcategories(user.tenantId, categoryId);
  }

  @Post("course-subcategories")
  addCourseSubcategory(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createCourseSubcategory(user.tenantId, body);
  }

  @Get("courses")
  courses(@CurrentUser() user: AuthUser) {
    return this.learning.listCourses(user.tenantId);
  }

  @Post("courses")
  addCourse(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createCourse(user.tenantId, user, body);
  }

  @Get("courses/:id")
  course(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.getCourse(user.tenantId, id);
  }

  @Patch("courses/:id/published")
  publishCourse(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.setCoursePublished(user.tenantId, id, body.published !== false && body.published !== "false");
  }

  @Patch("courses/:id")
  updateCourse(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updateCourse(user.tenantId, id, body);
  }

  @Delete("courses/:id")
  removeCourse(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteCourse(user.tenantId, id);
  }

  @Get("enrolls")
  enrolls(@CurrentUser() user: AuthUser) {
    return this.learning.listEnrolls(user.tenantId);
  }

  @Post("enrolls")
  addEnroll(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createEnroll(user.tenantId, body);
  }

  @Patch("enrolls/:id")
  updateEnroll(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updateEnroll(user.tenantId, id, body);
  }

  @Delete("enrolls/:id")
  removeEnroll(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteEnroll(user.tenantId, id);
  }

  @Get("purchases")
  purchases(@CurrentUser() user: AuthUser) {
    return this.learning.listPurchases(user.tenantId);
  }

  @Post("purchases")
  addPurchase(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createPurchase(user.tenantId, body);
  }

  @Patch("purchases/:id")
  updatePurchase(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updatePurchase(user.tenantId, id, body);
  }

  @Delete("purchases/:id")
  removePurchase(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deletePurchase(user.tenantId, id);
  }

  @Get("fee-invoices")
  feeInvoices(@CurrentUser() user: AuthUser) {
    return this.learning.listFeeInvoices(user.tenantId);
  }

  @Post("fee-invoices")
  addFeeInvoice(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.learning.createFeeInvoice(user.tenantId, body);
  }

  @Patch("fee-invoices/:id")
  updateFeeInvoice(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.updateFeeInvoice(user.tenantId, id, body);
  }

  @Patch("fee-invoices/:id/collect")
  collectFeeInvoice(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.learning.collectFeeInvoice(user.tenantId, id, body);
  }

  @Delete("fee-invoices/:id")
  removeFeeInvoice(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.learning.deleteFeeInvoice(user.tenantId, id);
  }
}
