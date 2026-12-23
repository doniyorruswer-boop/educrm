<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { computed, ref } from "vue";
import { useRoute } from "vue-router";

import MonthDetailCharts from "@/components/payment-stats/month-detail/MonthDetailCharts.vue";
import MonthDetailClassesTab from "@/components/payment-stats/month-detail/MonthDetailClassesTab.vue";
import MonthDetailDebtorsTab from "@/components/payment-stats/month-detail/MonthDetailDebtorsTab.vue";
import MonthDetailHeader from "@/components/payment-stats/month-detail/MonthDetailHeader.vue";
import MonthDetailKpis from "@/components/payment-stats/month-detail/MonthDetailKpis.vue";
import MonthDetailSmsModal from "@/components/payment-stats/month-detail/MonthDetailSmsModal.vue";
import MonthDetailTransactionsTab from "@/components/payment-stats/month-detail/MonthDetailTransactionsTab.vue";
import { usePaymentMonth } from "@/composables/usePaymentMonth";
import { downloadCsv } from "@/utils/download-csv";
import toast from "@/utils/toast";

const route = useRoute();
const { stats, payments, month, metrics, daily, methods } = usePaymentMonth(
  String(route.params.monthKey),
  route.query.year ? String(route.query.year) : undefined
);

const activeSubTab = ref<"classes" | "transactions" | "debtors">("classes");
const paymentSearch = ref("");
const smsModal = ref<{ open: () => void } | null>(null);
const classes = computed(() => stats.value?.classes ?? []);
const debtors = computed(() => stats.value?.debtors ?? []);

function openClassPayments(className: string): void {
  paymentSearch.value = className;
  activeSubTab.value = "transactions";
}

function exportPayments(): void {
  if (!payments.value.length) {
    toast.warning("Bu oyda to'lovlar yo'q");
    return;
  }
  downloadCsv(
    `Tolovlar_${month.value.name}_${month.value.year}.csv`,
    payments.value.map((row) => ({
      Sana: row.date,
      "O'quvchi": row.studentName,
      Sinf: row.className,
      Summa: row.amount,
      Usul: row.method,
      Chek: row.receiptNumber,
      "Qabul qiluvchi": row.cashier,
    }))
  );
}

const printPage = (): void => window.print();
const warnSmsIsOff = (): void => {
  toast.warning("SMS xizmati hali ulanmagan", "SMS yuborilmadi");
};
const warnReceiptIsOff = (): void => {
  toast.warning("Chek chop etish hali ulanmagan", "Chek chop etilmadi");
};
</script>

<template>
  <div class="payment-month-detail-page p-4 font-lexend space-y-5">
    <!-- 1. Header (Breadcrumb, Title, Buttons) -->
    <MonthDetailHeader
      :month-info="month"
      :debtors-count="debtors.length"
      @export-excel="exportPayments"
      @print-summary="printPage"
      @open-sms="smsModal?.open()"
    />

    <!-- 2. KPI Cards -->
    <MonthDetailKpis
      :metrics="metrics"
      :debtors-count="debtors.length"
      :transactions-count="payments.length"
    />

    <!-- 3. Charts (Daily Inflow Bar Chart & Methods Donut Chart) -->
    <MonthDetailCharts
      :month-name="month.name"
      :daily-data="daily"
      :methods-distribution="methods"
    />

    <!-- 4. Deep Inspection Tabs -->
    <div
      class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xs overflow-hidden"
    >
      <!-- Tabs Navigation Header with Solar Icons -->
      <div
        class="flex items-center gap-2 p-3 sm:p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800/80 overflow-x-auto"
      >
        <button
          type="button"
          :class="[
            'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap',
            activeSubTab === 'classes'
              ? 'bg-primary text-white shadow-2xs'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700',
          ]"
          @click="activeSubTab = 'classes'"
        >
          <Icon icon="solar:users-group-two-rounded-bold" class="text-base" />
          <span>Sinflar va Guruhlar kesimi ({{ classes.length }})</span>
        </button>

        <button
          type="button"
          :class="[
            'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap',
            activeSubTab === 'transactions'
              ? 'bg-primary text-white shadow-2xs'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700',
          ]"
          @click="openClassPayments('')"
        >
          <Icon icon="solar:wallet-money-bold" class="text-base" />
          <span>Shu oydagi to'lovlar jurnali ({{ payments.length }})</span>
        </button>

        <button
          type="button"
          :class="[
            'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap',
            activeSubTab === 'debtors'
              ? 'bg-rose-600 text-white shadow-2xs'
              : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30',
          ]"
          @click="activeSubTab = 'debtors'"
        >
          <Icon icon="solar:danger-triangle-bold" class="text-base" />
          <span>Qarzdorlar ro'yxati ({{ debtors.length }})</span>
        </button>
      </div>

      <!-- Tab 1: Sinflar Kesimida -->
      <MonthDetailClassesTab
        v-if="activeSubTab === 'classes'"
        :classes="classes"
        @open-payments="openClassPayments"
      />

      <!-- Tab 2: To'lovlar Jurnali -->
      <MonthDetailTransactionsTab
        v-else-if="activeSubTab === 'transactions'"
        :transactions="payments"
        :initial-search="paymentSearch"
        @print-receipt="warnReceiptIsOff"
      />

      <!-- Tab 3: Qarzdorlar Ro'yxati -->
      <MonthDetailDebtorsTab
        v-else-if="activeSubTab === 'debtors'"
        :debtors="debtors"
        :total-debt="metrics.debt"
        @open-sms="smsModal?.open()"
        @send-single-sms="warnSmsIsOff"
      />
    </div>

    <!-- 5. SMS Modal Component -->
    <MonthDetailSmsModal
      ref="smsModal"
      :month-name="month.name"
      :debtors-count="debtors.length"
      @sms-sent="warnSmsIsOff"
    />
  </div>
</template>
