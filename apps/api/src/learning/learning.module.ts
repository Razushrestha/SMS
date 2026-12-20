import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { MessagesModule } from "../messages/messages.module";
import { ExamAttendanceController } from "./exam-attendance.controller";
import { ExamAttendanceService } from "./exam-attendance.service";
import { ExamGradeController } from "./exam-grade.controller";
import { ExamGradeService } from "./exam-grade.service";
import { ExamMarksheetController } from "./exam-marksheet.controller";
import { ExamMarksheetService } from "./exam-marksheet.service";
import { ExamMarksSmsController } from "./exam-marks-sms.controller";
import { ExamMarksSmsService } from "./exam-marks-sms.service";
import { ExamRegisterController } from "./exam-register.controller";
import { ExamRegisterService } from "./exam-register.service";
import { ExamScheduleController } from "./exam-schedule.controller";
import { ExamScheduleService } from "./exam-schedule.service";
import { ExamSetupController } from "./exam-setup.controller";
import { ExamSetupService } from "./exam-setup.service";
import { LearningController } from "./learning.controller";
import { LearningService } from "./learning.service";
import { OnlineExamController } from "./online-exam.controller";
import { OnlineExamService } from "./online-exam.service";

@Module({
  imports: [AuthModule, MessagesModule],
  controllers: [LearningController, ExamSetupController, ExamScheduleController, ExamAttendanceController, ExamRegisterController, ExamGradeController, ExamMarksSmsController, ExamMarksheetController, OnlineExamController],
  providers: [LearningService, ExamSetupService, ExamScheduleService, ExamAttendanceService, ExamRegisterService, ExamGradeService, ExamMarksSmsService, ExamMarksheetService, OnlineExamService],
})
export class LearningModule {}
