/**
 * Student domain types and interfaces
 */

export type StudentStatus = "Faol" | "Nofaol" | "Arxiv" | "ACTIVE" | "INACTIVE";
export type StudentStage = "O'quvchi" | "Bitiruvchi" | "Ketgan" | "Sinovda";
export type StudentGender = "Erkak" | "Ayol" | "MALE" | "FEMALE";

export interface StudentEnrollment {
  id: string;
  group?: {
    id?: string;
    name: string;
  };
}

export interface Student {
  id: string;
  studentId?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  className?: string;
  stage?: StudentStage | string;
  phone: string;
  monthlyFee?: number;
  debt?: number;
  balance?: number;
  address?: string;
  enrollments?: StudentEnrollment[];
  parentName?: string;
  parentPhone?: string;
  createdAt: string;
  status: StudentStatus | string;
  gender?: StudentGender | string;
  birthDate?: string;
  syncedWithBackend?: boolean;
}

export interface StudentFilterParams {
  searchQuery?: string;
  className?: string;
  stage?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface CreateStudentPayload {
  fullName: string;
  phone: string;
  className?: string;
  stage?: string;
  monthlyFee?: number;
  debt?: number;
  parentName?: string;
  parentPhone?: string;
  gender?: string;
  birthDate?: string;
}

export interface UpdateStudentPayload extends Partial<CreateStudentPayload> {
  id: string;
}

/** POST /students qabul qiladigan maydonlar (qabul oynasi yuboradiganlari) */
export interface EnrollStudentPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  birthDate?: string;
  enrolledDate?: string;
  passportNumber?: string;
  pinfl?: string;
  gender?: string;
  status?: string;
  level?: string;
  contactTime?: string;
  studyDays?: string[];
  contractNumber?: string;
  region?: string;
  city?: string;
  address?: string;
  parentName?: string;
  parentPhone?: string;
  notes?: string;
}

/** GET /students javobidagi yozuv: summalar matn bo'lib keladi (Prisma Decimal) */
export interface ServerStudent {
  id: string;
  firstName: string;
  lastName: string | null;
  phone: string;
  status: string;
  balance: string;
  parentName: string | null;
  parentPhone: string | null;
  createdAt: string;
  enrollments: { group: { id: string; name: string; course?: { price: string } } }[];
}

export interface SchoolStudentForm {
  fullName: string;
  className: string;
  stage: string;
  phone: string;
  parentName?: string;
  parentPhone?: string;
}

export interface SchoolStudentRow extends SchoolStudentForm {
  id: string;
  studentId: string;
  classId?: string;
  monthlyFee: number;
  debt: number;
  createdAt: string;
  status: string;
}
