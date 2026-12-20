import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { DormitoryService } from "./dormitory.service";

@Controller()
@UseGuards(AuthGuard)
export class DormitoryController {
  constructor(private readonly dormitory: DormitoryService) {}

  @Get("dormitory/types")
  types(@CurrentUser() user: AuthUser) {
    return this.dormitory.listTypes(user.tenantId);
  }

  @Post("dormitory/types")
  createType(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.dormitory.saveType(user.tenantId, body);
  }

  @Patch("dormitory/types/:id")
  updateType(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.dormitory.saveType(user.tenantId, body, id);
  }

  @Delete("dormitory/types/:id")
  deleteType(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.dormitory.deleteType(user.tenantId, id);
  }

  @Get("dormitory/rooms")
  rooms(@CurrentUser() user: AuthUser) {
    return this.dormitory.listRooms(user.tenantId);
  }

  @Post("dormitory/rooms")
  createRoom(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.dormitory.saveRoom(user.tenantId, body);
  }

  @Patch("dormitory/rooms/:id")
  updateRoom(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.dormitory.saveRoom(user.tenantId, body, id);
  }

  @Delete("dormitory/rooms/:id")
  deleteRoom(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.dormitory.deleteRoom(user.tenantId, id);
  }

  @Get("dormitory")
  dormitories(@CurrentUser() user: AuthUser) {
    return this.dormitory.listDormitories(user.tenantId);
  }

  @Post("dormitory")
  createDorm(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.dormitory.saveDormitory(user.tenantId, body);
  }

  @Patch("dormitory/:id")
  updateDorm(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.dormitory.saveDormitory(user.tenantId, body, id);
  }

  @Delete("dormitory/:id")
  deleteDorm(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.dormitory.deleteDormitory(user.tenantId, id);
  }
}
