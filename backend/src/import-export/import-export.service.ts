import { Injectable, BadRequestException, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { AuditAction, PaymentMethod, Prisma } from "@prisma/client";
import { CashboxService } from "../finance/services/cashbox.service";
import { recordPayment, Tx } from "../finance/ledger";
import {
  ImportEntityType,
  PreviewImportDto,
  ConfirmImportDto,
  ExportQueryDto,
} from "./dto/import-export.dto";
import { BranchContext, buildBranchWhere } from "../auth/branch-access";

type StudentRow = Omit<Prisma.StudentCreateManyInput, "organizationId">;
type CustomerRow = Omit<Prisma.CustomerCreateManyInput, "organizationId">;
type LeadRow = Omit<Prisma.LeadCreateManyInput, "organizationId">;
type PaymentRow = Pick<
  Prisma.PaymentUncheckedCreateInput,
  "studentId" | "customerId" | "amount" | "method" | "notes"
>;

@Injectable()
export class ImportExportService {
  private readonly logger = new Logger(ImportExportService.name);

  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private cashboxService: CashboxService
  ) {}

  // Parse CSV string into array of objects
  parseCsv(csvContent: string): Record<string, any>[] {
    if (!csvContent || typeof csvContent !== "string") return [];

    // Remove BOM if present
    const cleanContent = csvContent.replace(/^\uFEFF/, "").trim();
    const lines = cleanContent.split(/\r\n|\n|\r/);
    if (lines.length < 2) return [];

    // Detect delimiter (, or ;)
    const headerLine = lines[0];
    const delimiter = headerLine.includes(";") && !headerLine.includes(",") ? ";" : ",";

    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let current = "";
      let inQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseLine(lines[0]).map((h) => h.replace(/^["']|["']$/g, "").trim());

    const rows: Record<string, any>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = parseLine(line);
      const row: Record<string, any> = {};

      headers.forEach((header, idx) => {
        let val = values[idx] !== undefined ? values[idx] : "";
        val = val.replace(/^["']|["']$/g, "").trim();
        row[header] = val;
      });

      rows.push(row);
    }

    return rows;
  }

  // Convert array of objects to CSV string
  toCsv(headers: { key: string; label: string }[], data: Record<string, any>[]): string {
    const headerRow = headers.map((h) => `"${h.label.replace(/"/g, '""')}"`).join(",");
    const dataRows = data.map((item) =>
      headers
        .map((h) => {
          const val = item[h.key] !== undefined && item[h.key] !== null ? String(item[h.key]) : "";
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(",")
    );

    return "\uFEFF" + [headerRow, ...dataRows].join("\r\n");
  }

  async preview(data: PreviewImportDto, orgId: string) {
    let rows = data.rows || [];

    if (data.csvContent) {
      rows = this.parseCsv(data.csvContent);
    }

    if (rows.length === 0) {
      throw new BadRequestException("Import qilish uchun hech qanday ma'lumot topilmadi");
    }

    const validRows: Record<string, unknown>[] = [];
    const errors: { row: number; field: string; error: string; data: Record<string, unknown> }[] =
      [];

    // Archived students count too: their phone is still taken in the database.
    const existingPhones = new Set<string>();
    if (data.entityType === ImportEntityType.STUDENT) {
      const students = await this.prisma.student.findMany({
        where: { organizationId: orgId },
        select: { phone: true },
      });
      students.forEach((s) => existingPhones.add(s.phone));
    }

    rows.forEach((rawRow, idx) => {
      const rowNum = idx + 1;
      const row: Record<string, any> = {};

      // Normalize keys to lowercase/camelCase
      Object.entries(rawRow).forEach(([k, v]) => {
        const key = k.toLowerCase().replace(/[\s_-]+/g, "");
        row[key] = v;
      });

      if (data.entityType === ImportEntityType.STUDENT) {
        const firstName = row.firstname || row.ism || row.name?.split(" ")[0];
        const lastName = row.lastname || row.familiya || row.name?.split(" ")[1] || "";
        const phone = row.phone || row.telefon || row.tel;

        if (!firstName) {
          errors.push({ row: rowNum, field: "firstName", error: "Ism kiritilmagan", data: rawRow });
          return;
        }
        if (!phone) {
          errors.push({
            row: rowNum,
            field: "phone",
            error: "Telefon raqami kiritilmagan",
            data: rawRow,
          });
          return;
        }

        const formattedPhone = String(phone).replace(/\s+/g, "");
        if (existingPhones.has(formattedPhone)) {
          errors.push({
            row: rowNum,
            field: "phone",
            error: "Ushbu telefon raqami bilan talaba allaqachon mavjud",
            data: rawRow,
          });
          return;
        }
        existingPhones.add(formattedPhone);

        validRows.push({
          firstName,
          lastName,
          phone: formattedPhone,
          level: row.level || row.daraja || null,
          source: row.source || row.manba || "IMPORT",
        });
      } else if (data.entityType === ImportEntityType.CUSTOMER) {
        const firstName = row.firstname || row.ism || row.name?.split(" ")[0];
        const lastName = row.lastname || row.familiya || row.name?.split(" ")[1] || "";
        const phone = row.phone || row.telefon || row.tel;

        if (!firstName) {
          errors.push({ row: rowNum, field: "firstName", error: "Ism kiritilmagan", data: rawRow });
          return;
        }
        if (!phone) {
          errors.push({
            row: rowNum,
            field: "phone",
            error: "Telefon raqami kiritilmagan",
            data: rawRow,
          });
          return;
        }

        const formattedPhone = String(phone).replace(/\s+/g, "");
        validRows.push({
          firstName,
          lastName,
          phone: formattedPhone,
          company: row.company || row.kompaniya || null,
          email: row.email || null,
        });
      } else if (data.entityType === ImportEntityType.LEAD) {
        const fullName =
          row.fullname ||
          row.name ||
          [row.ism || row.firstname, row.familiya || row.lastname].filter(Boolean).join(" ");
        const target = row.sinfyokikurs && `Yo'nalish: ${row.sinfyokikurs}`;
        const phone = row.phone || row.telefon || row.tel;

        if (!fullName) {
          errors.push({
            row: rowNum,
            field: "fullName",
            error: "F.I.SH kiritilmagan",
            data: rawRow,
          });
          return;
        }
        if (!phone) {
          errors.push({
            row: rowNum,
            field: "phone",
            error: "Telefon raqami kiritilmagan",
            data: rawRow,
          });
          return;
        }

        validRows.push({
          fullName,
          phone: String(phone).replace(/\s+/g, ""),
          source: row.source || row.manba || "IMPORT",
          amount: Number(row.amount || row.kutilayotgansumma) || null,
          notes: [row.notes || row.izoh, target].filter(Boolean).join(". ") || null,
        });
      } else if (data.entityType === ImportEntityType.PAYMENT) {
        const amount = Number(row.amount || row.summa || row.narx);
        const studentId = row.studentid || row.talabaid;
        const customerId = row.customerid || row.mijozid;

        if (!amount || isNaN(amount) || amount <= 0) {
          errors.push({
            row: rowNum,
            field: "amount",
            error: "To'lov summasi noto'g'ri",
            data: rawRow,
          });
          return;
        }
        const method = String(row.method || row.usul || "CASH").toUpperCase();
        if (!(method in PaymentMethod)) {
          errors.push({
            row: rowNum,
            field: "method",
            error: "To'lov usuli noto'g'ri",
            data: rawRow,
          });
          return;
        }

        validRows.push({
          studentId: studentId || null,
          customerId: customerId || null,
          amount,
          method,
          notes: row.notes || row.izoh || "Import to'lovi",
        });
      }
    });

    return {
      entityType: data.entityType,
      totalRows: rows.length,
      validCount: validRows.length,
      invalidCount: errors.length,
      errors,
      preview: validRows.slice(0, 10),
      validRows,
    };
  }

  async confirm(data: ConfirmImportDto, orgId: string, userId?: string) {
    // The rows come back from the browser, so they are checked again.
    const { validRows, errors } = await this.preview(data, orgId);
    if (errors.length > 0) {
      throw new BadRequestException(`${errors[0].row}-qator: ${errors[0].error}`);
    }
    const importedCount = await this.saveRows(data.entityType, validRows, orgId, userId);

    await this.auditService.log({
      organizationId: orgId,
      userId,
      action: AuditAction.CREATE,
      entityType: `BulkImport_${data.entityType}`,
      entityId: `imported_${importedCount}_records`,
      after: { count: importedCount, entityType: data.entityType },
    });

    return { success: true, entityType: data.entityType, importedCount };
  }

  /** Saves all rows or none. */
  private async saveRows(type: ImportEntityType, rows: unknown[], orgId: string, userId?: string) {
    const own = <T>() => (rows as T[]).map((row) => ({ ...row, organizationId: orgId }));
    switch (type) {
      case ImportEntityType.STUDENT:
        return (await this.prisma.student.createMany({ data: own<StudentRow>() })).count;
      case ImportEntityType.CUSTOMER:
        return (await this.prisma.customer.createMany({ data: own<CustomerRow>() })).count;
      case ImportEntityType.LEAD:
        return (await this.prisma.lead.createMany({ data: own<LeadRow>() })).count;
      default:
        return this.savePayments(rows as PaymentRow[], orgId, userId);
    }
  }

  private async savePayments(rows: PaymentRow[], organizationId: string, receivedById?: string) {
    const cashbox = await this.cashboxService.ensureDefaultCashbox(organizationId);
    const batch = `IMP-${Date.now()}`;
    await this.prisma.$transaction(
      async (tx) => {
        for (const [index, row] of rows.entries()) {
          await recordPayment(tx, {
            ...row,
            organizationId,
            branchId: await this.payerBranch(tx, row, organizationId),
            cashboxId: cashbox.id,
            receivedById,
            receiptNumber: `${batch}-${index + 1}`,
          });
        }
      },
      // shortcut: about 5 queries a row inside one request, move to a job above ~5000 rows
      { timeout: 120000 }
    );
    return rows.length;
  }

  private async payerBranch(tx: Tx, row: PaymentRow, organizationId: string) {
    const own = (id: string) => ({ where: { id, organizationId, deletedAt: null } });
    const student = row.studentId ? await tx.student.findFirst(own(row.studentId)) : undefined;
    const customer = row.customerId ? await tx.customer.findFirst(own(row.customerId)) : undefined;
    if (student === null || customer === null) {
      throw new BadRequestException(
        `To'lovchi (${row.studentId || row.customerId}) ushbu tashkilotda topilmadi`
      );
    }
    return student?.branchId || customer?.branchId || null;
  }

  async export(
    entityType: ImportEntityType,
    query: ExportQueryDto,
    orgId: string,
    userId?: string,
    branchCtx?: BranchContext
  ) {
    let data: Record<string, unknown>[] = [];
    let headers: { key: string; label: string }[] = [];
    const branchFilter = branchCtx ? buildBranchWhere(branchCtx) : {};

    if (entityType === ImportEntityType.STUDENT) {
      headers = [
        { key: "id", label: "ID" },
        { key: "firstName", label: "Ism" },
        { key: "lastName", label: "Familiya" },
        { key: "phone", label: "Telefon" },
        { key: "balance", label: "Balans (UZS)" },
        { key: "status", label: "Holati" },
        { key: "source", label: "Manba" },
        { key: "createdAt", label: "Ro'yxatdan o'tgan sana" },
      ];
      data = await this.prisma.student.findMany({
        where: { organizationId: orgId, deletedAt: null, ...branchFilter },
        orderBy: { createdAt: "desc" },
      });
    } else if (entityType === ImportEntityType.CUSTOMER) {
      headers = [
        { key: "id", label: "ID" },
        { key: "firstName", label: "Ism" },
        { key: "lastName", label: "Familiya" },
        { key: "phone", label: "Telefon" },
        { key: "email", label: "Email" },
        { key: "company", label: "Kompaniya" },
        { key: "createdAt", label: "Yaratilgan sana" },
      ];
      data = await this.prisma.customer.findMany({
        where: { organizationId: orgId, deletedAt: null, ...branchFilter },
        orderBy: { createdAt: "desc" },
      });
    } else if (entityType === ImportEntityType.LEAD) {
      headers = [
        { key: "id", label: "ID" },
        { key: "fullName", label: "F.I.SH" },
        { key: "phone", label: "Telefon" },
        { key: "status", label: "Holati" },
        { key: "source", label: "Manba" },
        { key: "createdAt", label: "Tushgan sana" },
      ];
      data = await this.prisma.lead.findMany({
        where: { organizationId: orgId, deletedAt: null, ...branchFilter },
        orderBy: { createdAt: "desc" },
      });
    } else if (entityType === ImportEntityType.PAYMENT) {
      headers = [
        { key: "receiptNumber", label: "Chek №" },
        { key: "amount", label: "Summa (UZS)" },
        { key: "method", label: "To'lov usuli" },
        { key: "status", label: "Holati" },
        { key: "paymentDate", label: "Sana" },
        { key: "notes", label: "Izoh" },
      ];
      data = await this.prisma.payment.findMany({
        where: { organizationId: orgId, deletedAt: null, ...branchFilter },
        orderBy: { paymentDate: "desc" },
      });
    }

    await this.auditService.log({
      organizationId: orgId,
      userId,
      action: AuditAction.LOGIN, // Export audit marker
      entityType: `Export_${entityType}`,
      entityId: `exported_${data.length}_records`,
      after: { count: data.length, format: query.format || "csv" },
    });

    if (query.format === "json") {
      return { format: "json", data };
    }

    const csvString = this.toCsv(headers, data);
    return {
      format: "csv",
      filename: `${entityType.toLowerCase()}_export_${new Date().toISOString().split("T")[0]}.csv`,
      data: csvString,
      count: data.length,
    };
  }
}
