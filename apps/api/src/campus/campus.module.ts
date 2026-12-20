import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { CampusController } from "./campus.controller";
import { CampusService } from "./campus.service";
import { DormitoryController } from "./dormitory.controller";
import { DormitoryService } from "./dormitory.service";
import { HrController } from "./hr.controller";
import { HrService } from "./hr.service";
import { LibraryController } from "./library.controller";
import { LibraryService } from "./library.service";
import { StudentLifeController } from "./student-life.controller";
import { StudentLifeService } from "./student-life.service";
import { TimetableService } from "./timetable.service";

@Module({
  imports: [AuthModule],
  controllers: [CampusController, LibraryController, DormitoryController, StudentLifeController, HrController],
  providers: [CampusService, LibraryService, DormitoryService, StudentLifeService, TimetableService, HrService],
})
export class CampusModule {}
