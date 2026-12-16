import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { OfficeService } from "./office.service";

@Controller("office")
@UseGuards(AuthGuard)
export class OfficeController {
  constructor(private readonly office: OfficeService) {}

  @Get("admission-queries")
  list(
    @CurrentUser() user: AuthUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("source") source?: string,
    @Query("status") status?: string,
    @Query("q") q?: string,
  ) {
    return this.office.listQueries(user.tenantId, { from, to, source, status, q });
  }

  @Post("admission-queries")
  create(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createQuery(user.tenantId, body);
  }

  @Patch("admission-queries/:id")
  update(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateQuery(user.tenantId, id, body);
  }

  @Post("admission-queries/:id/follow-up")
  followUp(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.followUp(user.tenantId, id, body);
  }

  @Delete("admission-queries/:id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteQuery(user.tenantId, id);
  }

  @Get("visitors")
  visitors(@CurrentUser() user: AuthUser, @Query("q") q?: string) {
    return this.office.listVisitors(user.tenantId, q);
  }

  @Post("visitors")
  addVisitor(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createVisitor(user.tenantId, body, { id: user.id, name: user.name });
  }

  @Patch("visitors/:id")
  updateVisitor(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateVisitor(user.tenantId, id, body);
  }

  @Get("visitors/:id/file")
  visitorFile(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.visitorFile(user.tenantId, id);
  }

  @Delete("visitors/:id")
  removeVisitor(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteVisitor(user.tenantId, id);
  }

  @Get("complaints")
  complaints(@CurrentUser() user: AuthUser, @Query("q") q?: string) {
    return this.office.listComplaints(user.tenantId, q);
  }

  @Post("complaints")
  addComplaint(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createComplaint(user.tenantId, body);
  }

  @Patch("complaints/:id")
  updateComplaint(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateComplaint(user.tenantId, id, body);
  }

  @Get("complaints/:id/file")
  complaintFile(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.complaintFile(user.tenantId, id);
  }

  @Delete("complaints/:id")
  removeComplaint(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteComplaint(user.tenantId, id);
  }

  @Get("postal-receive")
  postalReceive(@CurrentUser() user: AuthUser, @Query("q") q?: string) {
    return this.office.listPostalReceive(user.tenantId, q);
  }

  @Post("postal-receive")
  addPostalReceive(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createPostalReceive(user.tenantId, body);
  }

  @Patch("postal-receive/:id")
  updatePostalReceive(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updatePostalReceive(user.tenantId, id, body);
  }

  @Get("postal-receive/:id/file")
  postalReceiveFile(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.postalReceiveFile(user.tenantId, id);
  }

  @Delete("postal-receive/:id")
  removePostalReceive(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deletePostalReceive(user.tenantId, id);
  }

  @Get("postal-dispatch")
  postalDispatch(@CurrentUser() user: AuthUser, @Query("q") q?: string) {
    return this.office.listPostalDispatch(user.tenantId, q);
  }

  @Post("postal-dispatch")
  addPostalDispatch(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createPostalDispatch(user.tenantId, body);
  }

  @Patch("postal-dispatch/:id")
  updatePostalDispatch(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updatePostalDispatch(user.tenantId, id, body);
  }

  @Get("postal-dispatch/:id/file")
  postalDispatchFile(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.postalDispatchFile(user.tenantId, id);
  }

  @Delete("postal-dispatch/:id")
  removePostalDispatch(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deletePostalDispatch(user.tenantId, id);
  }

  @Get("phone-calls")
  phoneCalls(@CurrentUser() user: AuthUser, @Query("q") q?: string) {
    return this.office.listPhoneCalls(user.tenantId, q);
  }

  @Post("phone-calls")
  addPhoneCall(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createPhoneCall(user.tenantId, body);
  }

  @Patch("phone-calls/:id")
  updatePhoneCall(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updatePhoneCall(user.tenantId, id, body);
  }

  @Delete("phone-calls/:id")
  removePhoneCall(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deletePhoneCall(user.tenantId, id);
  }

  @Get("admin-setup")
  adminSetups(@CurrentUser() user: AuthUser, @Query("type") type?: string) {
    return this.office.listAdminSetups(user.tenantId, type);
  }

  @Post("admin-setup")
  addAdminSetup(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createAdminSetup(user.tenantId, body);
  }

  @Patch("admin-setup/:id")
  updateAdminSetup(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateAdminSetup(user.tenantId, id, body);
  }

  @Delete("admin-setup/:id")
  removeAdminSetup(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteAdminSetup(user.tenantId, id);
  }

  @Get("id-cards")
  idCards(@CurrentUser() user: AuthUser, @Query("q") q?: string, @Query("role") role?: string) {
    return this.office.listIdCards(user.tenantId, q, role);
  }

  @Post("id-cards")
  addIdCard(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createIdCard(user.tenantId, body);
  }

  @Get("id-cards/:id")
  oneIdCard(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.getIdCard(user.tenantId, id);
  }

  @Patch("id-cards/:id")
  updateIdCard(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateIdCard(user.tenantId, id, body);
  }

  @Delete("id-cards/:id")
  removeIdCard(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteIdCard(user.tenantId, id);
  }

  @Post("id-cards/:id/generate")
  generateIdCards(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.generateIdCards(user.tenantId, id, body);
  }

  @Get("content-types")
  contentTypes(@CurrentUser() user: AuthUser) {
    return this.office.listContentTypes(user.tenantId);
  }

  @Post("content-types")
  addContentType(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createContentType(user.tenantId, body);
  }

  @Patch("content-types/:id")
  updateContentType(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateContentType(user.tenantId, id, body);
  }

  @Delete("content-types/:id")
  removeContentType(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteContentType(user.tenantId, id);
  }

  @Get("contents")
  contents(@CurrentUser() user: AuthUser) {
    return this.office.listContents(user.tenantId);
  }

  @Post("contents")
  addContent(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createContent(user.tenantId, user, body);
  }

  @Get("contents/:id/file")
  contentFile(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.contentFile(user.tenantId, id);
  }

  @Patch("contents/:id")
  updateContent(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateContent(user.tenantId, id, body);
  }

  @Delete("contents/:id")
  removeContent(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteContent(user.tenantId, id);
  }

  @Get("shared-contents")
  sharedContents(@CurrentUser() user: AuthUser) {
    return this.office.listSharedContents(user.tenantId);
  }

  @Post("shared-contents")
  addSharedContent(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createSharedContent(user.tenantId, user, body);
  }

  @Patch("shared-contents/:id")
  updateSharedContent(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateSharedContent(user.tenantId, id, body);
  }

  @Delete("shared-contents/:id")
  removeSharedContent(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteSharedContent(user.tenantId, id);
  }

  @Get("videos")
  videos(@CurrentUser() user: AuthUser) {
    return this.office.listVideos(user.tenantId);
  }

  @Post("videos")
  addVideo(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.office.createVideo(user.tenantId, user, body);
  }

  @Patch("videos/:id")
  updateVideo(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.office.updateVideo(user.tenantId, id, body);
  }

  @Delete("videos/:id")
  removeVideo(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.office.deleteVideo(user.tenantId, id);
  }
}
