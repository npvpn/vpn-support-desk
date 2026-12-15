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

const { t, locale } = useI18n();
const exactTimestamp = useExactTimestamp();
const { run, isPending } = useAbortableRequest();
const keyUrl = ref('');
const hasError = ref(false);
const isExpanded = ref(true);

const displayDate = value => {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? exactTimestamp(timestamp / 1000) : '';
};

const deviceLimitLabel = limit => {
  const count = Number(limit);
  if (!Number.isFinite(count) || count <= 0) return '';
  const russian = String(locale?.value || '')
    .toLowerCase()
    .startsWith('ru');
  const mod10 = count % 10;
  const mod100 = count % 100;
  let key = 'CONVERSATION.SUBSCRIPTION_KEY.DEVICES_MANY';
  if (!russian) {
    key = count === 1 ? 'CONVERSATION.SUBSCRIPTION_KEY.DEVICES_ONE' : key;
  } else if (mod10 === 1 && mod100 !== 11) {
    key = 'CONVERSATION.SUBSCRIPTION_KEY.DEVICES_ONE';
  } else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    key = 'CONVERSATION.SUBSCRIPTION_KEY.DEVICES_FEW';
  }
  return t(key, { count });
};

const subscriptionOverview = computed(() => {
  const {
    tariff,
    sub_status: status,
    date_end: expiresAt,
  } = props.details || {};
  const statuses = {
    active: {
      label: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_ACTIVE'),
      style: 'bg-n-teal-3 text-n-teal-11',
    },
    trial: {
      label: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_TRIAL'),
      style: 'bg-n-blue-3 text-n-blue-11',
    },
    expired: {
      label: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_EXPIRED'),
      style: 'bg-n-ruby-3 text-n-ruby-11',
    },
    none: { label: t('CONVERSATION.SUBSCRIPTION_KEY.STATUS_NONE') },
  };
  const statusDetails = Object.hasOwn(statuses, status) ? statuses[status] : {};
  const expiresAtText = displayDate(expiresAt);
  const deviceText = deviceLimitLabel(props.details?.device_limit);
  return {
    tariff,
    expiresAt: expiresAtText,
    deviceText,
    summaryLine: [
      expiresAtText
        ? t('CONVERSATION.SUBSCRIPTION_KEY.UNTIL', { date: expiresAtText })
        : '',
      deviceText,
    ]
      .filter(Boolean)
      .join(' · '),
    statusLabel: statusDetails.label || status,
    statusStyle: statusDetails.style || 'bg-n-alpha-2 text-n-slate-11',
  };
});

const subscriptionRows = computed(() => {
  if (!props.details) return [];
  const { tg_user_id: telegramUserId, sub_created_at: createdAt } =
    props.details;
  const rows = [
    {
      key: 'telegramId',
      label: t('CONVERSATION.SUBSCRIPTION_KEY.ID'),
      value: String(telegramUserId ?? '').trim() || null,
    },
  ];
  const created = displayDate(createdAt);
  if (created) {
    rows.push({
      key: 'created',
      label: t('CONVERSATION.SUBSCRIPTION_KEY.CREATED'),
      value: created,
    });
  }
  return rows;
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
      class="group mx-2 mb-2 rounded-lg border border-[#e0e2e7] bg-[#fafbfc] p-3 dark:border-[#36383f] dark:bg-[#1b1d21]"
      :open="isExpanded"
    >
      <summary
        class="grid cursor-pointer list-none gap-1.5 text-n-slate-12 [&::-webkit-details-marker]:hidden"
        @click.prevent="isExpanded = !isExpanded"
      >
        <span class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <Icon
            icon="i-lucide-credit-card"
            class="size-4 shrink-0 text-n-slate-11"
            aria-hidden="true"
          />
          <span class="grow text-sm font-semibold">
            {{ t('CONVERSATION.SUBSCRIPTION_KEY.TITLE') }}
          </span>
          <span
            v-if="subscriptionOverview.statusLabel"
            class="min-w-0 break-words rounded-full px-2 py-0.5 text-xs font-medium"
            :class="subscriptionOverview.statusStyle"
            :aria-label="t('CONVERSATION.SUBSCRIPTION_KEY.STATUS')"
          >
            {{ subscriptionOverview.statusLabel }}
          </span>
          <Icon
            icon="i-lucide-chevron-down"
            class="size-4 shrink-0 text-n-slate-11 group-open:rotate-180"
            aria-hidden="true"
          />
        </span>
        <span
          v-if="subscriptionOverview.summaryLine"
          class="flex flex-wrap items-baseline gap-x-1.5 text-xs text-n-slate-11 group-open:flex-col"
        >
          <span class="group-open:hidden">{{
            subscriptionOverview.summaryLine
          }}</span>
          <template v-if="subscriptionOverview.expiresAt">
            <span class="hidden group-open:inline">
              {{ t('CONVERSATION.SUBSCRIPTION_KEY.EXPIRES') }}
            </span>
            <span
              class="hidden font-medium text-n-slate-12 group-open:inline group-open:text-lg group-open:font-semibold"
            >
              {{ subscriptionOverview.expiresAt }}
            </span>
          </template>
          <span
            v-if="subscriptionOverview.deviceText"
            class="hidden group-open:inline"
          >
            {{ subscriptionOverview.deviceText }}
          </span>
        </span>
      </summary>
      <p
        v-if="subscriptionOverview.tariff"
        class="mb-0 mt-1 flex flex-wrap items-baseline gap-x-2 break-words text-[13px]"
      >
        <span class="text-n-slate-11">
          {{ t('CONVERSATION.SUBSCRIPTION_KEY.TARIFF') }}
        </span>
        <span class="min-w-0 font-medium text-n-slate-12">
          {{ subscriptionOverview.tariff }}
        </span>
      </p>
      <div
        v-if="keyUrl"
        class="mt-3 flex items-start gap-1 rounded-md bg-n-alpha-2 p-2"
      >
        <Icon
          icon="i-lucide-link"
          class="mx-1 mt-1 size-4 shrink-0 text-n-slate-11"
        />
        <div class="min-w-0 flex-1">
          <span class="block text-xs font-medium text-n-slate-12">
            {{ t('CONVERSATION.SUBSCRIPTION_KEY.KEY_LABEL') }}
          </span>
          <a
            :href="keyUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="block break-all text-[13px] text-n-blue-11 hover:underline"
          >
            {{ keyUrl }}
          </a>
        </div>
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
        class="mb-0 mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 border-t border-n-weak pt-2 text-xs"
      >
        <template v-for="row in subscriptionRows" :key="row.key">
          <dt class="text-n-slate-11">{{ row.label }}</dt>
          <dd class="min-w-0 break-words font-medium text-n-slate-12">
            <div
              v-if="row.key === 'telegramId' && row.value"
              class="flex items-center gap-1"
            >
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
            <span v-else>
              {{ row.value ?? t('CONVERSATION.SUBSCRIPTION_KEY.NO_DATA') }}
            </span>
          </dd>
        </template>
      </dl>
    </details>
  </div>
</template>
