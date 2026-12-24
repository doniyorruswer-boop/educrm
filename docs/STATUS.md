# EduHub ERP — Loyiha holati (STATUS.md)

> **Yangilangan:** 2026-12-23
> **Asos:** `doniyorruswer-boop/educrm`, `main`, commit `b754a24` (2026-12-23)
> **Yo'l xaritasi:** [CLEANUP_ROADMAP.md](./CLEANUP_ROADMAP.md)

Har ish yakunida shu fayl yangilanadi. Bu yerga faqat kodda tekshirilgan holat yoziladi.

## 1. Bosqichlar

| Bosqich                | Holat   | Kodda nima bor                                                                                                         |
| ---------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1. Audit               | Tugagan | Qaror hujjatlari `docs/` ichida                                                                                        |
| 2. O'lik kod           | Qisman  | 6 fayldan 5 tasi o'chirilgan. `src/store/index.js` qolgan, uni hech kim import qilmaydi                                |
| 3. Ortiqcha paketlar   | Tugagan | `validator`, `perfect-scrollbar`, `lodash` olib tashlangan                                                             |
| 4. `src/validation/`   | Qisman  | Sxemalar yozilgan, formaga faqat `custom-field.schema.ts` ulangan                                                      |
| 5. `src/services/`     | Qisman  | 8 ta servis JavaScript'da, `custom-field.service.ts` TypeScript'da. Shartnoma, CRM, workflow va jadval servislari yo'q |
| 6. Kanban va maydonlar | Qisman  | Maxsus maydonlar sozlamasi tayyor. `LeadsKanban.vue` (2311 qator) hali `KanbanBoard.vue` ga ulanmagan                  |

## 2. Oxirgi ish: maxsus maydonlar sozlamasi

`/settings/custom-fields` sahifasi, ruxsat `settings.manage`.

- Administrator 6 ta bo'lim uchun maydon qo'shadi, tahrirlaydi va o'chiradi.
- `FieldDefinitionManager.vue` qayta yozildi. Avvalgi nusxa hech bir sahifaga ulanmagan edi va ishlamasdi: oyna ochilmasdi, ro'yxat doim bo'sh chiqardi.
- `babel.config.js` endi `<script setup lang="ts">` ni qo'llaydi. `AGENTS.md` buni talab qiladi, avval esa build buni tushunmasdi.
- Umumiy komponentlar, stillar va layout o'zgarmagan.

### Tekshiruv

| Tekshiruv                                              | Natija                                                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Typecheck, arxitektura, madge                          | 0 xato                                                                                             |
| ESLint                                                 | 0 xato, Windows qator oxiri (CRLF) hisobga olinmaganda                                             |
| Production build                                       | O'tdi                                                                                              |
| `e2e/custom-fields.spec.js`                            | 5/5, API javoblari testning o'zida beriladi                                                        |
| Maxsus maydonlar jonli serverda                        | Yaratish, qayta yuklash va o'chirish ishladi                                                       |
| 31 ta eski sahifa, oldin va keyin                      | 29 tasi aynan bir xil, 2 tasida brauzer shovqini darajasida farq (5 va 2 piksel)                   |
| `educrm` ga ko'chirishdan oldin va keyin, 31 ta sahifa | 30 tasi aynan bir xil, `/leads` da 2 piksel shovqin                                                |
| Backend talab qiladigan E2E testlar                    | 8/8, lokal PostgreSQL va seed ma'lumoti bilan. Bo'sh ro'yxatni endi `server-data.spec.js` ushlaydi |

`tsc` `.vue` fayllar ichini tekshirmaydi, buning uchun `vue-tsc` kerak.

## 3. Ochiq masalalar

1. **Maydonlar formalarda hali chiqmaydi.** `GET /custom-fields/definitions` `settings.manage` talab qiladi, shuning uchun menejer va kassir ro'yxatni ololmaydi. Avval backend o'qish ruxsatini hal qilishi kerak.
2. **O'chirilgan kalitni qayta yaratib bo'lmaydi.** `remove()` yozuvni bazada qoldiradi, `@@unique([organizationId, entityType, key])` esa o'sha kalitni band deb hisoblaydi. Jonli bazada tasdiqlandi: server 409 qaytaradi.
3. **1:1 qabul (Appointment) ekrani yo'q.** Tiplar `src/types/schedule.ts` da tayyor, [SCHEDULING_MODEL_AUDIT.md](./SCHEDULING_MODEL_AUDIT.md) 5-bo'limiga qarang.
4. **GitHub tekshiruvlari ishlamaydi.** `ci.yml` va `backend-ci.yml` `erp/backend`, `erp/frontend` papkalarini qidiradi, repoda ular `backend` va `frontend`. SonarQube o'z serveriga ulana olmagan.

## 4. UI/UX tekshiruvi (2026-12-23)

33 ta sahifa kompyuter, telefon (375px) va tungi rejimda sinov javoblari bilan ochildi. 1-5 va 8-13 tuzatildi, 6 va 7 rejada (7-bo'lim).

### Jiddiy

| №   | Kamchilik                                                                                                                                                                                                                   | Joyi                                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | `/school/students` jadvali doim bo'sh: `AppTable` ga `data` o'rniga `rows` berilgan                                                                                                                                         | `SchoolStudentsTable.vue:43`                          |
| 2   | Shu sahifadagi to'lov faqat brauzerda saqlanadi, serverga ketmaydi. Yangi o'quvchining faqat ismi va telefoni yuboriladi, server rad etsa ham "qo'shildi" deydi                                                             | `schoolStudentsData.js:492`, `:428`                   |
| 3   | Kirish sahifasida administrator logini va `admin123` paroli oldindan yozilgan, seed ham shu parolni ishlatadi                                                                                                               | `Login.vue:142`, `seed.ts:64`                         |
| 4   | Telefonda profil menyusi ekrandan tashqarida, tizimdan chiqib bo'lmaydi                                                                                                                                                     | `Header.vue:32`                                       |
| 5   | Server xato bersa 16 sahifadan 13 tasi foydalanuvchiga hech narsa demaydi                                                                                                                                                   | `useStudents.js:21`, `UsersList.vue:368` va boshqalar |
| 6   | 10 ta sahifa namuna ma'lumot ko'rsatadi: shartnomalar, dars jadvali, baholar jurnali, yakuniy baholar, o'qituvchini almashtirish, akademik harakatlar, guruhlar (`/school/classes`), darajalar, ota-onalar, chetlatilganlar | `src/api/*Data.js` va sahifalarning o'zi              |
| 7   | "Yangi shartnoma" va "Parolni tiklash" ishlamaydi, faqat xabar chiqaradi                                                                                                                                                    | `ContractsList.vue:170`, `ForgotPassword.vue:102`     |

### Ko'rinish

| №   | Kamchilik                                                                                                        | Joyi                 |
| --- | ---------------------------------------------------------------------------------------------------------------- | -------------------- |
| 8   | 4 sahifada ortiqcha "Show Modal" tugmasi: guruhlar, kurslar, o'quvchilar, moliya                                 | `AppModal.vue:71`    |
| 9   | Tungi rejimda belgilar o'qilmaydi: Tailwind 3.2.7 da `950` ranglar yo'q, kodda 131 joyda ishlatilgan             | `tailwind.config.js` |
| 10  | Tungi rejimda jadval matni qora fonda qora                                                                       | `AppTable.vue:229`   |
| 11  | Oyna `Esc` bilan yopilmaydi, fokus ichiga o'tmaydi, `role="dialog"` yo'q                                         | `AppModal.vue:165`   |
| 12  | 1280px da guruh kartasidagi "Davomat" tugmasi kartadan 21px chiqib turadi                                        | `/groups`            |
| 13  | Yangi `vue-sonner` bildirishnomasi tungi rejimda ham och rangda va `font-lexend` siz chiqadi: `theme` berilmagan | `App.vue:52`         |

### Tuzatildi (1-5, 8-13)

- **1, 2:** `/school/students` ro'yxati, qabul, tahrir, to'lov va o'chirish serverga ulandi (`school-student.service.ts`). Oyna faqat server qabul qilgandan keyin yopiladi. "Oylik to'lov" va "Qarz" maydonlari joyida, lekin faqat o'qiladi: narx kursdan, qarz to'lovlardan chiqadi.
- **4:** telefonda muassasa nomi qisqaradi, profil menyusi 390 va 360px da ekranga sig'adi.
- **5:** ro'yxat yuklanmasa `api/client.js` bir marta tushunarli xabar beradi, server matni ko'rsatilmaydi. Vazifa, to'lov va bildirishnoma saqlanmasa ham xabar chiqadi.
- **8-13:** ortiqcha tugma yo'q, oyna `Esc` bilan yopiladi, fokus ichida qoladi va yopilganda qaytadi, tungi ranglar va bildirishnoma to'g'ri.
- **Yangi topilib tuzatilgani:** 9 ta grafik umuman chizilmasdi, chunki kutubxona komponentni boshqa nom bilan ro'yxatga olardi. Sanalar `2026 M12 23` ko'rinishida chiqardi, endi `2026-12-23`.

| Tekshiruv                                  | Natija                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `e2e/school-students.spec.js`              | 9/9, eski kodda 9 tasi yiqilgan                                                                         |
| `e2e/ui-quality.spec.js`                   | 17/17, har biri tuzatishdan oldin yiqilgan                                                              |
| Hamma E2E testlar, jonli backend bilan     | 74/74                                                                                                   |
| 16 ta sahifa, oldin va keyin               | Kompyuterda yorug' rejim: faqat "Show Modal" tugmasi yo'qolgan. Tungi rejim: faqat ranglar o'zgargan     |
| Markaz, maktab va bog'cha jonli serverda   | API va JavaScript xatosi 0                                                                              |

### Yozma qoidalar buzilgan joylar

Qo'lda yozilgan `<table>` 27, native `<select>` 52, native sana 6, `alert()` 22, `confirm()` 6 ta. 153 ta `.vue` fayldan 48 tasi 250 qatordan katta, 128 tasi `<script setup>` siz. Umumiy komponentlarning o'zi ham shu songa kiradi.

## 5. Jonli server bilan topilgani (2026-12-23)

Lokal PostgreSQL va seed ma'lumoti bilan 29 ta sahifa ochildi. Bazada ma'lumot bor edi, sahifalar uni ko'rsatmasdi.

### Tuzatildi (14-18)

| №   | Kamchilik                                                                                      | Yechim                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 14  | `/students` 0 o'quvchi ko'rsatardi, server javobi `{items, meta}`                              | `src/utils/fetch-all-pages.ts` hamma sahifani 100 tadan yuklaydi. Balans son sifatida qo'shiladi                             |
| 15  | `/finance` to'lovlar va kassa summasi 0                                                        | Shu funksiya, `totalIncome` va `monthlyIncome` o'qiladi                                                                      |
| 16  | `/leads` 0 lid. Yangi lid serverga umuman yozilmasdi: `orgId` va `organizationId` rad etilardi | Ortiqcha maydonlar olib tashlandi. Lid holati serverdan olinadi (`src/utils/merge-server-leads.ts`), saqlanmasa xato chiqadi |
| 17  | Qo'ng'iroqcha 8 ta soxta xabar ko'rsatardi, haqiqiysi yuklanmasdi                              | Ro'yxat serverdan, qizil nuqta faqat o'qilmagan xabar bo'lsa. `/crm/settings` dagi ikki ro'yxat ham shu                      |
| 18  | `/courses` o'rtacha narxi noto'g'ri                                                            | Narx son sifatida qo'shiladi                                                                                                 |

| Tekshiruv                                       | Natija                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `e2e/server-data.spec.js`                       | 9/9, tuzatishdan oldin yozilgan 7 tasi eski kodda yiqilgan                                |
| Hamma E2E testlar, jonli backend bilan          | 22/22                                                                                     |
| 29 ta sahifa jonli serverda                     | API xatosi 0, JavaScript xatosi 0                                                         |
| Ekrandagi sonlar bazadagi bilan                 | Bir xil: 15 o'quvchi, 5 qarzdor, 11 to'lov, 11 550 000 so'm, o'rtacha narx 1 087 500 so'm |
| Lid yaratish, ko'chirish, tahrirlash, o'chirish | Har biri sahifa yangilangandan keyin ham saqlangan                                        |
| 31 ta sahifa, oldin va keyin                    | 28 tasida qizil nuqta o'chgan (xabar yo'q), 2 tasida yana 4 va 22 piksel shovqin          |

### Tuzatildi (20-22)

- **20:** oy sahifasi serverdagi to'lovlar va qarzdorlarni ko'rsatadi, CSV haqiqiy. "Kechikkan kunlar" ustunida "-" turadi: to'lov muddati bazada saqlanmaydi. SMS va chek chop etish xizmati ulanmagan, sahifa endi buni ochiq aytadi.
- **21:** lidlar importi faylni serverga yuboradi. Faqat CSV: `.xlsx` uchun yangi kutubxona kerak.
- **22:** yo'qotilgan lid bo'lsa, doskada "Yo'qotilgan" ustuni chiqadi.

### Lidlar: majburiy maydonlar (2026-12-24)

Yulduzcha faqat ko'rinish edi: bo'sh ism va telefon ham saqlanardi, kursi yo'q lidga birinchi kurs o'zi yozilardi.

- Yangi lid, tahrirlash, mavsum, bosqich va qabul qilish oynalari `src/utils/validators.js` qoidalari bilan tekshiriladi. Xato maydon tagida chiqadi, oyna ochiq qoladi.
- Kurs va yosh guruhini foydalanuvchi o'zi tanlaydi, kiritilmagan summa o'rniga son yozilmaydi.
- Server ham bo'sh ism yoki telefonni rad etadi (`lead.dto.ts`).
- Tahrirlashda sinf tugmasi izohni o'chirmaydi: faqat izoh boshidagi sinf almashadi.
- "Saqlash" yoki "O'chirish" ikki marta bosilsa ham bitta so'rov ketadi (`AppModal` ga `loading` qo'shildi).
- Maktab va bog'cha kartasida sinf yoki guruh serverdagi izohdan olinadi. Avval brauzerdagi eski nusxa ustun edi va tahrirlashda serverdagi yangi guruh ustiga yozilardi.
- Sinfi yoki guruhi yozilmagan lidda "1-sinf" yoki "Kichik guruh" o'rniga "—" turadi.
- Kalendarda "Saqlash" ikki marta bosilsa ham bitta vazifa yaratiladi, nom va sana tekshiriladi. "Yangi Topshiriq" tugmasi oldin tahrirlangan vazifani ochib, ustiga yozardi, endi bo'sh oyna ochadi.
- Vazifa turi bazada saqlanadi: `Task.type` (`TaskType`: TASK, EXAM, MASTERCLASS, PAYMENT; odatda TASK). Boshqa kompyuter yoki serverda kodni yangilagandan keyin `npm run prisma:push` kerak, aks holda vazifalar ochilmaydi.
- Tekshiruv: `e2e/lead-forms.spec.js` 18/18 (16 tasi eski kodda yiqilgan), hamma E2E 96/96, backend 164/164.

### Bog'chada maktab ma'lumoti (2026-12-24)

Darajalar, ota-onalar, chetlatilganlar, jadval va baholar sahifalari tashkilot turiga qaramay bitta maktab namunasini ko'rsatardi, shuning uchun bog'chada 5-A sinf va Fizika fani chiqardi.

- Bog'cha namunasi `src/api/kindergartenData.ts` da. Guruh va bolalar "Guruhlar" sahifasidagi ro'yxatdan olinadi, shuning uchun hamma sahifada bir xil.
- Yozuvlar tashkilot turiga moslanadi: Sinf/Guruh, O'quvchi/Tarbiyalanuvchi, Fan/Mashg'ulot, Chorak/Davr (`store/tenant.js`).
- Bog'cha yozuvlari brauzerda `_KINDERGARTEN` qo'shimchali kalitda saqlanadi, maktabniki o'z joyida qoladi.
- "Baholar jurnali" va "Yakuniy baholar" bog'cha menyusida qoladi (egasi qarori, 2026-12-24).
- Bu hali ham namuna ma'lumot, serverga ulanmagan (7-bo'lim, 7-band).
- Tekshiruv: `e2e/kindergarten.spec.js` 25/25, hamma E2E 121/121.

### Ochiq

| №   | Kamchilik                                                                                              | Joyi                    |
| --- | ------------------------------------------------------------------------------------------------------ | ----------------------- |
| 23  | Doskada qo'lda ochilgan ustunga lid saqlanmaydi: server bunday holatni bilmaydi                        | `LeadsKanban.vue`       |
| 24  | Lid o'chirilganda tanlangan sabab saqlanmaydi. Bazada `lostReason` bor, API uni qabul qilmaydi         | `leads.service.ts`      |
| 25  | Yuqorida har qanday rol uchun "Administrator" yozilgan                                                 | `Header.vue`            |
| 27  | O'quv markazida ham o'sha sahifalarda maktab sinflari chiqadi                                          | `levelGroupsData.js` va boshqalar |
| 26  | Maktab o'quvchilari jadvalida holat inglizcha: `active`                                                | `SchoolStudentsTable.vue` |

### Tuzatildi (19)

**To'lov yo'qolardi.** Telefoni bazada bor o'quvchi qayta qabul qilinsa, server 409 qaytarar, oyna esa soxta id bilan davom etib, to'lovni yozmasdan "tayyor" derdi. Endi `src/composables/useStudentEnrollment.ts` mavjud o'quvchini topadi, pasporti va jinsiga tegmaydi, faqat yangi guruh va yangi to'lovni qo'shadi. Biror qadam o'tmasa, oyna ochiq qoladi, qayta bosilganda o'tgan qadamlar takrorlanmaydi. `e2e/enrollment.spec.js` 7/7, tuzatishdan oldin 6 tasi yiqilgan.

## 6. Backend tekshiruvi (2026-12-23)

Hamma controller va servis o'qildi, asosiylari haqiqiy so'rov bilan isbotlandi: `backend/test/access-control.spec.ts` ning 27 ta testi eski kodda 27 tasi yiqilgan.

### Xavfsizlik

| №   | Kamchilik                                                                                                                                                                                                                    | Joyi                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| B1  | **Begona tashkilot ma'lumoti ochiq.** Tashkilot tokendan emas, so'rov sarlavhasidan (`x-organization-id`) olinadi. PHASE_1 va PHASE_8 buni taqiqlaydi. Frontend bazadagi birinchi tashkilotni o'zi yuboradi                    | `tenant.decorator.ts`, `branch.decorator.ts`, `module.guard.ts`, `client.js:55`       |
| B2  | **`/setup/*` himoyasiz.** Kirmasdan istalgan odamning paroli va roli almashtiriladi, tashkilot ustidan yoziladi, sozlama va integratsiya kalitlari o'qiladi                                                                    | `setup.controller.ts:7`, `setup.service.ts:264`                                       |
| B3  | `/auth/unlock` kirmasdan ishlaydi, telefon berilmasa hamma hisobni blokdan chiqaradi. `/auth/logout` tokenni tekshirmaydi                                                                                                      | `auth.controller.ts:44`, `:64`                                                        |
| B4  | O'chirilgan yoki lavozimi pasaytirilgan administrator tokeni 15 daqiqa ishlayveradi                                                                                                                                          | `permissions.guard.ts`, `jwt.strategy.ts`                                             |
| B5  | Xodimlar maoshi va oylik to'lovi har qanday rolga ochiq                                                                                                                                                                      | `employees.controller.ts:7`                                                           |
| B6  | Parol xeshi, yangilash tokeni xeshi va maosh API javobida chiqadi: o'quvchi, guruh, kurs, dars, imtihon, mijoz                                                                                                                 | `students.service.ts:79`, `groups.service.ts:193`, `courses.service.ts:47` va boshqalar |
| B7  | Begona tashkilot yozuvi bog'lanadi: filialga xodim, lidga bosqich va menejer, jadvalga ustoz va guruh, imtihonga dars, xarajatga kassa, xodimga filial                                                                        | `branches.service.ts:187`, `leads.service.ts:409`, `schedule.service.ts` va boshqalar |
| B8  | Filial xodimi boshqa filialning tranzaksiya, mijoz, vazifa va izohlarini ko'radi, o'chiradi                                                                                                                                  | `transactions.service.ts`, `crm/services/*`                                           |
| B9  | `settings.manage` berilgan oddiy xodim o'ziga ADMIN yaratadi yoki administrator parolini almashtiradi                                                                                                                        | `users.service.ts`                                                                    |
| B10 | Dars tahrirlash shartnomada yo'q `attendance.update` ruxsatini so'raydi, ustoz darsni hech qachon tahrirlay olmaydi. Lidni aylantirish `crm.convert`, eksport `students.export` so'ramaydi                                    | `lessons.controller.ts:69`, `leads.controller.ts:99`, `import-export.controller.ts:40` |
| B11 | Jurnalda Redis manzili paroli bilan chiqadi, kodda zaxira JWT kaliti va standart parol bor, avtomatik xabar begona raqamga ketishi mumkin                                                                                      | `jobs.service.ts:39`, `setup.module.ts`, `workflow.service.ts:133`                    |

**Tuzatildi: B1-B9, B11, B24.** B10 dan dars va lidni aylantirish ruxsati tuzatildi. Yana topilib tuzatilgani: yozuvni boshqa filialga o'tkazib bo'lmasdi (server doim 404 qaytarardi), avtomatik qoidadagi "vazifa yaratish" va "webhook" hech narsa qilmasdan "bajarildi" deb yozardi.

- Tashkilot faqat tokendan olinadi. Uni faqat `SUPER_ADMIN` almashtiradi, server yangi token beradi.
- Har so'rovda hisob bazadan tekshiriladi: o'chirilgan yoki roli o'zgargan odam darhol to'xtaydi.
- `/setup/initialize` faqat bazada foydalanuvchi bo'lmaganda ochiq, mavjud tashkilot va hisobga tegmaydi.
- Kirish sahifasidagi tayyor parol faqat ishlab chiqish rejimida qoldi, "blokdan chiqarish" tugmasi olib tashlandi.
- Xodimlar va oylik sahifasi `settings.manage` talab qiladi: ruxsatlar ro'yxati muzlatilgan, unda xodimlar uchun alohida kod yo'q.

| Tekshiruv                                         | Natija                                                               |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| `backend/test/access-control.spec.ts`             | 29/29, eski kodda hammasi yiqilgan                                   |
| Backendning hamma testlari                        | 126/126                                                              |
| `e2e/tenant.spec.js`                              | 6/6, eski kodda 6 tasi yiqilgan                                      |
| Hamma E2E testlar, jonli backend bilan            | 35/35                                                                |
| Jonli serverda markaz, maktab va bog'cha orasida  | Har birida o'z o'quvchilari chiqdi: 15, 14 va 10                     |

**Ochiq:**

| №   | Kamchilik                                                                                                                                                                                                 | Nega qoldi                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| B25 | Eski yangilash tokeni bekor bo'lmaydi: `bcrypt` faqat birinchi 72 baytni solishtiradi, bir odamning hamma tokenida ular bir xil. O'g'irlangan token 7 kun ishlaydi                                          | To'g'ri yechimga seanslar jadvali kerak, ya'ni sxema o'zgaradi |
| B26 | `STUDENT` roli `students.view` orqali filialdagi hamma o'quvchini ko'radi                                                                                                                                 | Rollar jadvali muzlatilgan                                     |
| B10 | O'quvchilar eksporti `students.export` emas, `reports.view` so'raydi                                                                                                                                       | Bitta manzil 4 xil ro'yxatga xizmat qiladi                     |

### Pul va ma'lumot

| №   | Kamchilik                                                                                                                                                                                                                 | Joyi                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| B12 | **Bitta to'lov ko'p marta qaytariladi.** 1000 so'mdan 600 so'm 3 marta qaytarilib, keyin bekor qilingach balans −1800 bo'ldi                                                                                                | `payments.service.ts:408`, `:488`                     |
| B13 | Ikkinchi qaytarish yo'li `/finance/refund` manfiy summani qabul qiladi (kassa ko'payadi), qisman qaytarishni to'liq deb belgilaydi                                                                                         | `finance.service.ts:75`                               |
| B14 | To'lovni hisob-fakturaga taqsimlash: manfiy summa, bekor qilingan to'lov, begona to'lovchi va ortiqcha summa o'tadi, bir vaqtda ikki so'rov ikki marta yozadi                                                              | `finance.service.ts:15`                               |
| B15 | To'lov sanasi va toifasi yozilmaydi, ro'yxatda sana filtri ishlamaydi                                                                                                                                                     | `payments.service.ts:148`, `:59`                      |
| B16 | Xarajat summasi o'zgarsa yoki o'chirilsa kassa qoldig'i o'zgarmaydi                                                                                                                                                       | `expenses.service.ts:182`, `:219`                     |
| B17 | Hisob-faktura: ikki so'rov bir xil raqam oladi, chegirma summadan katta bo'ladi, qo'lda "to'langan" qilinadi, tiklansa holati yo'qoladi                                                                                    | `invoices.service.ts`                                 |
| B18 | Xodim o'chirilsa butun oylik va davomat tarixi yo'qoladi. Bir oy uchun oylik ikki marta to'lanadi, xarajat yozilmasa xato yashiriladi                                                                                       | `employees.service.ts:119`, `:128`                    |
| B19 | Bitta maydon tahrirlansa boshqalari standart qiymatga qaytadi: muzlatilgan o'quvchi faollashadi, PAYME naqd bo'ladi, guruh kunlari va shartnoma chegirmasi o'chadi                                                         | `payment.dto.ts:44`, `student.dto.ts:197`, `group.dto.ts:44`, `contract.dto.ts:34`, `exam.dto.ts:37` |
| B20 | Import yarmida to'xtasa, yarmi bazada qoladi. To'lov importi balans va kassaga yozilmaydi, chek raqami takrorlanib xato beradi                                                                                             | `import-export.service.ts:271`                        |
| B21 | Lidni aylantirish yarmida to'xtasa ortiqcha mijoz qoladi, ikki marta aylantirish mumkin                                                                                                                                   | `leads.service.ts:457`                                |
| B22 | Rejalashtirilgan xabar ikki marta ketishi mumkin, 24 soatdan uzoq rejalar erta ishlaydi                                                                                                                                    | `jobs.service.ts`                                     |
| B23 | Bosh sahifa ma'lumot yo'q bo'lsa to'qima son ko'rsatadi: oylik reja 15 000 000, davomat 100%. PHASE_2 taqiqlaydi                                                                                                          | `dashboard.service.ts`                                |
| B24 | `npm test` bazali testlarda yiqiladi: jest `.env` ni o'qimaydi                                                                                                                                                            | `jest.config.js`                                      |

**Tuzatildi: B12-B23.** Qabul qilingan qoidalar:

- Bitta to'lovdan qaytarilgan summa to'lovning o'zidan oshmaydi. Yozilgan to'lov summasi tahrirlanmaydi, qaytariladi yoki bekor qilinadi.
- To'langan hisob-faktura o'chirilmaydi va bekor qilinmaydi.
- Bir oy uchun oylik bo'lib to'lanishi mumkin, jami bazaviy maoshdan oshsa server 409 qaytaradi.
- Oylik yoki davomat tarixi bor xodim o'chirilmaydi, "Bo'shatilgan" bo'ladi.
- Bosh sahifada ma'lumot bo'lmasa 0 chiqadi, to'qima son yo'q. Tushumdan qaytarilgan pul ayiriladi.

| Tekshiruv                                 | Natija                           |
| ----------------------------------------- | -------------------------------- |
| `backend/test/money-integrity.spec.ts`    | 29/29                            |
| `backend/test/dashboard-numbers.spec.ts`  | 5/5, eski kodda 5 tasi yiqilgan  |
| Backendning hamma testlari                | 160/160                          |

**Ochiq:** lidni aylantirish va import tarifdagi o'quvchilar sonini tekshirmaydi. O'quvchini tahrirlashda `parents`, hisob-fakturada `customFields` e'tiborga olinmaydi.

## 7. Reja

Tartib: avval xavfsizlik va pul, keyin ko'rinmaydigan ma'lumot, oxirida ko'rinish. Har qismda avval yiqiladigan test yoziladi, qism tekshirilmaguncha keyingisi boshlanmaydi.

| Qism | Nima                                                        | Tekshiruv                                      | Holat     |
| ---- | ----------------------------------------------------------- | ---------------------------------------------- | --------- |
| 1    | Qabul oynasida yo'qoladigan to'lov (19)                     | `e2e/enrollment.spec.js`                       | Tugagan   |
| 2    | Xavfsizlik va izolyatsiya (B1-B11), kirish sahifasi (3)     | `backend/test/access-control.spec.ts`          | Tugagan   |
| 3    | Pul va ma'lumot yo'qolishi (B12-B22)                        | `backend/test/money-integrity.spec.ts`         | Tugagan   |
| 4    | O'quvchilar jadvali va to'lovi (1, 2), lidlar (20-22)       | E2E                                            | Tugagan   |
| 5    | Jim xatolar (5), telefon menyusi (4), oyna va jadval (8-13) | E2E, oldingi va keyingi ekran solishtiriladi   | Tugagan   |
| 6    | Bosh sahifadagi to'qima sonlar (B23)                        | Backend testi                                  | Tugagan   |
| 7    | Namuna ma'lumotni backendga ulash (6, 7)                    | `CLEANUP_ROADMAP.md` 5-bosqich                 | Keyin     |
| 8    | Formalarga `src/validation/`, `KanbanBoard.vue`             | `CLEANUP_ROADMAP.md` 4 va 6-bosqich            | Keyin     |
| 9    | Yozma qoidalar: native elementlar, katta fayllar            | ESLint, ekran solishtirish                     | Keyin     |
| 10   | Cheksiz ro'yxatlar va sekin so'rovlar: lidlar, bosh sahifa  | So'rovlar soni va vaqti                        | Keyin     |
