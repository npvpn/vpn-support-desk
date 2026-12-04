<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ConversationApi from 'dashboard/api/inbox/conversation';
import Button from 'dashboard/components-next/button/Button.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import { useAlert } from 'dashboard/composables';
import { useAbortableRequest } from 'dashboard/composables/useAbortableRequest';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import { useExactTimestamp } from 'shared/composables/useExactTimestamp';

const props = defineProps({
  conversationId: { type: [Number, String], required: true },
  refreshRevision: { type: Number, default: 0 },
  details: { type: Object, default: null },
});

const { t } = useI18n();
const exactTimestamp = useExactTimestamp();
const { run, isPending } = useAbortableRequest();
const keyUrl = ref('');
const hasError = ref(false);
const isExpanded = ref(true);

const displayDate = value => {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? exactTimestamp(timestamp / 1000) : '';
};

const subscriptionRows = computed(() => {
  const {
    tariff,
    sub_status: status,
    date_end: expiresAt,
    sub_id: id,
    sub_created_at: createdAt,
  } = props.details || {};
  const statuses = {
    active: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_ACTIVE'),
    trial: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_TRIAL'),
    expired: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_EXPIRED'),
    none: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_NONE'),
  };
  return [
    {
      key: 'tariff',
      label: t('CONVERSATION.SUBSCRIPTION_KEY.TARIFF'),
      value: tariff,
    },
    {
      key: 'status',
      label: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS'),
      value: statuses[status] || status,
      active: status === 'active',
    },
    {
      key: 'expires',
      label: t('CONVERSATION.SUBSCRIPTION_KEY.EXPIRES'),
      value: displayDate(expiresAt),
    },
    { key: 'id', label: t('CONVERSATION.SUBSCRIPTION_KEY.ID'), value: id },
    {
      key: 'created',
      label: t('CONVERSATION.SUBSCRIPTION_KEY.CREATED'),
      value: displayDate(createdAt),
    },
  ].filter(
    row => row.value !== undefined && row.value !== null && row.value !== ''
  );
});

watch(
  [() => props.conversationId, () => props.refreshRevision],
  async ([conversationId]) => {
    keyUrl.value = '';
    hasError.value = false;
    try {
      await run(async signal => {
        const { data } = await ConversationApi.getSubscriptionKey(
          conversationId,
          { signal }
        );
        if (signal.aborted || !data?.key) return;

        const { protocol, username, password } = new URL(data.key);
        if (!['https:', 'http:'].includes(protocol) || username || password) {
          hasError.value = true;
          return;
        }
        keyUrl.value = data.key;
      });
    } catch {
      hasError.value = true;
    }
  },
  { immediate: true }
);

const copy = async (value, successMessage) => {
  try {
    await copyTextToClipboard(String(value));
    useAlert(successMessage);
  } catch {
    useAlert(t('CONVERSATION.SUBSCRIPTION_KEY.COPY_VALUE_FAILED'));
  }
};

const copyKey = () =>
  copy(keyUrl.value, t('CONVERSATION.SUBSCRIPTION_KEY.COPIED'));
const copyId = value =>
  copy(value, t('CONVERSATION.SUBSCRIPTION_KEY.ID_COPIED'));
</script>

<template>
  <div class="contents">
    <details
      v-if="keyUrl || isPending || hasError || subscriptionRows.length"
      class="group mx-2 mb-3 rounded-lg border border-n-weak p-3"
      :open="isExpanded"
    >
      <summary
        class="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-n-slate-12 [&::-webkit-details-marker]:hidden"
        @click.prevent="isExpanded = !isExpanded"
      >
        {{ t('CONVERSATION.SUBSCRIPTION_KEY.TITLE') }}
        <Icon
          icon="i-lucide-chevron-down"
          class="size-4 text-n-slate-11 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div
        v-if="keyUrl"
        class="mt-2 flex items-start gap-1 rounded-md bg-n-alpha-2 p-1"
      >
        <Icon
          icon="i-lucide-link"
          class="mx-1 mt-2 size-4 shrink-0 text-n-slate-11"
        />
        <a
          :href="keyUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="min-w-0 flex-1 break-all py-1 text-sm text-n-blue-11 hover:underline"
        >
          {{ keyUrl }}
        </a>
        <Button
          v-tooltip="t('CONVERSATION.SUBSCRIPTION_KEY.COPY')"
          :aria-label="t('CONVERSATION.SUBSCRIPTION_KEY.COPY')"
          icon="i-lucide-copy"
          type="button"
          size="sm"
          variant="ghost"
          color="slate"
          @click="copyKey"
        />
        <a
          v-tooltip="t('CONVERSATION.SUBSCRIPTION_KEY.OPEN')"
          :aria-label="t('CONVERSATION.SUBSCRIPTION_KEY.OPEN')"
          :href="keyUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="flex size-8 shrink-0 items-center justify-center rounded-lg text-n-slate-12 hover:bg-n-alpha-2"
        >
          <Icon icon="i-lucide-external-link" class="size-4" />
        </a>
      </div>
      <p
        v-else-if="isPending"
        role="status"
        class="mt-2 text-sm text-n-slate-11"
      >
        {{ t('CONVERSATION.SUBSCRIPTION_KEY.LOADING') }}
      </p>
      <p v-else-if="hasError" class="mt-2 text-sm text-n-slate-11">
        {{ t('CONVERSATION.SUBSCRIPTION_KEY.LOAD_FAILED') }}
      </p>
      <dl
        v-if="subscriptionRows.length"
        class="mt-2 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-baseline gap-x-3 gap-y-1 text-sm"
      >
        <template v-for="row in subscriptionRows" :key="row.key">
          <dt class="text-n-slate-11">{{ row.label }}</dt>
          <dd class="min-w-0 break-words text-n-slate-12">
            <span
              v-if="row.active"
              class="rounded-full bg-n-teal-3 px-2 py-0.5 text-xs font-medium text-n-teal-11"
            >
              {{ row.value }}
            </span>
            <div v-else-if="row.key === 'id'" class="flex items-center gap-1">
              <span class="min-w-0 break-all">{{ row.value }}</span>
              <Button
                v-tooltip="t('CONVERSATION.SUBSCRIPTION_KEY.COPY_ID')"
                :aria-label="t('CONVERSATION.SUBSCRIPTION_KEY.COPY_ID')"
                icon="i-lucide-copy"
                type="button"
                size="xs"
                variant="ghost"
                color="slate"
                @click="copyId(row.value)"
              />
            </div>
            <span v-else>{{ row.value }}</span>
          </dd>
        </template>
      </dl>
    </details>
  </div>
</template>
