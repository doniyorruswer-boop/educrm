import { defineStore } from "pinia";

import { setupApi } from "@/api/services";
import BRAND_CONFIG from "@/config/brand.config";
import { THEME_COLORS } from "@/constants/colors.constants";
import { STORAGE_KEYS } from "@/constants/storage.constants";
import { setPrimaryColor } from "@/helper/theme";
import { safeJsonParse } from "@/utils/storage";

import { useAuthStore } from "./auth";

export const useTenantStore = defineStore("tenant", {
  state: () => ({
    isSetupCompleted: localStorage.getItem(STORAGE_KEYS.IS_SETUP_COMPLETED) === "true",
    businessType: localStorage.getItem(STORAGE_KEYS.BUSINESS_TYPE) || "COURSE_CENTER",
    organization: safeJsonParse(localStorage.getItem(STORAGE_KEYS.ORGANIZATION), {
      name: `${BRAND_CONFIG.name} Markazi`,
      slug: "main",
      primaryColor: THEME_COLORS.PRIMARY,
      currency: "UZS",
    }),
    organizations: safeJsonParse(localStorage.getItem(STORAGE_KEYS.ORGANIZATIONS), []),
    enabledModules: safeJsonParse(localStorage.getItem(STORAGE_KEYS.ENABLED_MODULES), [
      "LEADS",
      "STUDENTS",
      "GROUPS",
      "COURSES",
      "ATTENDANCE",
      "FINANCE",
      "SMS",
      "PAYMENTS",
      "CONTRACTS",
    ]),
    features: {
      gradingSystem: false,
      canteenService: false,
      transportService: false,
      contracts: true,
      trialLessons: true,
    },
    terminology: safeJsonParse(localStorage.getItem(STORAGE_KEYS.TERMINOLOGY), {
      studentLabel: "O'quvchi",
      teacherLabel: "O'qituvchi",
      groupLabel: "Guruh",
      courseLabel: "Kurs",
    }),
    loading: false,
  }),

  getters: {
    isSchool: (state) => state.businessType === "SCHOOL",
    isCourseCenter: (state) => state.businessType === "COURSE_CENTER",
    isKindergarten: (state) => state.businessType === "KINDERGARTEN",
    activeOrgId: (state) => state.organization?.id,
    hasModule: (state) => (moduleName) => {
      return state.enabledModules.includes(moduleName);
    },
    orgName: (state) => state.organization?.name || BRAND_CONFIG.name,
    classLabel: (state) => {
      if (state.businessType === "SCHOOL") return "Sinf";
      if (state.businessType === "KINDERGARTEN") return "Guruh";
      return "Guruh";
    },
    classesLabel: (state) => {
      if (state.businessType === "SCHOOL") return "Sinflar";
      if (state.businessType === "KINDERGARTEN") return "Guruhlar";
      return "Guruhlar";
    },
    teacherRoleLabel: (state) => {
      if (state.businessType === "SCHOOL") return "Sinf rahbari";
      if (state.businessType === "KINDERGARTEN") return "Tarbiyachi";
      return "Mentor";
    },
    studentLabel: (state) =>
      state.businessType === "KINDERGARTEN" ? "Tarbiyalanuvchi" : "O'quvchi",
    subjectLabel: (state) => (state.businessType === "KINDERGARTEN" ? "Mashg'ulot" : "Fan"),
    periodLabel: (state) => (state.businessType === "KINDERGARTEN" ? "Davr" : "Chorak"),
    // Bog'cha guruhining nomida "guruhi" so'zi bor, maktab sinfiga esa "sinf" qo'shiladi.
    classTitle: (state) => (name) =>
      state.businessType === "KINDERGARTEN" ? name : `${name} sinf`,
    promoteActionLabel: (state) => {
      if (state.businessType === "SCHOOL") return "Sinfni keyingi yilga o'tkazish";
      if (state.businessType === "KINDERGARTEN") return "Katta guruhga o'tkazish";
      return "Guruhni keyingi bosqichga o'tkazish";
    },
    newClassButtonLabel: (state) => {
      if (state.businessType === "SCHOOL") return "Yangi sinf";
      if (state.businessType === "KINDERGARTEN") return "Yangi guruh";
      return "Yangi guruh";
    },
  },

  actions: {
    async fetchOrganizations() {
      try {
        const res = await setupApi.getOrganizations();
        if (Array.isArray(res)) {
          this.organizations = res;
          localStorage.setItem(STORAGE_KEYS.ORGANIZATIONS, JSON.stringify(res));
        }
      } catch (err) {
        console.warn("Tashkilotlarni yuklashda xatolik:", err.message);
      }
    },

    // The server decides which tenant is open; the browser only remembers its answer.
    applyTenant(res) {
      this.isSetupCompleted = Boolean(res.isSetupCompleted);
      this.businessType = res.businessType || "COURSE_CENTER";
      this.organization = res.organization;
      this.enabledModules = res.enabledModules || this.enabledModules;
      this.features = { ...this.features, ...res.features };
      this.terminology = { ...this.terminology, ...res.terminology };
      if (res.organization.primaryColor) {
        setPrimaryColor(res.organization.primaryColor);
      }

      localStorage.setItem(STORAGE_KEYS.IS_SETUP_COMPLETED, String(this.isSetupCompleted));
      localStorage.setItem(STORAGE_KEYS.BUSINESS_TYPE, this.businessType);
      localStorage.setItem(STORAGE_KEYS.ORGANIZATION, JSON.stringify(this.organization));
      localStorage.setItem(STORAGE_KEYS.ENABLED_MODULES, JSON.stringify(this.enabledModules));
      localStorage.setItem(STORAGE_KEYS.TERMINOLOGY, JSON.stringify(this.terminology));
    },

    async fetchTenantConfig() {
      if (!localStorage.getItem(STORAGE_KEYS.TOKEN)) return;
      this.loading = true;
      try {
        const [status] = await Promise.all([setupApi.getStatus(), this.fetchOrganizations()]);
        if (status?.organization) this.applyTenant(status);
      } catch (err) {
        console.warn("Tenant konfiguratsiyasini yuklashda xatolik:", err.message);
      } finally {
        this.loading = false;
      }
    },

    async switchOrganization(orgId) {
      this.loading = true;
      try {
        const res = await setupApi.switchOrganization(orgId);
        useAuthStore().setAuth({ token: res.accessToken, refreshToken: res.refreshToken });
        this.applyTenant(res);
        return res;
      } finally {
        this.loading = false;
      }
    },

    async completeSetup(setupData) {
      this.loading = true;
      try {
        const res = await setupApi.initialize(setupData);
        if (res && res.success) {
          useAuthStore().setAuth({ token: res.accessToken, refreshToken: res.refreshToken });
          this.isSetupCompleted = true;
          this.businessType = setupData.businessType;
          this.organization = res.organization || {
            name: setupData.organizationName,
            businessType: setupData.businessType,
          };
          this.enabledModules = setupData.enabledModules;

          if (setupData.primaryColor) {
            setPrimaryColor(setupData.primaryColor);
          }

          localStorage.setItem(STORAGE_KEYS.IS_SETUP_COMPLETED, "true");
          localStorage.setItem(STORAGE_KEYS.BUSINESS_TYPE, this.businessType);
          localStorage.setItem(STORAGE_KEYS.ORGANIZATION, JSON.stringify(this.organization));
          localStorage.setItem(STORAGE_KEYS.ENABLED_MODULES, JSON.stringify(this.enabledModules));

          await this.fetchOrganizations();
          return res;
        }
        throw new Error(res?.message || "Setup amalga oshmadi");
      } catch (err) {
        console.error("Setup xatoligi:", err);
        throw err;
      } finally {
        this.loading = false;
      }
    },

    setBusinessType(type) {
      this.businessType = type;
      if (type === "SCHOOL") {
        this.terminology = {
          studentLabel: "O'quvchi",
          teacherLabel: "O'qituvchi",
          groupLabel: "Sinf",
          courseLabel: "Fan / Sinf",
        };
      } else if (type === "KINDERGARTEN") {
        this.terminology = {
          studentLabel: "Tarbiyalanuvchi",
          teacherLabel: "Tarbiyachi",
          groupLabel: "Guruh",
          courseLabel: "Mashg'ulot",
        };
      } else {
        this.terminology = {
          studentLabel: "O'quvchi",
          teacherLabel: "Mentor",
          groupLabel: "Guruh",
          courseLabel: "Kurs",
        };
      }
      localStorage.setItem(STORAGE_KEYS.TERMINOLOGY, JSON.stringify(this.terminology));
    },
  },
});
