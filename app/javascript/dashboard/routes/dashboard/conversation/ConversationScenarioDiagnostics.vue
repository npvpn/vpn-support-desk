<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ConversationApi from 'dashboard/api/inbox/conversation';
import { useAbortableRequest } from 'dashboard/composables/useAbortableRequest';
import { useAlert } from 'dashboard/composables';
import { conversationUrl, frontendURL } from 'dashboard/helper/URLHelper';
import { copyTextToClipboard } from 'shared/helpers/clipboard';

const props = defineProps({
  accountId: { type: [Number, String], required: true },
  conversationId: { type: [Number, String], required: true },
  messageId: { type: Number, default: null },
  refreshRevision: { type: Number, default: 0 },
});

defineEmits(['showRecent']);

const prefix = 'CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS';
const { t, te, locale } = useI18n();
const { run, isPending } = useAbortableRequest();
const messages = ref([]);
const hasError = ref(false);
const dateFormatter = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      dateStyle: 'short',
      timeStyle: 'short',
    })
);
const percentFormatter = computed(
  () =>
    new Intl.NumberFormat(locale.value, {
      style: 'percent',
      maximumFractionDigits: 2,
    })
);

const translated = (group, value) => {
  const key = `${prefix}.${group}.${value}`;
  if (te(key) || te(key, 'en')) return t(key);
  return t(`${prefix}.${group}.UNKNOWN`);
};

const formatTime = timestamp => dateFormatter.value.format(new Date(timestamp));
const formatPercent = value => percentFormatter.value.format(value);
const hasPartialReply = message =>
  message.status === 'sent' &&
  ['reply_partially_sent', 'processing_failed_after_reply'].includes(
    message.reason
  );

watch(
  [
    () => props.conversationId,
    () => props.messageId,
    () => props.refreshRevision,
  ],
  async ([conversationId, messageId], previous) => {
    if (conversationId !== previous?.[0] || messageId !== previous?.[1]) {
      messages.value = [];
    }
    hasError.value = false;

    try {
      await run(async signal => {
        const { data } = await ConversationApi.getScenarioDiagnostics(
          conversationId,
          { messageId, signal }
        );
        if (!signal.aborted) messages.value = data.messages;
      });
    } catch {
      hasError.value = true;
    }
  },
  { immediate: true }
);

const copyMessageLink = async messageId => {
  const path = conversationUrl({
    accountId: props.accountId,
    id: props.conversationId,
  });
  const url = new URL(frontendURL(path, { messageId }), window.location.origin);
  try {
    await copyTextToClipboard(url.href);
    useAlert(t('CONVERSATION.CONTEXT_MENU.LINK_COPIED'));
  } catch {
    useAlert(t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.COPY_FAILED'));
  }
};
</script>

<template>
  <div
    class="space-y-2 border-t border-n-weak px-4 py-3 text-sm text-n-slate-11"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-1">
      <h6 class="m-0 text-sm font-medium text-n-slate-12">
        {{
          messageId
            ? $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.MESSAGE', {
                id: messageId,
              })
            : $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.RECENT')
        }}
      </h6>
      <button
        v-if="messageId"
        type="button"
        class="text-xs text-n-blue-11 hover:underline"
        @click="$emit('showRecent')"
      >
        {{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.SHOW_RECENT') }}
      </button>
    </div>

    <p v-if="isPending" role="status">
      {{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.LOADING') }}
    </p>
    <p v-else-if="hasError" role="status">
      {{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.ERROR') }}
    </p>
    <p v-else-if="!messages.length" role="status">
      {{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.EMPTY') }}
    </p>
    <ul v-if="!hasError && messages.length" class="m-0 list-none space-y-1">
      <li v-for="message in messages" :key="message.message_id">
        <details
          :open="messageId === message.message_id"
          class="rounded-md border border-n-weak px-2 py-1"
        >
          <summary class="cursor-pointer text-n-slate-12">
            {{
              hasPartialReply(message)
                ? translated('REASONS', message.reason)
                : translated('STATUSES', message.status)
            }}
            <span class="text-xs text-n-slate-11">
              {{
                $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.SUMMARY_META', {
                  id: message.message_id,
                  time: formatTime(message.processed_at),
                })
              }}
            </span>
          </summary>
          <div class="space-y-1 pt-2">
            <p v-if="message.reason && !hasPartialReply(message)" class="m-0">
              {{ translated('REASONS', message.reason) }}
            </p>
            <dl
              class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs"
            >
              <dt>{{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.STAGE') }}</dt>
              <dd class="break-words">
                {{ translated('STAGES', message.stage) }}
              </dd>
              <template v-if="message.label && message.label !== 'none'">
                <dt>
                  {{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.LABEL') }}
                </dt>
                <dd class="break-words">{{ message.label }}</dd>
              </template>
              <template v-if="message.confidence != null">
                <dt>
                  {{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.CONFIDENCE') }}
                </dt>
                <dd>{{ formatPercent(message.confidence) }}</dd>
              </template>
              <template v-if="message.threshold != null">
                <dt>
                  {{ $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.THRESHOLD') }}
                </dt>
                <dd>{{ formatPercent(message.threshold) }}</dd>
              </template>
              <template v-if="message.scenario_id">
                <dt>{{ $t('CONVERSATION_SIDEBAR.AI_BOT.SCENARIO') }}</dt>
                <dd class="break-words">
                  {{ message.scenario_title || message.scenario_id }}
                  <span v-if="message.scenario_version">
                    {{
                      $t('CONVERSATION_SIDEBAR.AI_BOT.VERSION', {
                        version: message.scenario_version,
                      })
                    }}
                  </span>
                  <span v-else-if="message.version_id">
                    {{
                      $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.VERSION_ID', {
                        id: message.version_id,
                      })
                    }}
                  </span>
                </dd>
              </template>
              <template v-if="message.http_status != null">
                <dt>
                  {{
                    $t('CONVERSATION_SIDEBAR.AI_BOT.DIAGNOSTICS.HTTP_STATUS')
                  }}
                </dt>
                <dd>{{ message.http_status }}</dd>
              </template>
            </dl>
            <button
              type="button"
              class="text-xs text-n-blue-11 hover:underline"
              @click="copyMessageLink(message.message_id)"
            >
              {{ $t('CONVERSATION.CONTEXT_MENU.COPY_PERMALINK') }}
            </button>
          </div>
        </details>
      </li>
    </ul>
  </div>
</template>
