// Schedule and Education Process Data Source
import {
  isKindergarten,
  KINDERGARTEN_ROOMS,
  KINDERGARTEN_SUBJECTS,
  KINDERGARTEN_TEMPLATES,
} from "@/api/kindergartenData";
import { loadSchoolClasses } from "@/api/schoolClassesData";

export const SCHEDULE_CLASSES = [
  {
    id: "1-a",
    name: "1-A",
    parallel: "1",
    stageLabel: "1-bosqich",
    studentsCount: 28,
    capacity: 25,
    teacherName: "Normatova Ruxshona",
    color: "#70b32d", // Bright lime green
    colorBg: "bg-[#70b32d]",
    colorBorder: "border-[#70b32d]",
    colorText: "text-[#70b32d]",
    lessonsPerWeek: 28,
  },
  {
    id: "1-b",
    name: "1-B",
    parallel: "1",
    stageLabel: "1-bosqich",
    studentsCount: 31,
    capacity: 25,
    teacherName: "",
    color: "#2378f4", // Bright blue
    colorBg: "bg-[#2378f4]",
    colorBorder: "border-[#2378f4]",
    colorText: "text-[#2378f4]",
    lessonsPerWeek: 28,
  },
  {
    id: "1-g",
    name: "1-G",
    parallel: "1",
    stageLabel: "1-bosqich",
    studentsCount: 0,
    capacity: 20,
    teacherName: "Normatova Ruxshona",
    color: "#0ca678", // Teal cyan
    colorBg: "bg-[#0ca678]",
    colorBorder: "border-[#0ca678]",
    colorText: "text-[#0ca678]",
    lessonsPerWeek: 24,
  },
  {
    id: "2-a",
    name: "2-A",
    parallel: "2",
    stageLabel: "2-bosqich",
    studentsCount: 29,
    capacity: 25,
    teacherName: "",
    color: "#3b82f6", // Royal blue
    colorBg: "bg-[#3b82f6]",
    colorBorder: "border-[#3b82f6]",
    colorText: "text-[#3b82f6]",
    lessonsPerWeek: 30,
  },
  {
    id: "2-b",
    name: "2-B",
    parallel: "2",
    stageLabel: "2-bosqich",
    studentsCount: 26,
    capacity: 25,
    teacherName: "",
    color: "#7952b3", // Purple
    colorBg: "bg-[#7952b3]",
    colorBorder: "border-[#7952b3]",
    colorText: "text-[#7952b3]",
    lessonsPerWeek: 30,
  },
  {
    id: "3-a",
    name: "3-A",
    parallel: "3",
    stageLabel: "3-bosqich",
    studentsCount: 29,
    capacity: 25,
    teacherName: "",
    color: "#845ef7", // Violet
    colorBg: "bg-[#845ef7]",
    colorBorder: "border-[#845ef7]",
    colorText: "text-[#845ef7]",
    lessonsPerWeek: 30,
  },
  {
    id: "3-b",
    name: "3-B",
    parallel: "3",
    stageLabel: "3-bosqich",
    studentsCount: 30,
    capacity: 25,
    teacherName: "",
    color: "#e64980", // Pink/Magenta
    colorBg: "bg-[#e64980]",
    colorBorder: "border-[#e64980]",
    colorText: "text-[#e64980]",
    lessonsPerWeek: 30,
  },
  {
    id: "4-a",
    name: "4-A",
    parallel: "4",
    stageLabel: "4-bosqich",
    studentsCount: 30,
    capacity: 25,
    teacherName: "",
    color: "#f03e3e", // Crimson red
    colorBg: "bg-[#f03e3e]",
    colorBorder: "border-[#f03e3e]",
    colorText: "text-[#f03e3e]",
    lessonsPerWeek: 32,
  },
  {
    id: "4-b",
    name: "4-B",
    parallel: "4",
    stageLabel: "4-bosqich",
    studentsCount: 27,
    capacity: 25,
    teacherName: "",
    color: "#f59f00", // Amber orange
    colorBg: "bg-[#f59f00]",
    colorBorder: "border-[#f59f00]",
    colorText: "text-[#f59f00]",
    lessonsPerWeek: 32,
  },
  {
    id: "5-a",
    name: "5-A",
    parallel: "5",
    stageLabel: "5-bosqich",
    studentsCount: 29,
    capacity: 25,
    teacherName: "",
    color: "#fd7e14", // Orange
    colorBg: "bg-[#fd7e14]",
    colorBorder: "border-[#fd7e14]",
    colorText: "text-[#fd7e14]",
    lessonsPerWeek: 34,
  },
  {
    id: "5-b",
    name: "5-B",
    parallel: "5",
    stageLabel: "5-bosqich",
    studentsCount: 27,
    capacity: 25,
    teacherName: "",
    color: "#2b8a3e", // Emerald
    colorBg: "bg-[#2b8a3e]",
    colorBorder: "border-[#2b8a3e]",
    colorText: "text-[#2b8a3e]",
    lessonsPerWeek: 34,
  },
  {
    id: "6-a",
    name: "6-A",
    parallel: "6",
    stageLabel: "6-bosqich",
    studentsCount: 27,
    capacity: 25,
    teacherName: "",
    color: "#20c997", // Mint
    colorBg: "bg-[#20c997]",
    colorBorder: "border-[#20c997]",
    colorText: "text-[#20c997]",
    lessonsPerWeek: 34,
  },
  {
    id: "6-b",
    name: "6-B",
    parallel: "6",
    stageLabel: "6-bosqich",
    studentsCount: 23,
    capacity: 25,
    teacherName: "",
    color: "#12b886", // Sea green
    colorBg: "bg-[#12b886]",
    colorBorder: "border-[#12b886]",
    colorText: "text-[#12b886]",
    lessonsPerWeek: 34,
  },
  {
    id: "7-a",
    name: "7-A",
    parallel: "7",
    stageLabel: "7-bosqich",
    studentsCount: 24,
    capacity: 25,
    teacherName: "",
    color: "#1098ad", // Teal cyan
    colorBg: "bg-[#1098ad]",
    colorBorder: "border-[#1098ad]",
    colorText: "text-[#1098ad]",
    lessonsPerWeek: 35,
  },
  {
    id: "8-a",
    name: "8-A",
    parallel: "8",
    stageLabel: "8-bosqich",
    studentsCount: 30,
    capacity: 25,
    teacherName: "",
    color: "#1c7ed6", // Sky blue
    colorBg: "bg-[#1c7ed6]",
    colorBorder: "border-[#1c7ed6]",
    colorText: "text-[#1c7ed6]",
    lessonsPerWeek: 36,
  },
  {
    id: "9-a",
    name: "9-A",
    parallel: "9",
    stageLabel: "9-bosqich",
    studentsCount: 26,
    capacity: 25,
    teacherName: "",
    color: "#4c6ef5", // Indigo
    colorBg: "bg-[#4c6ef5]",
    colorBorder: "border-[#4c6ef5]",
    colorText: "text-[#4c6ef5]",
    lessonsPerWeek: 36,
  },
  {
    id: "10-a",
    name: "10-A",
    parallel: "10",
    stageLabel: "10-bosqich",
    studentsCount: 24,
    capacity: 25,
    teacherName: "",
    color: "#3b5bdb", // Deep slate blue
    colorBg: "bg-[#3b5bdb]",
    colorBorder: "border-[#3b5bdb]",
    colorText: "text-[#3b5bdb]",
    lessonsPerWeek: 36,
  },
  {
    id: "11-a",
    name: "11-A",
    parallel: "11",
    stageLabel: "11-bosqich",
    studentsCount: 27,
    capacity: 25,
    teacherName: "",
    color: "#15aabf", // Deep cyan
    colorBg: "bg-[#15aabf]",
    colorBorder: "border-[#15aabf]",
    colorText: "text-[#15aabf]",
    lessonsPerWeek: 36,
  },
];

// Bell times (Dars qo'ng'iroqlari jadvali)
export const BELL_PERIODS = [
  { period: 1, time: "08:30 - 09:15", label: "1-dars" },
  { period: 2, time: "09:25 - 10:10", label: "2-dars" },
  { period: 3, time: "10:20 - 11:05", label: "3-dars" },
  { period: 4, time: "11:25 - 12:10", label: "4-dars" },
  { period: 5, time: "12:20 - 13:05", label: "5-dars" },
  { period: 6, time: "13:15 - 14:00", label: "6-dars" },
  { period: 7, time: "14:10 - 14:55", label: "7-dars" },
];

export const WEEKDAYS = [
  { key: "mon", label: "Dushanba", short: "Dush" },
  { key: "tue", label: "Seshanba", short: "Sesh" },
  { key: "wed", label: "Chorshanba", short: "Chor" },
  { key: "thu", label: "Payshanba", short: "Pay" },
  { key: "fri", label: "Juma", short: "Jum" },
  { key: "sat", label: "Shanba", short: "Shan" },
];

// Available subjects
export const SUBJECTS_LIST = [
  {
    id: "math",
    name: "Matematika",
    color:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
  },
  {
    id: "algebra",
    name: "Algebra",
    color:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
  },
  {
    id: "geometry",
    name: "Geometriya",
    color:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800",
  },
  {
    id: "uzbek",
    name: "Ona tili",
    color:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    id: "literature",
    name: "Adabiyot",
    color:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    id: "english",
    name: "Ingliz tili",
    color:
      "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800",
  },
  {
    id: "russian",
    name: "Rus tili",
    color:
      "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-900/30 dark:text-pink-300 dark:border-pink-800",
  },
  {
    id: "physics",
    name: "Fizika",
    color:
      "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-300 dark:border-cyan-800",
  },
  {
    id: "chemistry",
    name: "Kimyo",
    color:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
  },
  {
    id: "biology",
    name: "Biologiya",
    color:
      "bg-lime-50 text-lime-700 border-lime-200 dark:bg-lime-900/30 dark:text-lime-300 dark:border-lime-800",
  },
  {
    id: "history",
    name: "O'zbekiston tarixi",
    color:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  },
  {
    id: "world_history",
    name: "Jahon tarixi",
    color:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  },
  {
    id: "geography",
    name: "Geografiya",
    color:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800",
  },
  {
    id: "cs",
    name: "Informatika (IT)",
    color:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800",
  },
  {
    id: "pe",
    name: "Jismoniy tarbiya",
    color:
      "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800",
  },
  {
    id: "art",
    name: "Tasviriy san'at",
    color:
      "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-900/30 dark:text-fuchsia-300 dark:border-fuchsia-800",
  },
  {
    id: "drawing",
    name: "Chizmachilik",
    color:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  },
  {
    id: "music",
    name: "Musiqa",
    color:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-800",
  },
  {
    id: "tarbiya",
    name: "Tarbiya",
    color:
      "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800",
  },
];

// Teachers list
export const TEACHERS_LIST = [
  {
    id: "t-normatov",
    name: "Normatov Jamshid Normatovich",
    subject: "Chizmachilik",
    phone: "+998 90 333 44 55",
    room: "200-xona",
  },
  {
    id: "t-1",
    name: "Normatova Ruxshona",
    subject: "Boshlang'ich ta'lim",
    phone: "+998 90 123 45 67",
    room: "101",
  },
  {
    id: "t-2",
    name: "Karimova Zilola",
    subject: "Matematika",
    phone: "+998 91 234 56 78",
    room: "204",
  },
  {
    id: "t-3",
    name: "Saidov Elyor",
    subject: "Informatika",
    phone: "+998 93 345 67 89",
    room: "IT-Lab 1",
  },
  {
    id: "t-4",
    name: "Aliyeva Dildora",
    subject: "Ingliz tili",
    phone: "+998 94 456 78 90",
    room: "302",
  },
  {
    id: "t-5",
    name: "Rustamov Jamshid",
    subject: "Fizika",
    phone: "+998 95 567 89 01",
    room: "Fizika Lab",
  },
  {
    id: "t-6",
    name: "Usmonova Madina",
    subject: "Ona tili va Adabiyot",
    phone: "+998 97 678 90 12",
    room: "208",
  },
  { id: "t-7", name: "Ismoilov Farhod", subject: "Tarix", phone: "+998 98 789 01 23", room: "210" },
  {
    id: "t-8",
    name: "Qodirova Shahnoza",
    subject: "Biologiya",
    phone: "+998 99 890 12 34",
    room: "Biologiya Lab",
  },
  {
    id: "t-9",
    name: "Sobirova Gulnora",
    subject: "Kimyo",
    phone: "+998 90 901 23 45",
    room: "Kimyo Lab",
  },
  {
    id: "t-10",
    name: "Mamatov Sherzod",
    subject: "Jismoniy tarbiya",
    phone: "+998 91 012 34 56",
    room: "Sport zal",
  },
  {
    id: "t-11",
    name: "Xoliqova Nargiza",
    subject: "Geografiya",
    phone: "+998 93 123 98 76",
    room: "215",
  },
];

// Classrooms list
export const ROOMS_LIST = [
  { id: "r-200", name: "200-xona", floor: "2-qavat", capacity: 30 },
  { id: "r-101", name: "101-xona (Boshlang'ich)", floor: "1-qavat", capacity: 30 },
  { id: "r-102", name: "102-xona (Boshlang'ich)", floor: "1-qavat", capacity: 30 },
  { id: "r-201", name: "201-xona (Ona tili)", floor: "2-qavat", capacity: 32 },
  { id: "r-204", name: "204-xona (Matematika)", floor: "2-qavat", capacity: 32 },
  { id: "r-208", name: "208-xona (Adabiyot)", floor: "2-qavat", capacity: 30 },
  { id: "r-210", name: "210-xona (Tarix)", floor: "2-qavat", capacity: 30 },
  { id: "r-302", name: "302-xona (Ingliz tili)", floor: "3-qavat", capacity: 25 },
  { id: "r-it1", name: "IT-Lab 1 (Kompyuter xonasi)", floor: "2-qavat", capacity: 26 },
  { id: "r-fiz", name: "Fizika laboratoriyasi", floor: "3-qavat", capacity: 30 },
  { id: "r-kim", name: "Kimyo laboratoriyasi", floor: "3-qavat", capacity: 30 },
  { id: "r-bio", name: "Biologiya laboratoriyasi", floor: "3-qavat", capacity: 30 },
  { id: "r-sport", name: "Katta sport majmuasi", floor: "1-qavat", capacity: 60 },
];

// Schedule templates with rich metadata, subjects and recommendations
export const SCHEDULE_TEMPLATES = [
  {
    id: "tpl-primary",
    name: "Boshlang'ich sinflar standarti (1-4 sinf)",
    tag: "Boshlang'ich",
    tagColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    icon: "solar:backpack-bold",
    description:
      "Savodxonlik, Ona tili, Matematika, Tabiatshunoslik, Tasviriy san'at, Musiqa va Tarbiya fanlariga urg'u berilgan.",
    daysCount: 5,
    lessonsPerDay: 5,
    hoursPerWeek: 25,
    recommendedStages: ["1", "2", "3", "4"],
    subjects: [
      "Matematika",
      "Savodxonlik",
      "Ona tili",
      "Ingliz tili",
      "Tabiatshunoslik",
      "Tasviriy san'at",
      "Musiqa",
      "Tarbiya",
      "Jismoniy tarbiya",
    ],
  },
  {
    id: "tpl-middle",
    name: "Aniq va Tabiiy fanlar (5-9 sinf)",
    tag: "O'rta sinf",
    tagColor: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    icon: "solar:atom-bold",
    description:
      "Algebra, Geometriya, Fizika, Kimyo, Biologiya, Ona tili, Adabiyot va Chet tillari integratsiyasi.",
    daysCount: 6,
    lessonsPerDay: 6,
    hoursPerWeek: 32,
    recommendedStages: ["5", "6", "7", "8", "9"],
    subjects: [
      "Algebra",
      "Geometriya",
      "Fizika",
      "Kimyo",
      "Biologiya",
      "Informatika (IT)",
      "Ona tili",
      "Adabiyot",
      "Ingliz tili",
      "O'zbekiston tarixi",
      "Geografiya",
      "Jismoniy tarbiya",
    ],
  },
  {
    id: "tpl-stem",
    name: "STEM, IT & Dasturlash yo'nalishi",
    tag: "IT & Innovatsiya",
    tagColor: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    icon: "solar:laptop-minimalistic-bold",
    description:
      "Dasturlash (Python), Robototexnika, Chuqurlashtirilgan Matematika, IT-Lab amaliyotlari va Texnik Ingliz tili.",
    daysCount: 6,
    lessonsPerDay: 6,
    hoursPerWeek: 34,
    recommendedStages: ["5", "6", "7", "8", "9", "10", "11"],
    subjects: [
      "Dasturlash (Python)",
      "Robototexnika",
      "Matematika & Mantiq",
      "Fizika & Amaliyot",
      "Web dasturlash",
      "Texnik Ingliz tili",
      "Ona tili & Notiqlik",
      "Kiberxavfsizlik asoslari",
    ],
  },
  {
    id: "tpl-high",
    name: "OTMga tayyorgarlik va Chuqurlashtirilgan (10-11 sinf)",
    tag: "Yuqori sinf / OTM",
    tagColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    icon: "solar:diploma-bold",
    description:
      "OTMga kirish imtihonlari yo'nalishidagi blok fanlar, IELTS/Chet tili, Test sinovlari va Murakkab masalalar.",
    daysCount: 6,
    lessonsPerDay: 6,
    hoursPerWeek: 36,
    recommendedStages: ["10", "11"],
    subjects: [
      "Matematika (Blok test)",
      "Ona tili & Savodxonlik",
      "O'zbekiston tarixi",
      "Fizika",
      "Kimyo",
      "Biologiya",
      "Ingliz tili (IELTS)",
      "Informatika & DT",
    ],
  },
  {
    id: "tpl-languages",
    name: "Xorijiy tillar va Ijtimoiy-gumanitar",
    tag: "Xorijiy tillar",
    tagColor: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    icon: "solar:global-bold",
    description:
      "Ingliz tili (Speaking & Debat), Rus tili, Jahon adabiyoti, Jahon tarixi va Notiqlik san'ati.",
    daysCount: 6,
    lessonsPerDay: 6,
    hoursPerWeek: 34,
    recommendedStages: ["5", "6", "7", "8", "9", "10", "11"],
    subjects: [
      "Ingliz tili (Grammar)",
      "Ingliz tili (Speaking)",
      "Rus tili",
      "Ona tili",
      "Jahon adabiyoti",
      "Jahon tarixi",
      "Tarix & Huquq",
      "Notiqlik san'ati",
    ],
  },
];

/** Jadval sahifalarining sinflari. Bog'chada: "Guruhlar" sahifasidagi guruhlar. */
export function getScheduleClasses(businessType) {
  if (!isKindergarten(businessType)) return SCHEDULE_CLASSES;
  return loadSchoolClasses(businessType).map((group, i) => ({
    ...group,
    badge: group.name.charAt(0),
    color: SCHEDULE_CLASSES[i % SCHEDULE_CLASSES.length].color,
    lessonsPerWeek: KINDERGARTEN_TEMPLATES[0].hoursPerWeek,
    room: `${group.name} xonasi`,
  }));
}

export const getSubjects = (businessType) =>
  isKindergarten(businessType) ? KINDERGARTEN_SUBJECTS : SUBJECTS_LIST;

export const getScheduleTemplates = (businessType) =>
  isKindergarten(businessType) ? KINDERGARTEN_TEMPLATES : SCHEDULE_TEMPLATES;

export function getTeachers(businessType) {
  if (!isKindergarten(businessType)) return TEACHERS_LIST;
  return getScheduleClasses(businessType).map((group) => ({
    id: `t-${group.id}`,
    name: group.teacherName || "Belgilanmagan",
    subject: `Tarbiyachi — ${group.name}`,
    phone: "—",
    room: group.room,
  }));
}

export function getRooms(businessType) {
  if (!isKindergarten(businessType)) return ROOMS_LIST;
  const groupRooms = getScheduleClasses(businessType).map((group) => ({
    id: `r-${group.id}`,
    name: group.room,
    floor: group.stageLabel,
    capacity: group.capacity,
  }));
  return [...groupRooms, ...KINDERGARTEN_ROOMS];
}

export const getQuarters = (businessType) =>
  isKindergarten(businessType)
    ? SCHOOL_QUARTERS.map((q) => ({ ...q, name: q.name.replace("CHORAK", "DAVR") }))
    : SCHOOL_QUARTERS;

/** Maktab sinfi yoki bog'cha guruhi: ID lari kesishmaydi. */
function findScheduleClass(classId) {
  const byId = (c) => c.id === classId;
  return (
    SCHEDULE_CLASSES.find(byId) ||
    getScheduleClasses("KINDERGARTEN").find(byId) || { id: classId, parallel: "1", name: classId }
  );
}

const SCHOOL_SAMPLE_LESSONS = [
  { subject: "Chizmachilik", teacher: "Normatov Jamshid Normatovich", room: "200-xona" },
  { subject: "Matematika", teacher: "Karimova Zilola", room: "200-xona" },
  { subject: "Ona tili", teacher: "Normatova Ruxshona", room: "101-xona" },
  { subject: "Ingliz tili", teacher: "Aliyeva Dildora", room: "302-xona" },
  { subject: "Informatika (IT)", teacher: "Saidov Elyor", room: "IT-Lab 1" },
  { subject: "Jismoniy tarbiya", teacher: "Mamatov Sherzod", room: "Sport zal" },
  { subject: "Tarbiya", teacher: "Normatova Ruxshona", room: "101-xona" },
];

const getKindergartenLessons = (group) =>
  KINDERGARTEN_SUBJECTS.map((s) => ({
    subject: s.name,
    teacher: group.teacherName || "",
    room: group.room,
  }));

export const getSampleLessons = (cls, businessType) =>
  isKindergarten(businessType) ? getKindergartenLessons(cls) : SCHOOL_SAMPLE_LESSONS;

// Mock generator for a class timetable
function generateSampleScheduleForClass(cls) {
  const schedule = {};
  const isGroup = Boolean(cls.badge);
  const isPrimary = isGroup || parseInt(cls.parallel, 10) <= 4;
  const days = ["mon", "tue", "wed", "thu", "fri", "sat"];

  const subjectsPoolPrimary = [
    { subject: "Matematika", teacher: cls.teacherName || "Normatova Ruxshona", room: "101" },
    { subject: "Ona tili", teacher: cls.teacherName || "Normatova Ruxshona", room: "101" },
    { subject: "Adabiyot", teacher: cls.teacherName || "Normatova Ruxshona", room: "101" },
    { subject: "Ingliz tili", teacher: "Aliyeva Dildora", room: "302" },
    { subject: "Jismoniy tarbiya", teacher: "Mamatov Sherzod", room: "Sport zal" },
    { subject: "Tasviriy san'at", teacher: "Xoliqova Nargiza", room: "101" },
    { subject: "Tarbiya", teacher: cls.teacherName || "Normatova Ruxshona", room: "101" },
    { subject: "Musiqa", teacher: "Usmonova Madina", room: "101" },
  ];

  const subjectsPoolMiddle = [
    { subject: "Algebra", teacher: "Karimova Zilola", room: "204" },
    { subject: "Geometriya", teacher: "Karimova Zilola", room: "204" },
    { subject: "Ona tili", teacher: "Usmonova Madina", room: "208" },
    { subject: "Adabiyot", teacher: "Usmonova Madina", room: "208" },
    { subject: "Ingliz tili", teacher: "Aliyeva Dildora", room: "302" },
    { subject: "Fizika", teacher: "Rustamov Jamshid", room: "Fizika Lab" },
    { subject: "Kimyo", teacher: "Sobirova Gulnora", room: "Kimyo Lab" },
    { subject: "Biologiya", teacher: "Qodirova Shahnoza", room: "Biologiya Lab" },
    { subject: "Tarix", teacher: "Ismoilov Farhod", room: "210" },
    { subject: "Informatika (IT)", teacher: "Saidov Elyor", room: "IT-Lab 1" },
    { subject: "Jismoniy tarbiya", teacher: "Mamatov Sherzod", room: "Sport zal" },
    { subject: "Geografiya", teacher: "Xoliqova Nargiza", room: "215" },
  ];

  const schoolPool = isPrimary ? subjectsPoolPrimary : subjectsPoolMiddle;
  const pool = isGroup ? getKindergartenLessons(cls) : schoolPool;
  const maxLessons = isPrimary ? 5 : 6;

  days.forEach((day, dIdx) => {
    schedule[day] = {};
    const dayLessonCount = day === "sat" ? (isPrimary ? 0 : 4) : maxLessons;

    for (let p = 1; p <= dayLessonCount; p++) {
      const item = pool[(dIdx * 3 + p) % pool.length];
      schedule[day][p] = {
        period: p,
        subject: item.subject,
        teacher: item.teacher,
        room: item.room,
      };
    }
  });

  return schedule;
}

// LocalStorage helpers
const STORAGE_SCHEDULE_KEY = "educrm_class_schedules_v1";

export function loadAllClassSchedules() {
  if (typeof window !== "undefined" && window.localStorage) {
    const raw = localStorage.getItem(STORAGE_SCHEDULE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (e) {}
    }
  }

  // Generate initial
  const initial = {};
  SCHEDULE_CLASSES.forEach((cls) => {
    initial[cls.id] = generateSampleScheduleForClass(cls);
  });
  saveAllClassSchedules(initial);
  return initial;
}

export function saveAllClassSchedules(allSchedules) {
  if (typeof window !== "undefined" && window.localStorage) {
    localStorage.setItem(STORAGE_SCHEDULE_KEY, JSON.stringify(allSchedules));
  }
}

export function getClassSchedule(classId) {
  const all = loadAllClassSchedules();
  if (!all[classId]) {
    all[classId] = generateSampleScheduleForClass(findScheduleClass(classId));
    saveAllClassSchedules(all);
  }
  return all[classId];
}

export function saveClassSchedule(classId, scheduleData) {
  const all = loadAllClassSchedules();
  all[classId] = scheduleData;
  saveAllClassSchedules(all);
}

export function applyTemplateToClass(classId, _templateId) {
  const fresh = generateSampleScheduleForClass(findScheduleClass(classId));
  saveClassSchedule(classId, fresh);
  return fresh;
}

// School quarters with exact real calendar dates
export const SCHOOL_QUARTERS = [
  {
    id: "1",
    name: "1-CHORAK",
    title: "1-chorak",
    startDate: "2025-09-02",
    endDate: "2025-11-03",
    dateRangeText: "02.09.2025 - 03.11.2025",
  },
  {
    id: "2",
    name: "2-CHORAK",
    title: "2-chorak",
    startDate: "2025-11-10",
    endDate: "2025-12-27",
    dateRangeText: "10.11.2025 - 27.12.2025",
  },
  {
    id: "3",
    name: "3-CHORAK",
    title: "3-chorak",
    startDate: "2026-01-12",
    endDate: "2026-03-20",
    dateRangeText: "12.01.2026 - 20.03.2026",
  },
  {
    id: "4",
    name: "4-CHORAK",
    title: "4-chorak",
    startDate: "2026-03-30",
    endDate: "2026-05-25",
    dateRangeText: "30.03.2026 - 25.05.2026",
  },
  {
    id: "5",
    name: "5-CHORAK",
    title: "5-chorak",
    startDate: "2026-06-01",
    endDate: "2026-06-30",
    dateRangeText: "01.06.2026 - 30.06.2026",
  },
];

const UZ_MONTH_NAMES = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentyabr",
  "oktyabr",
  "noyabr",
  "dekabr",
];
const DAY_NAME_LIST = ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];

function formatDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateString(d) {
  const day = String(d.getDate()).padStart(2, "0");
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const y = d.getFullYear();
  return `${day}.${m}.${y}`;
}

// Generates real school calendar weeks between start and end dates
export function generateWeeksForQuarter(startDateStr, endDateStr) {
  const [sY, sM, sD] = startDateStr.split("-").map(Number);
  const [eY, eM, eD] = endDateStr.split("-").map(Number);
  const startDate = new Date(sY, sM - 1, sD, 0, 0, 0);
  const endDate = new Date(eY, eM - 1, eD, 23, 59, 59);

  let currentMonday = new Date(startDate);
  const dayOfWeek = currentMonday.getDay();
  // If Sunday (0), Monday was 6 days ago (-6), else 1 - dayOfWeek
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  currentMonday.setDate(currentMonday.getDate() + diffToMonday);
  currentMonday.setHours(0, 0, 0, 0);

  const weeks = [];
  let weekNum = 1;

  while (currentMonday <= endDate) {
    const days = [];
    let hasAnyDayInQuarter = false;

    for (let i = 0; i < 6; i++) {
      const d = new Date(currentMonday);
      d.setDate(d.getDate() + i);

      const inQuarter = d >= startDate && d <= endDate;
      if (inQuarter) hasAnyDayInQuarter = true;

      const dateKey = formatDateKey(d);
      const dateString = formatDateString(d);
      const dateLabel = inQuarter ? `${d.getDate()}-${UZ_MONTH_NAMES[d.getMonth()]}` : "—";

      days.push({
        dayName: DAY_NAME_LIST[i],
        dateKey,
        dateLabel,
        dateString,
        inQuarter,
      });
    }

    if (hasAnyDayInQuarter) {
      const weekStartStr = formatDateString(currentMonday);
      const satDate = new Date(currentMonday);
      satDate.setDate(satDate.getDate() + 5);
      const weekEndStr = formatDateString(satDate);

      weeks.push({
        weekNumber: weekNum,
        weekLabel: `${weekNum}-hafta`,
        dateRangeText: `${weekStartStr} - ${weekEndStr}`,
        days,
      });
      weekNum++;
    }

    currentMonday.setDate(currentMonday.getDate() + 7);
  }

  return weeks;
}

// Full dated schedule generator across real quarter weeks
export function applyTemplateToDatedSchedule(classId, templateId, options = {}) {
  const cls = findScheduleClass(classId);
  const tpl =
    [...SCHEDULE_TEMPLATES, ...KINDERGARTEN_TEMPLATES].find((t) => t.id === templateId) ||
    SCHEDULE_TEMPLATES[0];

  const quarterId = options.quarterId || "1";
  const quarter = SCHOOL_QUARTERS.find((q) => q.id === quarterId) || SCHOOL_QUARTERS[0];
  const weeksList = generateWeeksForQuarter(quarter.startDate, quarter.endDate);

  const periodsList = [
    { number: 1, time: "08:00 - 08:45" },
    { number: 2, time: "08:50 - 09:35" },
    { number: 3, time: "09:40 - 10:25" },
    { number: 4, time: "10:35 - 11:20" },
    { number: 5, time: "11:25 - 12:10" },
  ];

  const storageKey = `educrm_dated_schedule_${classId}_q${quarterId}`;
  let datedSchedule = {};
  if (!options.overwrite && typeof window !== "undefined") {
    const existing =
      localStorage.getItem(storageKey) || localStorage.getItem(`educrm_dated_schedule_${classId}`);
    if (existing) {
      try {
        datedSchedule = JSON.parse(existing);
      } catch (e) {}
    }
  }

  const getSubjectMeta = (subjName) => {
    if (cls.badge) return { teacher: cls.teacherName || "", room: cls.room };
    let teacher = cls.teacherName || "Normatova Ruxshona";
    let room = "101-xona";

    if (
      subjName.includes("Matematika") ||
      subjName.includes("Algebra") ||
      subjName.includes("Geometriya")
    ) {
      teacher = "Karimova Zilola";
      room = "204-xona";
    } else if (
      subjName.includes("Dasturlash") ||
      subjName.includes("Informatika") ||
      subjName.includes("Robot") ||
      subjName.includes("Web") ||
      subjName.includes("Kiber")
    ) {
      teacher = "Saidov Elyor";
      room = "IT-Lab 1";
    } else if (
      subjName.includes("Ingliz") ||
      subjName.includes("Nemis") ||
      subjName.includes("IELTS")
    ) {
      teacher = "Aliyeva Dildora";
      room = "302-xona";
    } else if (subjName.includes("Fizika")) {
      teacher = "Rustamov Jamshid";
      room = "Fizika Lab";
    } else if (subjName.includes("Kimyo")) {
      teacher = "Sobirova Gulnora";
      room = "Kimyo Lab";
    } else if (subjName.includes("Biologiya")) {
      teacher = "Qodirova Shahnoza";
      room = "Biologiya Lab";
    } else if (subjName.includes("Tarix") || subjName.includes("Huquq")) {
      teacher = "Ismoilov Farhod";
      room = "210-xona";
    } else if (subjName.includes("Chizmachilik")) {
      teacher = "Normatov Jamshid Normatovich";
      room = "200-xona";
    } else if (subjName.includes("Jismoniy")) {
      teacher = "Mamatov Sherzod";
      room = "Sport zal";
    } else if (
      subjName.includes("Ona tili") ||
      subjName.includes("Adabiyot") ||
      subjName.includes("Rus tili")
    ) {
      teacher = cls.teacherName || "Usmonova Madina";
      room = "208-xona";
    }

    return { teacher, room };
  };

  weeksList.forEach((week, wIdx) => {
    week.days.forEach((day, dIdx) => {
      if (day.dateLabel === "—" || !day.inQuarter) return;
      const isSaturday = day.dayName === "Shanba";
      const maxLessons = isSaturday
        ? tpl.daysCount === 5
          ? 0
          : 4
        : Math.min(tpl.lessonsPerDay, 5);

      for (let p = 1; p <= maxLessons; p++) {
        const key = `${day.dateKey}_${p}`;
        const subjIndex = (wIdx * 5 + dIdx * 3 + p) % tpl.subjects.length;
        const subj = tpl.subjects[subjIndex];
        const meta = getSubjectMeta(subj);

        datedSchedule[key] = {
          date: day.dateString,
          time: periodsList[p - 1].time,
          room: meta.room,
          subject: subj,
          teacher: meta.teacher,
          lessonType: "Asosiy",
          group: "Umumiy guruh",
          status: "Rejalashtirilgan",
        };
      }
    });
  });

  if (typeof window !== "undefined" && window.localStorage) {
    localStorage.setItem(storageKey, JSON.stringify(datedSchedule));
    localStorage.setItem(`educrm_dated_schedule_${classId}`, JSON.stringify(datedSchedule));
  }

  // Also update classic schedule
  applyTemplateToClass(classId, templateId);

  return datedSchedule;
}
