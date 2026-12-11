import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { FeesDeskController } from "./fees.controller";
import { FeesService } from "./fees.service";
import { FinanceController } from "./finance.controller";
import { FinanceService } from "./finance.service";

@Module({
  imports: [AuthModule],
  controllers: [FeesDeskController, FinanceController],
  providers: [FinanceService, FeesService],
  exports: [FinanceService, FeesService],
})
export class FinanceModule {}
