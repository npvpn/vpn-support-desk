<script setup>
import { computed, inject, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AccordionItem from 'dashboard/components/Accordion/AccordionItem.vue';
import ConversationApi from 'dashboard/api/inbox/conversation';
import Button from 'dashboard/components-next/button/Button.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import { useAbortableRequest } from 'dashboard/composables/useAbortableRequest';
import { SCENARIO_DIAGNOSTICS } from 'dashboard/helper/npvpnSidebar';
import ConversationScenarioDiagnostics from './ConversationScenarioDiagnostics.vue';

const props = defineProps({
  accountId: { type: [Number, String], required: true },
  conversationId: { type: [Number, String], required: true },
  dashboardUrl: { type: String, required: true },
  activityRevision: { type: String, default: '' },
});

const { t } = useI18n();
const { run, abort, isPending } = useAbortableRequest();
const isOpen = ref(false);
const block = ref(null);
const selectedMessageId = ref(null);
const diagnosticsRefresh = ref(0);
const diagnosticsContext = inject(SCENARIO_DIAGNOSTICS, null);

const toggle = () => {
  isOpen.value = !isOpen.value;
  if (!isOpen.value) selectedMessageId.value = null;
};
const details = ref(null);
const hasError = ref(false);
const refreshQueued = ref(false);

const statusLabel = computed(() => {
  const status = details.value?.status;
  const labels = {
    active: t('CONVERSATION_SIDEBAR.AI_BOT.ACTIVE'),
    resolved: t('CONVERSATION_SIDEBAR.AI_BOT.RESOLVED'),
    escalated: t('CONVERSATION_SIDEBAR.AI_BOT.ESCALATED'),
  };
  return labels[status] || '';
});

const editorUrl = computed(() => {
  const scenarioId = details.value?.scenario_id;
  if (!scenarioId) return '';
  const url = new URL('/editor/', new URL(props.dashboardUrl).origin);
  url.searchParams.set('scenario', scenarioId);
  return url.href;
});

const requestRefresh = () => {
  if (isOpen.value) {
    refreshQueued.value = true;
    diagnosticsRefresh.value += 1;
  }
};

watch([isOpen, () => props.conversationId], ([open, id], [, previousId]) => {
  if (id !== previousId) selectedMessageId.value = null;
  abort();
  details.value = null;
  hasError.value = false;
  refreshQueued.value = open;
});

watch(() => props.activityRevision, requestRefresh);

watch([refreshQueued, isPending], async ([queued, pending]) => {
  if (!queued || pending) return;

  refreshQueued.value = false;
  hasError.value = false;
  try {
    await run(async signal => {
      const { data } = await ConversationApi.getScenarioRun(
        props.conversationId,
        { signal }
      );
      if (!signal.aborted) details.value = data || null;
    });
  } catch {
    hasError.value = true;
  }
});

watch(
  [() => diagnosticsContext?.selection?.value, () => props.conversationId],
  async ([selection, conversationId]) => {
    if (
      !selection ||
      Number(selection.conversationId) !== Number(conversationId)
    ) {
      return;
    }
    selectedMessageId.value = selection.messageId;
    isOpen.value = true;
    diagnosticsRefresh.value += 1;
    diagnosticsContext.selection.value = null;
    await nextTick();
    block.value?.scrollIntoView?.({ block: 'nearest' });
  },
  { immediate: true }
);
</script>

<template>
  <div ref="block" class="px-2 pb-2">
    <AccordionItem
      chevron
      compact
      heading-icon="i-lucide-bot"
      :title="$t('CONVERSATION_SIDEBAR.AI_BOT.TITLE')"
      :is-open="isOpen"
      @toggle="toggle"
    >
      <div class="px-4 pb-3 text-sm text-n-slate-11">
        <div class="flex justify-end pb-1">
          <Button
            v-tooltip="$t('NETWORK.BUTTON.REFRESH')"
            :aria-label="$t('NETWORK.BUTTON.REFRESH')"
            type="button"
            icon="i-lucide-refresh-cw"
            variant="ghost"
            color="slate"
            size="xs"
            :disabled="isPending"
            @click="requestRefresh"
          />
        </div>
        <p v-if="isPending" role="status">
          {{ $t('CONVERSATION_SIDEBAR.AI_BOT.LOADING') }}
        </p>
        <p v-else-if="hasError" role="status">
          {{ $t('CONVERSATION_SIDEBAR.AI_BOT.ERROR') }}
        </p>
        <p v-else-if="!details">
          {{ $t('CONVERSATION_SIDEBAR.AI_BOT.EMPTY') }}
        </p>
        <template v-else>
          <dl
            class="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1"
          >
            <dt>{{ $t('CONVERSATION_SIDEBAR.AI_BOT.SCENARIO') }}</dt>
            <dd class="break-words text-n-slate-12">
              {{ details.title || details.scenario_id }}
              <span class="rounded-full bg-n-alpha-2 px-2 py-0.5 text-xs">
                {{
                  $t('CONVERSATION_SIDEBAR.AI_BOT.VERSION', {
                    version: details.version,
                  })
                }}
              </span>
            </dd>
            <dt>{{ $t('CONVERSATION_SIDEBAR.AI_BOT.NODE') }}</dt>
            <dd class="break-words text-n-slate-12">{{ details.node_id }}</dd>
            <dt>{{ $t('CONVERSATION_SIDEBAR.AI_BOT.STATUS') }}</dt>
            <dd>
              <span
                class="rounded-full px-2 py-0.5 text-xs"
                :class="{
                  'bg-n-amber-3 text-n-amber-11':
                    details.status === 'escalated',
                  'bg-n-blue-3 text-n-blue-11': details.status === 'active',
                  'bg-n-teal-3 text-n-teal-11': details.status === 'resolved',
                }"
              >
                {{ statusLabel }}
              </span>
            </dd>
            <template v-if="details.escalation_reason">
              <dt>{{ $t('CONVERSATION_SIDEBAR.AI_BOT.REASON') }}</dt>
              <dd class="break-words text-n-slate-12">
                {{ details.escalation_reason }}
              </dd>
            </template>
          </dl>
          <a
            v-if="editorUrl"
            :href="editorUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-2 inline-flex items-center gap-1 text-n-blue-11 hover:underline"
          >
            {{ $t('CONVERSATION_SIDEBAR.AI_BOT.OPEN_EDITOR') }}
            <Icon
              icon="i-lucide-external-link"
              class="size-4"
              aria-hidden="true"
            />
          </a>
        </template>
      </div>
      <ConversationScenarioDiagnostics
        :account-id="accountId"
        :conversation-id="conversationId"
        :message-id="selectedMessageId"
        :refresh-revision="diagnosticsRefresh"
        @show-recent="selectedMessageId = null"
      />
    </AccordionItem>
  </div>
</template>
