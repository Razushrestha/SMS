import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { GpsController, GpsIngestController } from "./gps.controller";
import { GpsService } from "./gps.service";
import { TransportController } from "./transport.controller";
import { TransportService } from "./transport.service";

@Module({
  imports: [AuthModule],
  controllers: [GpsController, GpsIngestController, TransportController],
  providers: [GpsService, TransportService],
})
export class GpsModule {}
