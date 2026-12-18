import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { FeesService } from "./fees.service";

@Controller()
@UseGuards(AuthGuard)
export class FeesDeskController {
  constructor(private readonly fees: FeesService) {}

  @Get("fees/overview")
  overview(@CurrentUser() user: AuthUser, @Query() query: Record<string, string | undefined>) {
    return this.fees.overview(user.tenantId, query);
  }

  @Get("fees/categories")
  categories(@CurrentUser() user: AuthUser) {
    return this.fees.listCategories(user.tenantId);
  }

  @Post("fees/categories")
  createCategory(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.saveCategory(user.tenantId, body);
  }

  @Patch("fees/categories/:id")
  updateCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.fees.saveCategory(user.tenantId, body, id);
  }

  @Delete("fees/categories/:id")
  deleteCategory(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.deleteCategory(user.tenantId, id);
  }

  @Get("fees/plans")
  plans(@CurrentUser() user: AuthUser) {
    return this.fees.listStructures(user.tenantId);
  }

  @Post("fees/plans")
  createPlan(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.saveStructure(user.tenantId, body);
  }

  @Post("fees/plans/:id/duplicate")
  duplicatePlan(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.duplicateStructure(user.tenantId, id);
  }

  @Patch("fees/plans/:id")
  updatePlan(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.fees.saveStructure(user.tenantId, body, id);
  }

  @Delete("fees/plans/:id")
  deletePlan(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.deleteStructure(user.tenantId, id);
  }

  @Get("fees/settings")
  settings(@CurrentUser() user: AuthUser) {
    return this.fees.settings(user.tenantId);
  }

  @Patch("fees/settings")
  saveSettings(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.saveSettings(user.tenantId, body);
  }

  @Get("fees/invoice-print")
  invoicePrint(@CurrentUser() user: AuthUser) {
    return this.fees.invoicePrint(user.tenantId);
  }

  @Patch("fees/invoice-print")
  saveInvoicePrint(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.saveInvoicePrint(user.tenantId, body);
  }

  @Get("fees/methods")
  methods(@CurrentUser() user: AuthUser) {
    return this.fees.listMethods(user.tenantId);
  }

  @Post("fees/methods")
  createMethod(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.saveMethod(user.tenantId, body);
  }

  @Patch("fees/methods/:id")
  updateMethod(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.fees.saveMethod(user.tenantId, body, id);
  }

  @Get("fees/bank-payments")
  bankPayments(@CurrentUser() user: AuthUser, @Query() query: Record<string, string | undefined>) {
    return this.fees.listBankPayments(user, query);
  }

  @Post("fees/bank-payments")
  createBankPayment(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.createBankPayment(user, body);
  }

  @Get("fees/bank-payments/:id")
  bankPayment(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.getBankPayment(user, id);
  }

  @Patch("fees/bank-payments/:id")
  decideBankPayment(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.fees.decideBankPayment(user.tenantId, id, body, user);
  }

  @Get("fees/installments")
  installments(@CurrentUser() user: AuthUser) {
    return this.fees.listInstallments(user.tenantId);
  }

  @Post("fees/installments")
  createInstallment(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.saveInstallment(user.tenantId, body);
  }

  @Patch("fees/installments/:id")
  updateInstallment(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.fees.saveInstallment(user.tenantId, body, id);
  }

  @Get("fees/installment-schedule")
  schedule(@Query("month") month: string, @Query("splits") splits?: string, @Query("dueDay") dueDay?: string) {
    return this.fees.installmentSchedule(month, Number(splits || 12), Number(dueDay || 10));
  }

  @Get("fees/history")
  history(@CurrentUser() user: AuthUser, @Query() query: Record<string, string | undefined>) {
    return this.fees.history(user.tenantId, query);
  }

  @Get("fees/discounts")
  discounts(@CurrentUser() user: AuthUser) {
    return this.fees.listDiscounts(user.tenantId);
  }

  @Post("fees/discounts")
  createDiscount(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.saveDiscount(user.tenantId, body, user);
  }

  @Post("fees/discounts/:id/approve")
  approveDiscount(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.decideDiscount(user.tenantId, id, "approved", user);
  }

  @Post("fees/discounts/:id/reject")
  rejectDiscount(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.decideDiscount(user.tenantId, id, "rejected", user);
  }

  @Get("fees/refunds")
  refunds(@CurrentUser() user: AuthUser) {
    return this.fees.listRefunds(user.tenantId);
  }

  @Post("fees/refunds")
  createRefund(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.fees.requestRefund(user.tenantId, body, user);
  }

  @Post("fees/refunds/:id/approve")
  approveRefund(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.decideRefund(user.tenantId, id, "approved", user);
  }

  @Post("fees/refunds/:id/reject")
  rejectRefund(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.decideRefund(user.tenantId, id, "rejected", user);
  }

  @Post("fees/invoices/:id/cancel")
  cancelInvoice(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.fees.cancelInvoice(user.tenantId, id, user);
  }

  @Get("fees/reports/pack")
  reports(@CurrentUser() user: AuthUser, @Query() query: Record<string, string | undefined>) {
    return this.fees.reports(user.tenantId, query);
  }

  @Get("fees/portal")
  portal(@CurrentUser() user: AuthUser) {
    return this.fees.portal(user);
  }
}
