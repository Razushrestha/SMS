import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { TransportService } from "./transport.service";

@Controller("transport")
@UseGuards(AuthGuard)
export class TransportController {
  constructor(private readonly transport: TransportService) {}

  @Get("vehicles")
  listVehicles(@CurrentUser() user: AuthUser) {
    return this.transport.listVehicles(user.tenantId);
  }

  @Post("vehicles")
  createVehicle(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.transport.saveVehicle(user.tenantId, body);
  }

  @Patch("vehicles/:id")
  updateVehicle(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.transport.saveVehicle(user.tenantId, body, id);
  }

  @Delete("vehicles/:id")
  deleteVehicle(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.transport.deleteVehicle(user.tenantId, id);
  }

  @Get("routes")
  listRoutes(@CurrentUser() user: AuthUser) {
    return this.transport.listRoutes(user.tenantId);
  }

  @Post("routes")
  createRoute(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.transport.saveRoute(user.tenantId, body);
  }

  @Patch("routes/:id")
  updateRoute(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.transport.saveRoute(user.tenantId, body, id);
  }

  @Delete("routes/:id")
  deleteRoute(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.transport.deleteRoute(user.tenantId, id);
  }
}
