import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  employees,
  libraryBookCategories,
  libraryBooks,
  libraryIssues,
  libraryMembers,
  students,
  subjectCatalog,
  type Database,
} from "@nepatronix/db";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { DB } from "../db/db.module";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function optional(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function unique(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "23505";
}

function bookCopies(value: unknown) {
  const raw = value === undefined || value === null || value === "" ? 1 : Number(value);
  if (!Number.isFinite(raw) || raw < 1 || !Number.isInteger(raw)) {
    throw new BadRequestException("Quantity must be a whole number of 1 or more.");
  }
  return raw;
}

function bookPrice(value: unknown) {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(/,/g, "") : "";
  if (!raw) return "0.00";
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new BadRequestException("Book price must be zero or more.");
  return Number(raw).toFixed(2);
}

function dateKey(value: unknown, label: string) {
  const text = required(value, label);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new BadRequestException(`${label} is not a valid date.`);
  return text;
}

@Injectable()
export class LibraryService {
  constructor(@Inject(DB) private readonly db: Database) {}

  listCategories(tenantId: string) {
    return this.db.select().from(libraryBookCategories).where(eq(libraryBookCategories.tenantId, tenantId)).orderBy(libraryBookCategories.name);
  }

  async saveCategory(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name, "Category name");
    try {
      if (id) {
        await this.db.update(libraryBookCategories).set({ name }).where(and(eq(libraryBookCategories.id, id), eq(libraryBookCategories.tenantId, tenantId)));
        return (await this.listCategories(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(libraryBookCategories).values({ tenantId, name }).returning({ id: libraryBookCategories.id });
      return (await this.listCategories(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (unique(error)) throw new ConflictException("That category already exists.");
      throw error;
    }
  }

  async deleteCategory(tenantId: string, id: string) {
    const [used] = await this.db
      .select({ id: libraryBooks.id })
      .from(libraryBooks)
      .where(and(eq(libraryBooks.tenantId, tenantId), eq(libraryBooks.categoryId, id)))
      .limit(1);
    if (used) throw new BadRequestException("Move books off this category before deleting it.");
    await this.db.delete(libraryBookCategories).where(and(eq(libraryBookCategories.id, id), eq(libraryBookCategories.tenantId, tenantId)));
    return { ok: true };
  }

  private async openCopies(tenantId: string, bookId: string) {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(libraryIssues)
      .where(and(eq(libraryIssues.tenantId, tenantId), eq(libraryIssues.bookId, bookId), isNull(libraryIssues.returnedOn)));
    return Number(row?.n ?? 0);
  }

  async listBooks(tenantId: string) {
    const rows = await this.db
      .select({
        id: libraryBooks.id,
        title: libraryBooks.title,
        bookNo: libraryBooks.bookNo,
        isbn: libraryBooks.isbn,
        publisher: libraryBooks.publisher,
        author: libraryBooks.author,
        rackNumber: libraryBooks.rackNumber,
        copies: libraryBooks.copies,
        price: libraryBooks.price,
        description: libraryBooks.description,
        categoryId: libraryBooks.categoryId,
        categoryName: libraryBookCategories.name,
        subjectId: libraryBooks.subjectId,
        subjectName: subjectCatalog.name,
      })
      .from(libraryBooks)
      .leftJoin(libraryBookCategories, eq(libraryBookCategories.id, libraryBooks.categoryId))
      .leftJoin(subjectCatalog, eq(subjectCatalog.id, libraryBooks.subjectId))
      .where(eq(libraryBooks.tenantId, tenantId))
      .orderBy(libraryBooks.title);
    const open = await this.db
      .select({ bookId: libraryIssues.bookId, n: sql<number>`count(*)::int` })
      .from(libraryIssues)
      .where(and(eq(libraryIssues.tenantId, tenantId), isNull(libraryIssues.returnedOn)))
      .groupBy(libraryIssues.bookId);
    const issued = new Map(open.map((row) => [row.bookId, Number(row.n)]));
    return rows.map((row) => ({ ...row, available: Math.max(0, row.copies - (issued.get(row.id) ?? 0)) }));
  }

  private async requireCategory(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: libraryBookCategories.id })
      .from(libraryBookCategories)
      .where(and(eq(libraryBookCategories.id, id), eq(libraryBookCategories.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("That book category was not found.");
    return row.id;
  }

  private async requireSubject(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: subjectCatalog.id })
      .from(subjectCatalog)
      .where(and(eq(subjectCatalog.id, id), eq(subjectCatalog.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("That subject was not found.");
    return row.id;
  }

  async saveBook(tenantId: string, body: Record<string, unknown>, id?: string) {
    const title = required(body.title, "Book title");
    const categoryId = await this.requireCategory(tenantId, required(body.categoryId, "Book category"));
    const subjectId = await this.requireSubject(tenantId, required(body.subjectId, "Subject"));
    const copies = bookCopies(body.quantity ?? body.copies);
    if (id) {
      const open = await this.openCopies(tenantId, id);
      if (copies < open) throw new BadRequestException(`This book has ${open} copies still issued.`);
    }
    const values = {
      title,
      categoryId,
      subjectId,
      bookNo: optional(body.bookNo),
      isbn: optional(body.isbn),
      publisher: optional(body.publisher),
      author: optional(body.author),
      rackNumber: optional(body.rackNumber),
      copies,
      price: bookPrice(body.price),
      description: optional(body.description),
    };
    try {
      if (id) {
        const updated = await this.db
          .update(libraryBooks)
          .set(values)
          .where(and(eq(libraryBooks.id, id), eq(libraryBooks.tenantId, tenantId)))
          .returning({ id: libraryBooks.id });
        if (!updated.length) throw new NotFoundException("That book was not found.");
        return (await this.listBooks(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(libraryBooks).values({ tenantId, ...values }).returning({ id: libraryBooks.id });
      return (await this.listBooks(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That book number is already in use.");
      throw error;
    }
  }

  async deleteBook(tenantId: string, id: string) {
    const open = await this.openCopies(tenantId, id);
    if (open) throw new BadRequestException("Return issued copies before deleting this book.");
    await this.db.delete(libraryBooks).where(and(eq(libraryBooks.id, id), eq(libraryBooks.tenantId, tenantId)));
    return { ok: true };
  }

  listMembers(tenantId: string) {
    return this.db
      .select({
        id: libraryMembers.id,
        studentId: libraryMembers.studentId,
        employeeId: libraryMembers.employeeId,
        name: sql<string>`coalesce(${students.name}, ${employees.name})`,
        kind: sql<string>`case when ${libraryMembers.studentId} is null then 'Staff' else 'Student' end`,
        memberNo: sql<string>`coalesce(${students.registrationNo}, ${employees.staffCode})`,
        email: sql<string | null>`coalesce(${students.email}, ${employees.email})`,
        mobile: sql<string | null>`coalesce(${students.smsPhone}, ${employees.phone})`,
        photoUrl: sql<string | null>`coalesce(${students.photoUrl}, ${employees.photoUrl})`,
      })
      .from(libraryMembers)
      .leftJoin(students, eq(students.id, libraryMembers.studentId))
      .leftJoin(employees, eq(employees.id, libraryMembers.employeeId))
      .where(eq(libraryMembers.tenantId, tenantId))
      .orderBy(sql`coalesce(${students.name}, ${employees.name})`);
  }

  async addMember(tenantId: string, body: Record<string, unknown>) {
    const memberType = String(body.memberType ?? "").trim().toLowerCase();
    let studentId = optional(body.studentId);
    let employeeId = optional(body.employeeId);
    const personId = optional(body.memberId);
    if (memberType === "student" || (!memberType && personId && !employeeId)) {
      studentId = personId ?? studentId;
      employeeId = null;
    } else if (memberType === "staff" || memberType === "teacher") {
      employeeId = personId ?? employeeId;
      studentId = null;
    }
    if (!studentId && !employeeId) throw new BadRequestException("Member ID is required.");
    if (studentId && employeeId) throw new BadRequestException("Pick either a student or staff member.");
    if (studentId) {
      const [row] = await this.db
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
        .limit(1);
      if (!row) throw new BadRequestException("That student was not found.");
    }
    if (employeeId) {
      const [row] = await this.db
        .select({ id: employees.id })
        .from(employees)
        .where(and(eq(employees.id, employeeId), eq(employees.tenantId, tenantId)))
        .limit(1);
      if (!row) throw new BadRequestException("That staff member was not found.");
    }
    try {
      await this.db.insert(libraryMembers).values({ tenantId, studentId, employeeId });
    } catch (error) {
      if (unique(error)) throw new ConflictException("That member is already in the library.");
      throw error;
    }
    return this.listMembers(tenantId);
  }

  async deleteMember(tenantId: string, id: string) {
    const [open] = await this.db
      .select({ id: libraryIssues.id })
      .from(libraryIssues)
      .where(and(eq(libraryIssues.tenantId, tenantId), eq(libraryIssues.memberId, id), isNull(libraryIssues.returnedOn)))
      .limit(1);
    if (open) throw new BadRequestException("Return issued books before cancelling this membership.");
    await this.db.delete(libraryMembers).where(and(eq(libraryMembers.id, id), eq(libraryMembers.tenantId, tenantId)));
    return { ok: true };
  }

  async listIssues(tenantId: string, options: { openOnly?: boolean; memberId?: string } = {}) {
    const filters = [eq(libraryIssues.tenantId, tenantId)];
    if (options.memberId) filters.push(eq(libraryIssues.memberId, options.memberId));
    if (options.openOnly) filters.push(isNull(libraryIssues.returnedOn));
    return this.db
      .select({
        id: libraryIssues.id,
        bookId: libraryIssues.bookId,
        bookTitle: libraryBooks.title,
        bookNo: libraryBooks.bookNo,
        isbn: libraryBooks.isbn,
        author: libraryBooks.author,
        subjectId: libraryBooks.subjectId,
        subjectName: subjectCatalog.name,
        memberId: libraryIssues.memberId,
        memberName: sql<string>`coalesce(${students.name}, ${employees.name})`,
        issuedOn: libraryIssues.issuedOn,
        dueOn: libraryIssues.dueOn,
        returnedOn: libraryIssues.returnedOn,
      })
      .from(libraryIssues)
      .innerJoin(libraryBooks, eq(libraryBooks.id, libraryIssues.bookId))
      .innerJoin(libraryMembers, eq(libraryMembers.id, libraryIssues.memberId))
      .leftJoin(subjectCatalog, eq(subjectCatalog.id, libraryBooks.subjectId))
      .leftJoin(students, eq(students.id, libraryMembers.studentId))
      .leftJoin(employees, eq(employees.id, libraryMembers.employeeId))
      .where(and(...filters))
      .orderBy(desc(libraryIssues.issuedOn));
  }

  async issueBook(tenantId: string, body: Record<string, unknown>) {
    const bookId = required(body.bookId, "Book");
    const memberId = required(body.memberId, "Member");
    const issuedOn = dateKey(body.issuedOn ?? new Date().toISOString().slice(0, 10), "Issue date");
    const dueOn = dateKey(body.dueOn ?? body.returnDate, "Return date");
    if (dueOn < issuedOn) throw new BadRequestException("Return date cannot be before the issue date.");
    const [book] = await this.db
      .select({ id: libraryBooks.id, copies: libraryBooks.copies })
      .from(libraryBooks)
      .where(and(eq(libraryBooks.id, bookId), eq(libraryBooks.tenantId, tenantId)))
      .limit(1);
    if (!book) throw new BadRequestException("That book was not found.");
    const [member] = await this.db
      .select({ id: libraryMembers.id })
      .from(libraryMembers)
      .where(and(eq(libraryMembers.id, memberId), eq(libraryMembers.tenantId, tenantId)))
      .limit(1);
    if (!member) throw new BadRequestException("That member was not found.");
    const open = await this.db
      .select({ id: libraryIssues.id, memberId: libraryIssues.memberId })
      .from(libraryIssues)
      .where(and(eq(libraryIssues.tenantId, tenantId), eq(libraryIssues.bookId, bookId), isNull(libraryIssues.returnedOn)));
    if (open.some((row) => row.memberId === memberId)) throw new ConflictException("That member already has this book.");
    if (open.length >= book.copies) throw new BadRequestException("No copies of this book are available.");
    await this.db.insert(libraryIssues).values({ tenantId, bookId, memberId, issuedOn, dueOn });
    return this.listIssues(tenantId, { memberId });
  }

  async returnBook(tenantId: string, id: string) {
    const updated = await this.db
      .update(libraryIssues)
      .set({ returnedOn: new Date().toISOString().slice(0, 10) })
      .where(and(eq(libraryIssues.id, id), eq(libraryIssues.tenantId, tenantId), isNull(libraryIssues.returnedOn)))
      .returning({ id: libraryIssues.id });
    if (!updated.length) throw new BadRequestException("That book is not currently issued.");
    return { ok: true };
  }
}
