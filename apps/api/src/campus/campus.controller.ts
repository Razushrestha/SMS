import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { CampusService } from "./campus.service";
import { TimetableService } from "./timetable.service";

@Controller()
@UseGuards(AuthGuard)
export class CampusController {
  constructor(
    private readonly campus: CampusService,
    private readonly timetable: TimetableService,
  ) {}

  @Get("timetable/overview")
  overview(@CurrentUser() user: AuthUser) {
    return this.timetable.overview(user.tenantId);
  }

  @Get("timetable/settings")
  timetableSettings(@CurrentUser() user: AuthUser) {
    return this.timetable.settings(user.tenantId);
  }

  @Patch("timetable/settings")
  saveTimetableSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.saveSettings(user.tenantId, body);
  }

  @Get("timetable/periods")
  periods(@CurrentUser() user: AuthUser) {
    return this.timetable.periods(user.tenantId);
  }

  @Post("timetable/periods")
  addPeriod(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.addPeriod(user.tenantId, body);
  }

  @Patch("timetable/periods/:id")
  updatePeriod(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.timetable.updatePeriod(user.tenantId, id, body);
  }

  @Delete("timetable/periods/:id")
  deletePeriod(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.timetable.deletePeriod(user.tenantId, id);
  }

  @Get("timetable/rooms")
  rooms(@CurrentUser() user: AuthUser) {
    return this.timetable.rooms(user.tenantId);
  }

  @Post("timetable/rooms")
  addRoom(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.addRoom(user.tenantId, body);
  }

  @Patch("timetable/rooms/:id")
  updateRoom(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.timetable.updateRoom(user.tenantId, id, body);
  }

  @Delete("timetable/rooms/:id")
  deleteRoom(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.timetable.deleteRoom(user.tenantId, id);
  }

  @Get("timetable/slots")
  slots(@CurrentUser() user: AuthUser) {
    return this.timetable.slots(user.tenantId);
  }

  @Get("timetable/routines")
  classRoutines(@CurrentUser() user: AuthUser) {
    return this.timetable.listClassRoutines(user.tenantId);
  }

  @Post("timetable/slots")
  addSlot(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.addSlot(user.tenantId, body);
  }

  @Patch("timetable/slots/:id")
  updateSlot(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.timetable.updateSlot(user.tenantId, id, body);
  }

  @Delete("timetable/slots/:id")
  deleteSlot(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.timetable.deleteSlot(user.tenantId, id);
  }

  @Post("timetable/plans")
  savePlan(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.savePlan(user.tenantId, body);
  }

  @Post("timetable/publish")
  publishPlan(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.publishPlan(user.tenantId, body, { id: user.id, name: user.name });
  }

  @Post("timetable/generate")
  generate(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.generate(user.tenantId, body);
  }

  @Post("timetable/copy-day")
  copyDay(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.copyDay(user.tenantId, body);
  }

  @Get("timetable/class/:classId")
  classTimetable(
    @CurrentUser() user: AuthUser,
    @Param("classId") classId: string,
    @Query("sectionId") sectionId?: string,
  ) {
    return this.timetable.classTimetable(user.tenantId, classId, user, sectionId);
  }

  @Post("timetable/archive")
  archivePlan(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.archivePlan(user.tenantId, body);
  }

  @Post("timetable/duplicate")
  duplicateClass(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.duplicateClass(user.tenantId, body);
  }

  @Get("timetable/availability")
  availability(@CurrentUser() user: AuthUser, @Query("teacherId") teacherId: string) {
    return this.timetable.availability(user.tenantId, teacherId);
  }

  @Put("timetable/availability")
  saveAvailability(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.saveAvailability(user.tenantId, body);
  }

  @Get("timetable/teacher/:teacherId")
  teacherTimetable(@CurrentUser() user: AuthUser, @Param("teacherId") teacherId: string) {
    return this.timetable.teacherTimetable(user.tenantId, teacherId);
  }

  @Get("timetable/room/:roomId")
  roomTimetable(@CurrentUser() user: AuthUser, @Param("roomId") roomId: string) {
    return this.timetable.roomTimetable(user.tenantId, roomId);
  }

  @Get("timetable/substitutions")
  substitutions(@CurrentUser() user: AuthUser, @Query("date") date?: string) {
    return this.timetable.substitutions(user.tenantId, date);
  }

  @Get("timetable/substitutions/affected")
  affected(@CurrentUser() user: AuthUser, @Query("teacherId") teacherId: string, @Query("date") date: string) {
    return this.timetable.affectedSlots(user.tenantId, teacherId, date);
  }

  @Post("timetable/substitutions")
  addSubstitution(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.timetable.addSubstitution(user.tenantId, body, user.id);
  }

  @Delete("timetable/substitutions/:id")
  deleteSubstitution(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.timetable.deleteSubstitution(user.tenantId, id);
  }

  @Get("behaviour/catalog")
  catalog() {
    return this.campus.behaviourCatalog();
  }

  @Get("behaviour")
  ratings(@CurrentUser() user: AuthUser, @Query("studentId") studentId: string) {
    return this.campus.ratings(user.tenantId, studentId);
  }

  @Post("behaviour")
  saveRatings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.campus.saveRatings(user.tenantId, body);
  }

  @Post("behaviour/observations")
  observation(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.campus.addObservation(user.tenantId, body);
  }

  @Get("behaviour/report")
  report(@CurrentUser() user: AuthUser, @Query("classId") classId: string, @Query("domain") domain: string) {
    return this.campus.behaviourReport(user.tenantId, classId, domain === "psychomotor" ? "psychomotor" : "affective");
  }

  @Get("store")
  store(@CurrentUser() user: AuthUser) {
    return this.campus.storeHome(user.tenantId);
  }

  @Post("store/categories")
  category(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.campus.addCategory(user.tenantId, body);
  }

  @Post("store/taxes")
  tax(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.campus.addTax(user.tenantId, body);
  }

  @Post("store/products")
  product(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.campus.addProduct(user.tenantId, body);
  }

  @Post("store/orders")
  order(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.campus.createOrder(user.tenantId, body);
  }

  @Delete("store/orders/:id")
  deleteOrder(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.campus.deleteOrder(user.tenantId, id);
  }
}
