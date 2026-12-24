/**
 * Bog'cha uchun namuna ma'lumotlar: maktab sinflari va fanlari o'rniga bog'cha guruhlari va
 * mashg'ulotlari. Guruh va bolalar "Guruhlar" sahifasidagi ro'yxatning o'zidan olinadi.
 */
import { getStudentsByClass, loadSchoolClasses } from "@/api/schoolClassesData";

const KINDERGARTEN = "KINDERGARTEN";

export const isKindergarten = (businessType?: string): boolean => businessType === KINDERGARTEN;

/** Bog'cha yozuvlari alohida saqlanadi: maktabning brauzerdagi ro'yxatlari bilan aralashmaydi. */
export const storageKeyFor = (key: string, businessType?: string): string =>
  isKindergarten(businessType) ? `${key}_${KINDERGARTEN}` : key;

/** Guruhlardagi bolalar; `perGroup` berilsa har guruhdan shunchasi. */
export const getKindergartenChildren = (perGroup?: number) =>
  loadSchoolClasses(KINDERGARTEN).flatMap(({ id, name, studentsCount }) =>
    getStudentsByClass(id, name, studentsCount, KINDERGARTEN)
      .slice(0, perGroup)
      .map((child) => ({ ...child, phone: child.parentPhone }))
  );

export const KINDERGARTEN_LEVELS = ["Boshlang'ich", "O'rta", "Tayyorlov", "To'garak", "Ijodiy"];

export const KINDERGARTEN_LEVEL_GROUPS = [
  {
    id: "kg-lvl-1",
    name: "Ingliz tili — ilk qadam",
    subject: "Ingliz tili",
    teacherName: "Karimova Dilnoza",
    level: "Boshlang'ich",
    sources: ["Yulduzcha guruhi", "Qaldirg'och guruhi", "Bilimdon guruhi"],
    capacity: 12,
    enrolledCount: 9,
    room: "Ingliz tili xonasi",
    days: "Dush / Chor / Juma (10:00 - 10:30)",
    isLevelOnly: true,
    isArchived: false,
  },
  {
    id: "kg-lvl-2",
    name: "Savodga tayyorlov",
    subject: "Nutq o'stirish",
    teacherName: "Yo'ldosheva Nilufar",
    level: "Tayyorlov",
    sources: ["Qaldirg'och guruhi", "Bilimdon guruhi"],
    capacity: 10,
    enrolledCount: 6,
    room: "Tayyorlov xonasi",
    days: "Sesh / Pay (10:00 - 10:30)",
    isLevelOnly: true,
    isArchived: false,
  },
  {
    id: "kg-lvl-3",
    name: "Quvnoq sanoq",
    subject: "Matematik tasavvurlar",
    teacherName: "Usmonova Sevara",
    level: "O'rta",
    sources: ["Yulduzcha guruhi", "Qaldirg'och guruhi"],
    capacity: 10,
    enrolledCount: 6,
    room: "O'yin xonasi",
    days: "Dush / Pay (11:00 - 11:25)",
    isLevelOnly: true,
    isArchived: false,
  },
  {
    id: "kg-lvl-4",
    name: "Kichik rassomlar",
    subject: "Tasviriy faoliyat",
    teacherName: "Azimova Nigora",
    level: "Ijodiy",
    sources: ["Kamalak guruhi", "Yulduzcha guruhi", "Qaldirg'och guruhi"],
    capacity: 12,
    enrolledCount: 9,
    room: "Ijod xonasi",
    days: "Chor / Juma (16:00 - 16:30)",
    isLevelOnly: false,
    isArchived: false,
  },
  {
    id: "kg-lvl-5",
    name: "Raqs va ritmika",
    subject: "Musiqa",
    teacherName: "Aliyeva Madina",
    level: "To'garak",
    sources: ["Kamalak guruhi", "Yulduzcha guruhi", "Bilimdon guruhi"],
    capacity: 12,
    enrolledCount: 9,
    room: "Musiqa zali",
    days: "Sesh / Pay (16:00 - 16:30)",
    isLevelOnly: false,
    isArchived: false,
  },
];

const SUBJECT_COLORS = [
  "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
  "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800",
];

export const KINDERGARTEN_SUBJECTS = [
  "Nutq o'stirish",
  "Matematik tasavvurlar",
  "Tabiat bilan tanishuv",
  "Tasviriy faoliyat",
  "Musiqa",
  "Jismoniy tarbiya",
  "Ingliz tili",
  "Rivojlantiruvchi o'yinlar",
].map((name, i) => ({
  id: `kg-subject-${i + 1}`,
  name,
  color: SUBJECT_COLORS[i % SUBJECT_COLORS.length],
}));

const LESSON_TIMES = ["09:00 - 09:20", "09:35 - 09:55", "10:10 - 10:35"];

/** Guruh sahifasidagi haftalik jadval: har kuni uchta qisqa mashg'ulot. */
export const getKindergartenWeek = (teacher: string) =>
  ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma"].map((name, day) => ({
    name,
    lessons: LESSON_TIMES.map((time, i) => ({
      subject: KINDERGARTEN_SUBJECTS[(day * 3 + i) % KINDERGARTEN_SUBJECTS.length].name,
      teacher,
      time,
    })),
  }));

export const KINDERGARTEN_ROOMS = [
  { id: "kg-r-music", name: "Musiqa zali", floor: "1-qavat", capacity: 40 },
  { id: "kg-r-sport", name: "Sport zali", floor: "1-qavat", capacity: 40 },
  { id: "kg-r-art", name: "Ijod xonasi", floor: "2-qavat", capacity: 20 },
  { id: "kg-r-english", name: "Ingliz tili xonasi", floor: "2-qavat", capacity: 15 },
];

export const KINDERGARTEN_TEMPLATES = [
  {
    id: "tpl-kindergarten",
    name: "Bog'cha mashg'ulotlari",
    tag: "Bog'cha",
    tagColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    icon: "solar:backpack-bold",
    description:
      "Nutq o'stirish, sanoq, tabiat, rasm, musiqa, harakat va o'yin mashg'ulotlari kunning birinchi yarmida.",
    daysCount: 5,
    lessonsPerDay: 3,
    hoursPerWeek: 15,
    recommendedStages: ["Yasli", "Kichik guruh", "O'rta guruh", "Katta guruh", "Tayyorlov"],
    subjects: KINDERGARTEN_SUBJECTS.map((subject) => subject.name),
  },
];

export const KINDERGARTEN_DROPPED = [
  {
    id: "kg-drop-1",
    studentId: "25002700101",
    fullName: "Rahimova Soliha",
    className: "Yulduzcha guruhi",
    phone: "+998 (90) 000-00-01",
    droppedDate: "2026-07-14",
    reasonCategory: "Boshqa shaharga ko'chish",
    reason: "Boshqa shaharga ko'chish: oilasi bilan ko'chib ketdi.",
    notes: "Hujjatlari topshirilgan.",
  },
  {
    id: "kg-drop-2",
    studentId: "25002700102",
    fullName: "Aliyev Umar",
    className: "Kamalak guruhi",
    phone: "+998 (90) 000-00-02",
    droppedDate: "2026-06-22",
    reasonCategory: "Boshqa sabab",
    reason: "Boshqa sabab: uyiga yaqin bog'chaga o'tdi.",
    notes: "",
  },
];

export const KINDERGARTEN_SUBSTITUTIONS = [
  {
    id: 1,
    date: "2026-03-10",
    className: "Kamalak guruhi",
    period: "1-mashg'ulot",
    subject: "Nutq o'stirish",
    originalTeacher: "Nigora Azimova",
    substituteTeacher: "Sevara Usmonova",
    reason: "Salomatligi tufayli",
    status: "Faol",
  },
  {
    id: 2,
    date: "2026-03-09",
    className: "Bilimdon guruhi",
    period: "2-mashg'ulot",
    subject: "Matematik tasavvurlar",
    originalTeacher: "Nilufar Yo'ldosheva",
    substituteTeacher: "Madina Aliyeva",
    reason: "Malaka oshirish",
    status: "Bajarildi",
  },
];

export const KINDERGARTEN_ACTIONS = [
  {
    id: 1,
    date: "2026-03-01",
    orderNumber: "B-142",
    studentName: "Qosimov Timur",
    actionType: "Katta guruhga o'tkazish",
    fromClass: "Kamalak guruhi",
    toClass: "Yulduzcha guruhi",
    reason: "Yoshi to'lganligi sababli",
    status: "Tasdiqlangan",
  },
  {
    id: 2,
    date: "2026-02-15",
    orderNumber: "B-119",
    studentName: "Karimova Oydin",
    actionType: "Vaqtincha ta'til",
    fromClass: "Qaldirg'och guruhi",
    toClass: "Ta'tilda",
    reason: "Salomatligi sababli (1 oy)",
    status: "Faol",
  },
];
