/**
 * Student Business & API Service
 */
import { studentsApi } from "@/api/services";
import { isBrowserOnly } from "@/utils/browser-only";
import { fetchAllPages } from "@/utils/fetch-all-pages";

export const studentService = {
  /**
   * Fetch all students from API with fallback and error handling
   */
  async getAll(params = {}) {
    try {
      return await fetchAllPages(studentsApi.getAll, params);
    } catch (err) {
      console.error("[StudentService.getAll] Error fetching students:", err);
      return [];
    }
  },

  /**
   * Fetch a single student by ID
   */
  async getById(id) {
    return studentsApi.getOne(id);
  },

  /**
   * Create a new student record
   */
  async create(payload) {
    return studentsApi.create(payload);
  },

  /**
   * Update student record
   */
  async update(id, payload) {
    return studentsApi.update(id, payload);
  },

  /**
   * Delete student record
   */
  async delete(id) {
    return studentsApi.delete(id);
  },

  /**
   * Restore deleted student
   */
  async restore(id) {
    return studentsApi.restore(id);
  },

  /**
   * Normalize and retrieve enrolled leads from local lead stores
   */
  getEnrolledLeads() {
    const leadStoreKeys = [
      "educrm_leads_store_COURSE_CENTER",
      "educrm_leads_store_SCHOOL",
      "educrm_leads_store_KINDERGARTEN",
    ];
    const enrolledLeads = [];

    leadStoreKeys.forEach((key) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const leads = JSON.parse(raw);
          const list = leads.filter(
            (l) => isBrowserOnly(l.id) && (l.stage === "ENROLLED" || l.status === "ENROLLED")
          );
          enrolledLeads.push(...list);
        }
      } catch (e) {
        console.warn(`[StudentService] Failed to read lead key ${key}`, e);
      }
    });

    return enrolledLeads.map((l) => {
      const names = (l.fullName || "").trim().split(" ");
      const fName = l.firstName || names[0] || "O'quvchi";
      const lName = l.lastName || names.slice(1).join(" ") || "—";
      return {
        id: l.id || `lead-${Date.now()}`,
        firstName: fName,
        lastName: lName,
        phone: l.phone || "",
        parentName: l.parentName || "-",
        parentPhone: l.parentPhone || "",
        address: l.address || "Manzil kiritilmagan",
        balance: Number(l.amount) || 0,
        status: "ACTIVE",
        enrollments: l.courseName ? [{ id: `en-${l.id}`, group: { name: l.courseName } }] : [],
        createdAt: l.createdAt || new Date().toISOString(),
      };
    });
  },

  /**
   * Get wizard students that never reached the server
   */
  getSavedStudents() {
    try {
      const raw = localStorage.getItem("educrm_students_store");
      return raw ? JSON.parse(raw).filter((s) => isBrowserOnly(s.id)) : [];
    } catch {
      return [];
    }
  },

  /**
   * API students plus local records that never reached the server
   */
  async getCombinedStudentsList() {
    const students = await this.getAll();
    const keyOf = (s) => (s.phone || "").replace(/\D/g, "") || s.id;
    const seenKeys = new Set(students.map(keyOf));
    const result = [];

    [...this.getSavedStudents(), ...this.getEnrolledLeads()].forEach((s) => {
      if (!seenKeys.has(keyOf(s))) {
        seenKeys.add(keyOf(s));
        result.push(s);
      }
    });
    return [...result, ...students];
  },
};
