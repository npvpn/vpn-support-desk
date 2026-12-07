<script setup>
import { computed, ref, watch, onMounted } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useStore, useMapGetter } from 'dashboard/composables/store';
import { conversationUrl, frontendURL } from 'dashboard/helper/URLHelper';
import { getLastMessage } from 'dashboard/helper/conversationHelper';
import MessagePreview from 'dashboard/components/widgets/conversation/MessagePreview.vue';
import ContextMenu from 'dashboard/components/ui/ContextMenu.vue';
import ConversationContextMenu from 'dashboard/components/widgets/conversation/contextMenu/Index.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

const props = defineProps({
  contactId: { type: [String, Number], required: true },
  conversationId: { type: [String, Number], required: true },
});

const store = useStore();
const route = useRoute();
const { locale, t } = useI18n();
const uiFlags = useMapGetter('contactConversations/getUIFlags');
const inboxGetter = useMapGetter('inboxes/getInbox');
const contactConversationGetter = useMapGetter(
  'contactConversations/getContactConversation'
);

const dateFormatter = computed(
  () =>
    new Intl.DateTimeFormat(locale.value.replace(/_/g, '-'), {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
);

const statusLabels = computed(() => ({
  open: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.open.TEXT'),
  pending: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.pending.TEXT'),
  resolved: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.resolved.TEXT'),
  snoozed: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.snoozed.TEXT'),
}));

const statusColors = {
  open: 'bg-n-blue-3 text-n-blue-11',
  pending: 'bg-n-amber-3 text-n-amber-11',
  resolved: 'bg-n-teal-3 text-n-teal-11',
};

const historyPath = conversationId =>
  frontendURL(
    conversationUrl({ accountId: route.params.accountId, id: conversationId })
  );

const previousConversations = computed(() =>
  contactConversationGetter
    .value(props.contactId)
    .filter(conversation => conversation.id !== Number(props.conversationId))
    .map(conversation => {
      const {
        id,
        status,
        created_at: createdAt,
        inbox_id: inboxId,
      } = conversation;
      const date = createdAt ? new Date(createdAt * 1000) : null;
      const waitingForReply =
        status === 'snoozed' && !conversation.snoozed_until;
      return {
        conversation,
        path: historyPath(id),
        source:
          inboxGetter.value(inboxId)?.name ||
          t('CONVERSATION_SIDEBAR.HISTORY.SOURCE_FALLBACK', { id: inboxId }),
        datetime: date?.toISOString(),
        dateLabel: date ? dateFormatter.value.format(date) : '',
        statusLabel: waitingForReply
          ? t('CONVERSATION.HEADER.WAIT_FOR_REPLY')
          : statusLabels.value[status] ||
            t('CONVERSATION_SIDEBAR.HISTORY.UNKNOWN_STATUS'),
        statusColor: statusColors[status] || 'bg-n-alpha-2 text-n-slate-11',
        lastMessage: getLastMessage(conversation),
      };
    })
);

const activeContextChat = ref(null);
const showContextMenu = ref(false);
const contextMenu = ref({ x: null, y: null });

const conversationPath = computed(() => {
  if (!activeContextChat.value) return '';
  return historyPath(activeContextChat.value.id);
});

const openContextMenu = (conversation, e) => {
  e.preventDefault();
  activeContextChat.value = conversation;
  contextMenu.value.x = e.pageX || e.clientX;
  contextMenu.value.y = e.pageY || e.clientY;
  showContextMenu.value = true;
};

const closeContextMenu = () => {
  showContextMenu.value = false;
  contextMenu.value.x = null;
  contextMenu.value.y = null;
  activeContextChat.value = null;
};

watch(
  () => props.contactId,
  (newId, oldId) => {
    if (newId && newId !== oldId) {
      showContextMenu.value = false;
      activeContextChat.value = null;
      store.dispatch('contactConversations/get', newId);
    }
  }
);

onMounted(() => {
  store.dispatch('contactConversations/get', props.contactId);
});
</script>

<template>
  <div v-if="!uiFlags.isFetching" class="">
    <div v-if="!previousConversations.length" class="no-label-message px-4 p-3">
      <span>
        {{ $t('CONTACT_PANEL.CONVERSATIONS.NO_RECORDS_FOUND') }}
      </span>
    </div>
    <ul v-else class="m-0 list-none divide-y divide-n-weak px-2 pb-2">
      <li v-for="item in previousConversations" :key="item.conversation.id">
        <RouterLink
          :to="item.path"
          class="flex items-start gap-2 rounded-md p-2 text-n-slate-12 hover:bg-n-alpha-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-blue-9"
          @contextmenu="openContextMenu(item.conversation, $event)"
        >
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span class="text-sm font-medium">{{
                `#${item.conversation.id}`
              }}</span>
              <time
                v-if="item.datetime"
                :datetime="item.datetime"
                class="text-xs text-n-slate-11"
              >
                {{ item.dateLabel }}
              </time>
            </div>
            <p
              class="m-0 truncate text-xs leading-5 text-n-slate-11"
              :title="item.source"
            >
              {{ item.source }}
            </p>
            <MessagePreview
              v-if="item.lastMessage"
              :message="item.lastMessage"
              class="text-xs text-n-slate-11"
            />
          </div>
          <span
            :class="item.statusColor"
            class="max-w-28 shrink-0 rounded-full px-2 py-0.5 text-center text-xs"
          >
            {{ item.statusLabel }}
          </span>
          <Icon
            icon="i-lucide-chevron-right"
            class="mt-1 size-4 shrink-0 text-n-slate-11 rtl:rotate-180"
            aria-hidden="true"
          />
        </RouterLink>
      </li>
    </ul>
    <ContextMenu
      v-if="showContextMenu && activeContextChat"
      :x="contextMenu.x"
      :y="contextMenu.y"
      @close="closeContextMenu"
    >
      <ConversationContextMenu
        :status="activeContextChat.status"
        :inbox-id="activeContextChat.inbox_id"
        :priority="activeContextChat.priority"
        :chat-id="activeContextChat.id"
        :has-unread-messages="activeContextChat.unread_count > 0"
        :conversation-labels="activeContextChat.labels"
        :conversation-url="conversationPath"
        :allowed-options="['open-new-tab', 'copy-link']"
        @close="closeContextMenu"
      />
    </ContextMenu>
  </div>
  <div v-else class="flex items-center justify-center py-5">
    <Spinner />
  </div>
</template>

<style lang="scss" scoped>
.no-label-message {
  @apply text-n-slate-11 mb-4;
}
</style>
