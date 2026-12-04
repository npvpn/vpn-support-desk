<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ConversationApi from 'dashboard/api/inbox/conversation';
import Button from 'dashboard/components-next/button/Button.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import { useAlert } from 'dashboard/composables';
import { useAbortableRequest } from 'dashboard/composables/useAbortableRequest';
import { copyTextToClipboard } from 'shared/helpers/clipboard';

const props = defineProps({
  conversationId: { type: [Number, String], required: true },
});

const { t } = useI18n();
const { run, isPending } = useAbortableRequest();
const keyUrl = ref('');
const hasError = ref(false);

watch(
  () => props.conversationId,
  async conversationId => {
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

const copyKey = async () => {
  try {
    await copyTextToClipboard(keyUrl.value);
    useAlert(t('CONVERSATION.SUBSCRIPTION_KEY.COPIED'));
  } catch {
    useAlert(t('CONVERSATION.SUBSCRIPTION_KEY.COPY_FAILED'));
  }
};
</script>

<template>
  <div class="contents">
    <div
      v-if="keyUrl || isPending || hasError"
      class="mx-2 mb-3 rounded-lg border border-n-weak p-3"
    >
      <h3 class="mb-2 text-sm font-medium text-n-slate-12">
        {{ t('CONVERSATION.SUBSCRIPTION_KEY.TITLE') }}
      </h3>
      <div
        v-if="keyUrl"
        class="flex items-start gap-1 rounded-md bg-n-alpha-2 p-1"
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
      <p v-else-if="isPending" role="status" class="text-sm text-n-slate-11">
        {{ t('CONVERSATION.SUBSCRIPTION_KEY.LOADING') }}
      </p>
      <p v-else class="text-sm text-n-slate-11">
        {{ t('CONVERSATION.SUBSCRIPTION_KEY.LOAD_FAILED') }}
      </p>
    </div>
  </div>
</template>
