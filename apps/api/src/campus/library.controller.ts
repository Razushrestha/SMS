import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { LibraryService } from "./library.service";

@Controller()
@UseGuards(AuthGuard)
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get("library/categories")
  categories(@CurrentUser() user: AuthUser) {
    return this.library.listCategories(user.tenantId);
  }

  @Post("library/categories")
  createCategory(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.library.saveCategory(user.tenantId, body);
  }

  @Patch("library/categories/:id")
  updateCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.library.saveCategory(user.tenantId, body, id);
  }

  @Delete("library/categories/:id")
  deleteCategory(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.library.deleteCategory(user.tenantId, id);
  }

  @Get("library/books")
  books(@CurrentUser() user: AuthUser) {
    return this.library.listBooks(user.tenantId);
  }

  @Post("library/books")
  createBook(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.library.saveBook(user.tenantId, body);
  }

  @Patch("library/books/:id")
  updateBook(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.library.saveBook(user.tenantId, body, id);
  }

  @Delete("library/books/:id")
  deleteBook(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.library.deleteBook(user.tenantId, id);
  }

  @Get("library/members")
  members(@CurrentUser() user: AuthUser) {
    return this.library.listMembers(user.tenantId);
  }

  @Post("library/members")
  createMember(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.library.addMember(user.tenantId, body);
  }

  @Delete("library/members/:id")
  deleteMember(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.library.deleteMember(user.tenantId, id);
  }

  @Get("library/issues")
  issues(@CurrentUser() user: AuthUser, @Query("open") open?: string, @Query("memberId") memberId?: string) {
    return this.library.listIssues(user.tenantId, { openOnly: open === "1" || open === "true", memberId: memberId || undefined });
  }

  @Post("library/issues")
  issueBook(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.library.issueBook(user.tenantId, body);
  }

  @Patch("library/issues/:id/return")
  returnBook(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.library.returnBook(user.tenantId, id);
  }
}
