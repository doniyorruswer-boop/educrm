<script setup lang="ts">
import { ref } from "vue";

import Breadcrumb from "@/components/Breadcrumb.vue";
import FieldDefinitionManager from "@/components/custom-fields/FieldDefinitionManager.vue";

const manager = ref<InstanceType<typeof FieldDefinitionManager> | null>(null);
</script>

<template>
  <div class="custom-fields-page p-4 font-lexend">
    <Breadcrumb
      :items="[{ title: 'Sozlamalar', to: '/crm/settings' }, { title: 'Maxsus maydonlar' }]"
    />

    <div class="flex items-center justify-between flex-wrap gap-4 mb-5">
      <div>
        <h1 class="text-2xl font-bold text-gray-800 dark:text-gray-200">Maxsus maydonlar</h1>
        <p class="text-sm text-gray-400">Har bir bo'lim uchun qo'shimcha maydonlarni boshqarish</p>
      </div>
      <AppButton
        variant="primary"
        icon="solar:add-circle-bold"
        icon-class="text-lg"
        @click="manager?.openCreate()"
      >
        Yangi maydon
      </AppButton>
    </div>

    <FieldDefinitionManager ref="manager" />
  </div>
</template>
