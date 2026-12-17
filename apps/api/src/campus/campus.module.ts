import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { CampusController } from "./campus.controller";
import { CampusService } from "./campus.service";
import { StudentLifeController } from "./student-life.controller";
import { StudentLifeService } from "./student-life.service";
import { TimetableService } from "./timetable.service";

@Module({
  imports: [AuthModule],
  controllers: [CampusController, StudentLifeController],
  providers: [CampusService, StudentLifeService, TimetableService],
})
export class CampusModule {}
