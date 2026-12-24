// Maktab ota-onalari ma'lumotlar bazasi (To'liq O'zbek tilida)

import { getKindergartenChildren, isKindergarten, storageKeyFor } from "@/api/kindergartenData";

export const initialSchoolParents = [
  {
    id: "par-1",
    fullName: "Abdullayev Bobur",
    phone: "+998 (90) 218-65-50",
    login: "abdullayev.bobur.ota",
    children: [{ id: "ch-101", name: "Abdullayeva Nozima", className: "2-B" }],
    lastLogin: null,
    createdAt: "2026-09-08",
    status: "active",
    telegram: "@abdullayev_bobur",
  },
  {
    id: "par-2",
    fullName: "Abdullayev Elyor",
    phone: "+998 (90) 558-85-39",
    login: "abdullayev.elyor.ota",
    children: [
      { id: "ch-102", name: "Abdullayeva Maftuna", className: "1-A" },
      { id: "ch-103", name: "Abdullayev Bobur", className: "5-A" },
    ],
    lastLogin: "06/07/2026 11:57",
    createdAt: "2026-09-07",
    status: "active",
    telegram: "@elyor_abdullayev",
  },
  {
    id: "par-3",
    fullName: "Abdullayev Husan",
    phone: "+998 (90) 754-35-80",
    login: "abdullayev.husan.ota",
    children: [{ id: "ch-104", name: "Abdullayev Ali", className: "1-B" }],
    lastLogin: null,
    createdAt: "2026-09-06",
    status: "active",
    telegram: "@husan_abd",
  },
  {
    id: "par-4",
    fullName: "Abdullayev Jaloliddin",
    phone: "+998 (90) 466-29-25",
    login: "abdullayev.jaloliddin.ota",
    children: [{ id: "ch-105", name: "Abdullayeva Dildora", className: "5-A" }],
    lastLogin: null,
    createdAt: "2026-09-05",
    status: "active",
    telegram: "",
  },
  {
    id: "par-5",
    fullName: "Abdullayev Mirjalol",
    phone: "+998 (90) 396-29-34",
    login: "abdullayev.mirjalol.ota",
    children: [{ id: "ch-106", name: "Abdullayeva Nozima", className: "2-B" }],
    lastLogin: null,
    createdAt: "2026-09-04",
    status: "active",
    telegram: "",
  },
  {
    id: "par-6",
    fullName: "Abdullayev Muhammad",
    phone: "+998 (90) 705-00-94",
    login: "abdullayev.muhammad.ota",
    children: [{ id: "ch-107", name: "Abdullayev Shoxrux", className: "2-B" }],
    lastLogin: null,
    createdAt: "2026-09-03",
    status: "active",
    telegram: "@muhammad_ota",
  },
  {
    id: "par-7",
    fullName: "Abdullayev Qodir",
    phone: "+998 (90) 398-26-90",
    login: "abdullayev.qodir.ota",
    children: [{ id: "ch-108", name: "Abdullayeva Kumush", className: "2-A" }],
    lastLogin: null,
    createdAt: "2026-09-02",
    status: "active",
    telegram: "",
  },
  {
    id: "par-8",
    fullName: "Abdullayev Sayfiddin",
    phone: "+998 (90) 517-60-66",
    login: "abdullayev.sayfiddin.ota",
    children: [{ id: "ch-109", name: "Abdullayeva Zilola", className: "4-B" }],
    lastLogin: null,
    createdAt: "2026-09-01",
    status: "active",
    telegram: "",
  },
  {
    id: "par-9",
    fullName: "Abdullayev Shoxrux",
    phone: "+998 (90) 214-75-49",
    login: "abdullayev.shoxrux.ota",
    children: [{ id: "ch-110", name: "Abdullayev Ali", className: "7-A" }],
    lastLogin: null,
    createdAt: "2026-08-30",
    status: "active",
    telegram: "",
  },
  {
    id: "par-10",
    fullName: "Bekmirzayeva Gulnoza",
    phone: "+998 (93) 321-44-11",
    login: "bekmirzayeva.gulnoza.ona",
    children: [{ id: "ch-111", name: "Bekmirzayev Shohjahon", className: "3-A" }],
    lastLogin: "08/08/2026 09:30",
    createdAt: "2026-08-28",
    status: "active",
    telegram: "@gulnoza_bek",
  },
  {
    id: "par-11",
    fullName: "Karimov Alisher",
    phone: "+998 (97) 745-12-89",
    login: "karimov.alisher.ota",
    children: [
      { id: "ch-112", name: "Karimova Madina", className: "6-B" },
      { id: "ch-113", name: "Karimov Jasur", className: "8-A" },
    ],
    lastLogin: "02/09/2026 16:45",
    createdAt: "2026-08-25",
    status: "active",
    telegram: "@alisher_karimov",
  },
  {
    id: "par-12",
    fullName: "Xoliqova Nargiza",
    phone: "+998 (94) 620-33-77",
    login: "xoliqova.nargiza.ona",
    children: [{ id: "ch-114", name: "Xoliqov Azizbek", className: "1-A" }],
    lastLogin: null,
    createdAt: "2026-08-20",
    status: "active",
    telegram: "",
  },
  {
    id: "par-13",
    fullName: "Qodirov Jamshid",
    phone: "+998 (91) 450-78-90",
    login: "qodirov.jamshid.ota",
    children: [{ id: "ch-115", name: "Qodirova Laylo", className: "11-A" }],
    lastLogin: "01/09/2026 14:20",
    createdAt: "2026-08-15",
    status: "active",
    telegram: "@jamshid_qodirov",
  },
  {
    id: "par-14",
    fullName: "Rahmonov Sardor",
    phone: "+998 (90) 912-34-56",
    login: "rahmonov.sardor.ota",
    children: [{ id: "ch-116", name: "Rahmonova Diyora", className: "9-A" }],
    lastLogin: null,
    createdAt: "2026-08-10",
    status: "active",
    telegram: "",
  },
  {
    id: "par-15",
    fullName: "Tursunova Dilfuza",
    phone: "+998 (93) 111-22-33",
    login: "tursunova.dilfuza.ona",
    children: [{ id: "ch-117", name: "Tursunov Shahzod", className: "10-A" }],
    lastLogin: "05/09/2026 10:15",
    createdAt: "2026-08-05",
    status: "active",
    telegram: "@dilfuza_tursunova",
  },
];

const STORAGE_KEY = "crm_school_parents_v1";

/** Bog'cha ota-onalari guruhlardagi bolalardan olinadi, shunda ism va telefon ikki joyda bir xil. */
const kindergartenParents = () =>
  getKindergartenChildren(2)
    .map((child) => ({
      id: `par-${child.id}`,
      fullName: child.parentName,
      phone: child.parentPhone,
      login: generateLoginFromName(child.parentName),
      children: [{ id: child.id, name: child.fullName, className: child.className }],
      lastLogin: null,
      createdAt: "2026-09-08",
      status: "active",
      telegram: "",
    }))
    .filter((parent, i, all) => all.findIndex((p) => p.login === parent.login) === i);

export function loadSchoolParents(businessType) {
  const samples = isKindergarten(businessType) ? kindergartenParents() : initialSchoolParents;
  try {
    const raw = localStorage.getItem(storageKeyFor(STORAGE_KEY, businessType));
    if (!raw) {
      const initial = samples.map((p) => ({ ...p, isActive: p.isActive !== false }));
      saveSchoolParents(initial, businessType);
      return initial;
    }
    const data = JSON.parse(raw);
    if (Array.isArray(data) && data.length) {
      const normalized = data.map((p) => ({
        ...p,
        isActive: p.isActive !== undefined ? Boolean(p.isActive) : true,
      }));
      return normalized;
    }
    const initial = samples.map((p) => ({ ...p, isActive: p.isActive !== false }));
    return initial;
  } catch (e) {
    console.error("loadSchoolParents error:", e);
    return samples.map((p) => ({ ...p, isActive: p.isActive !== false }));
  }
}

export function saveSchoolParents(list, businessType) {
  try {
    localStorage.setItem(storageKeyFor(STORAGE_KEY, businessType), JSON.stringify(list));
  } catch (e) {
    console.error("saveSchoolParents error:", e);
  }
}

export function addSchoolParent(parentData, businessType) {
  const list = loadSchoolParents(businessType);
  const id = "par-" + Date.now();
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const createdAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const newParent = {
    id,
    fullName: parentData.fullName.trim(),
    phone: parentData.phone.trim(),
    login: parentData.login ? parentData.login.trim() : generateLoginFromName(parentData.fullName),
    children: parentData.children || [],
    lastLogin: null,
    createdAt,
    status: "active",
    isActive: true,
    telegram: parentData.telegram || "",
  };

  list.unshift(newParent);
  saveSchoolParents(list, businessType);
  return newParent;
}

export function updateSchoolParent(id, updatedFields, businessType) {
  const list = loadSchoolParents(businessType);
  const idx = list.findIndex((p) => p.id === id);
  if (idx !== -1) {
    list[idx] = { ...list[idx], ...updatedFields };
    saveSchoolParents(list, businessType);
    return list[idx];
  }
  return null;
}

export function deleteSchoolParent(id, businessType) {
  const list = loadSchoolParents(businessType);
  const filtered = list.filter((p) => p.id !== id);
  saveSchoolParents(filtered, businessType);
  return filtered;
}

export function linkChildToParent(parentId, childObj, businessType) {
  const list = loadSchoolParents(businessType);
  const idx = list.findIndex((p) => p.id === parentId);
  if (idx !== -1) {
    const parent = list[idx];
    if (!parent.children) parent.children = [];
    // Dublikat bo'lmasligi uchun tekshirish
    const exists = parent.children.some(
      (c) => c.name === childObj.name && c.className === childObj.className
    );
    if (!exists) {
      parent.children.push(childObj);
      saveSchoolParents(list, businessType);
    }
    return parent;
  }
  return null;
}

export function unlinkChildFromParent(parentId, childName, businessType) {
  const list = loadSchoolParents(businessType);
  const idx = list.findIndex((p) => p.id === parentId);
  if (idx !== -1) {
    list[idx].children = (list[idx].children || []).filter((c) => c.name !== childName);
    saveSchoolParents(list, businessType);
    return list[idx];
  }
  return null;
}

export function generateLoginFromName(fullName) {
  if (!fullName) return "ota.ona." + Math.floor(100 + Math.random() * 900);
  const parts = fullName.toLowerCase().trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]}.${parts[1]}.ota`;
  }
  return `${parts[0]}.ota`;
}

export function findParentByLoginOrPhone(identifier) {
  if (!identifier) return null;
  const list = loadSchoolParents();
  const clean = identifier.trim().toLowerCase();
  const digits = identifier.replace(/\D/g, "");

  return (
    list.find((p) => {
      const pLogin = (p.login || "").toLowerCase().trim();
      const pPhoneDigits = (p.phone || "").replace(/\D/g, "");
      return pLogin === clean || (digits && digits.length >= 7 && pPhoneDigits.includes(digits));
    }) || null
  );
}

export function authenticateParent(identifier, _password) {
  const parent = findParentByLoginOrPhone(identifier);
  if (!parent) {
    return {
      found: false,
      message: "Ota-ona topilmadi",
    };
  }

  // Faollik holatini tekshirish (Real boshqaruv)
  if (parent.isActive === false || parent.status === "inactive" || parent.status === "archived") {
    return {
      found: true,
      success: false,
      isBlocked: true,
      parent,
      message: "Hisobingiz nofaol holatda. Iltimos, ma'muriyatga murojaat qiling!",
    };
  }

  // Faol bo'lsa, oxirgi kirish vaqtini yangilash
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const formattedTime = `${pad(now.getDate())}/${pad(
    now.getMonth() + 1
  )}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  updateSchoolParent(parent.id, { lastLogin: formattedTime });

  return {
    found: true,
    success: true,
    isBlocked: false,
    parent,
    message: "Xush kelibsiz!",
  };
}
