<script setup>
import { computed, watch, onMounted, ref } from 'vue';
import {
  useMapGetter,
  useFunctionGetter,
  useStore,
} from 'dashboard/composables/store';
import { useAccount } from 'dashboard/composables/useAccount';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { FEATURE_FLAGS } from 'dashboard/featureFlags';
import {
  findNpvpnSidebarApp,
  NPVPN_PROFILE_ATTRIBUTE_KEYS,
} from 'dashboard/helper/npvpnSidebar';

import AccordionItem from 'dashboard/components/Accordion/AccordionItem.vue';
import DashboardAppFrame from 'dashboard/components/widgets/DashboardApp/Frame.vue';
import ContactConversationHistory from './ContactConversationHistory.vue';
import ConversationScenarioRun from './ConversationScenarioRun.vue';
import ConversationAction from './ConversationAction.vue';
import ConversationParticipant from './ConversationParticipant.vue';
import ContactInfo from './contact/ContactInfo.vue';
import ContactNotes from './contact/ContactNotes.vue';
import ConversationInfo from './ConversationInfo.vue';
import CustomAttributes from './customAttributes/CustomAttributes.vue';
import SharedFiles from './SharedFiles.vue';
import SubscriptionKey from './SubscriptionKey.vue';
import Draggable from 'vuedraggable';
import MacrosList from './Macros/List.vue';
import ShopifyOrdersList from 'dashboard/components/widgets/conversation/ShopifyOrdersList.vue';
import SidebarActionsHeader from 'dashboard/components-next/SidebarActionsHeader.vue';
import LinearIssuesList from 'dashboard/components/widgets/conversation/linear/IssuesList.vue';
import LinearSetupCTA from 'dashboard/components/widgets/conversation/linear/LinearSetupCTA.vue';
import StripeCustomer from 'dashboard/components/widgets/conversation/StripeCustomer.vue';

const props = defineProps({
  conversationId: {
    type: [Number, String],
    required: true,
  },
  inboxId: {
    type: Number,
    default: undefined,
  },
});

const {
  uiSettings,
  updateUISettings,
  isContactSidebarItemOpen,
  conversationSidebarItemsOrder,
  toggleSidebarUIState,
  isOnExpandedLayout,
} = useUISettings();

const dragging = ref(false);
const conversationSidebarItems = ref([]);
const keyRevision = ref(0);

const shopifyIntegration = useFunctionGetter(
  'integrations/getIntegration',
  'shopify'
);

const isShopifyFeatureEnabled = computed(
  () => shopifyIntegration.value.enabled
);

const { accountId, isCloudFeatureEnabled } = useAccount();

const isLinearFeatureEnabled = computed(() =>
  isCloudFeatureEnabled(FEATURE_FLAGS.LINEAR)
);

const linearIntegration = useFunctionGetter(
  'integrations/getIntegration',
  'linear'
);

const isLinearClientIdConfigured = computed(() => {
  return !!linearIntegration.value?.id;
});

const isLinearConnected = computed(
  () => linearIntegration.value?.enabled || false
);

const store = useStore();
const stripeIntegration = useFunctionGetter(
  'integrations/getIntegration',
  'stripe'
);
const currentChat = useMapGetter('getSelectedChat');
const scenarioActivityRevision = computed(() => {
  const { messages, status } = currentChat.value;
  return [messages?.at(-1)?.id, status].join(':');
});
const conversationId = computed(() => props.conversationId);
const conversationMetadataGetter = useMapGetter(
  'conversationMetadata/getConversationMetadata'
);
const currentConversationMetaData = computed(() =>
  conversationMetadataGetter.value(conversationId.value)
);
const conversationAdditionalAttributes = computed(
  () => currentConversationMetaData.value.additional_attributes || {}
);

const channelType = computed(() => currentChat.value.meta?.channel);

const contactGetter = useMapGetter('contacts/getContact');
const contactId = computed(() => currentChat.value.meta?.sender?.id);
const contact = computed(() => contactGetter.value(contactId.value));
const contactAdditionalAttributes = computed(
  () => contact.value.additional_attributes || {}
);

const dashboardApps = useMapGetter('dashboardApps/getRecords');
const npvpnSidebarApp = computed(() =>
  findNpvpnSidebarApp(dashboardApps.value)
);
const sidebarContext = computed(() =>
  [accountId.value, conversationId.value, props.inboxId, contactId.value].join(
    ':'
  )
);
const receivedSubscription = ref(null);
const subscriptionDetails = computed(() => {
  if (!npvpnSidebarApp.value) return null;
  const attributes = contact.value.custom_attributes;
  const profile =
    receivedSubscription.value?.context === sidebarContext.value
      ? receivedSubscription.value.details
      : null;
  return {
    ...(profile ?? attributes),
    tg_user_id:
      profile?.tg_user_id ??
      (contactAdditionalAttributes.value.social_telegram_user_id ||
        attributes?.tg_user_id),
  };
});

const updateSubscriptionDetails = details => {
  receivedSubscription.value = { context: sidebarContext.value, details };
};
const contactAttributeDefinitions = useFunctionGetter(
  'attributes/getAttributesByModel',
  'contact_attribute'
);
const conversationAttributeDefinitions = useFunctionGetter(
  'attributes/getAttributesByModel',
  'conversation_attribute'
);
const excludedContactKeys = computed(() =>
  npvpnSidebarApp.value ? NPVPN_PROFILE_ATTRIBUTE_KEYS : []
);
const showContactAttributes = computed(
  () =>
    !npvpnSidebarApp.value ||
    contactAttributeDefinitions.value.some(
      attribute => !excludedContactKeys.value.includes(attribute.attribute_key)
    )
);
const showConversationInfo = computed(() => {
  const {
    referer,
    initiated_at: initiatedAt,
    browser,
    browser_language: browserLanguage,
  } = conversationAdditionalAttributes.value;
  return (
    !npvpnSidebarApp.value ||
    conversationAttributeDefinitions.value.length > 0 ||
    Boolean(
      referer ||
        initiatedAt?.timestamp ||
        browser ||
        browserLanguage ||
        contactAdditionalAttributes.value.created_at_ip
    )
  );
});

const appliedContactFilter = useMapGetter('getAppliedContactFilter');

const isListScopedToContact = computed(
  () =>
    !isOnExpandedLayout.value &&
    appliedContactFilter.value?.id === contactId.value
);

const getContactDetails = () => {
  if (contactId.value) {
    store.dispatch('contacts/show', { id: contactId.value });
  }
};

watch(contactId, (newContactId, prevContactId) => {
  if (newContactId && newContactId !== prevContactId) {
    getContactDetails();
  }
});

const onDragEnd = () => {
  dragging.value = false;
  updateUISettings({
    conversation_sidebar_items_order: conversationSidebarItems.value,
  });
};

const closeContactPanel = () => {
  updateUISettings({
    is_contact_sidebar_open: false,
    is_copilot_panel_open: false,
  });
};

onMounted(() => {
  conversationSidebarItems.value = conversationSidebarItemsOrder.value;
  getContactDetails();
  store.dispatch('attributes/get', 0);
  store.dispatch('integrations/get');
});
</script>

<template>
  <div class="w-full">
    <SidebarActionsHeader
      :title="$t('CONVERSATION.SIDEBAR.CONTACT')"
      @close="closeContactPanel"
    />
    <div class="px-2 pt-2 pb-3">
      <ContactInfo
        :contact="contact"
        :channel-type="channelType"
        :hide-phone-and-company="!!npvpnSidebarApp"
      />
    </div>
    <SubscriptionKey
      v-if="uiSettings.is_contact_sidebar_open && contactId"
      :key="sidebarContext"
      :conversation-id="conversationId"
      :refresh-revision="keyRevision"
      :details="subscriptionDetails"
    />
    <DashboardAppFrame
      v-if="npvpnSidebarApp && uiSettings.is_contact_sidebar_open && contact.id"
      :key="`${sidebarContext}:${npvpnSidebarApp.id}:diagnostics`"
      :config="npvpnSidebarApp.content"
      :frame-title="npvpnSidebarApp.title"
      :current-chat="currentChat"
      :position="-1"
      sidebar-group="diagnostics"
      fit-content
      is-visible
      @subscription-changed="keyRevision += 1"
      @subscription-profile="updateSubscriptionDetails"
    />
    <ConversationScenarioRun
      v-if="npvpnSidebarApp && contact.id && uiSettings.is_contact_sidebar_open"
      :key="sidebarContext"
      :account-id="accountId"
      :conversation-id="conversationId"
      :dashboard-url="npvpnSidebarApp.content[0].url"
      :activity-revision="scenarioActivityRevision"
    />
    <DashboardAppFrame
      v-if="npvpnSidebarApp && uiSettings.is_contact_sidebar_open && contact.id"
      :key="`${sidebarContext}:${npvpnSidebarApp.id}:additional`"
      :config="npvpnSidebarApp.content"
      :frame-title="npvpnSidebarApp.title"
      :current-chat="currentChat"
      :position="-2"
      sidebar-group="additional"
      fit-content
      is-visible
      @subscription-changed="keyRevision += 1"
      @subscription-profile="updateSubscriptionDetails"
    />
    <div
      v-if="npvpnSidebarApp && contact.id && !isListScopedToContact"
      class="px-2 pb-2"
    >
      <ContactConversationHistory
        icon="i-lucide-messages-square"
        :contact-id="contact.id"
        :conversation-id="conversationId"
      />
    </div>
    <div class="px-2 pb-8 list-group">
      <Draggable
        :list="conversationSidebarItems"
        animation="200"
        ghost-class="ghost"
        handle=".drag-handle"
        item-key="name"
        class="flex flex-col gap-2"
        @start="dragging = true"
        @end="onDragEnd"
      >
        <template #item="{ element }">
          <div
            v-if="element.name === 'conversation_actions'"
            class="conversation--actions"
          >
            <AccordionItem
              chevron
              :heading-icon="npvpnSidebarApp ? 'i-lucide-list-checks' : ''"
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONVERSATION_ACTIONS')"
              :is-open="isContactSidebarItemOpen('is_conv_actions_open')"
              @toggle="
                value => toggleSidebarUIState('is_conv_actions_open', value)
              "
            >
              <ConversationAction
                :conversation-id="conversationId"
                :inbox-id="inboxId"
                :hide-team-assignment="!!npvpnSidebarApp"
              />
            </AccordionItem>
          </div>
          <div
            v-else-if="element.name === 'conversation_participants'"
            class="conversation--actions"
          >
            <ConversationParticipant
              v-if="npvpnSidebarApp"
              :conversation-id="conversationId"
              join-only
            />
            <AccordionItem
              v-else
              chevron
              :title="$t('CONVERSATION_PARTICIPANTS.SIDEBAR_TITLE')"
              :is-open="isContactSidebarItemOpen('is_conv_participants_open')"
              @toggle="
                value =>
                  toggleSidebarUIState('is_conv_participants_open', value)
              "
            >
              <ConversationParticipant
                :conversation-id="conversationId"
                :inbox-id="inboxId"
              />
            </AccordionItem>
          </div>
          <div
            v-else-if="
              element.name === 'conversation_info' && showConversationInfo
            "
          >
            <AccordionItem
              chevron
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONVERSATION_INFO')"
              :is-open="isContactSidebarItemOpen('is_conv_details_open')"
              compact
              @toggle="
                value => toggleSidebarUIState('is_conv_details_open', value)
              "
            >
              <ConversationInfo
                :conversation-attributes="conversationAdditionalAttributes"
                :contact-attributes="contactAdditionalAttributes"
              />
            </AccordionItem>
          </div>
          <div
            v-else-if="
              element.name === 'contact_attributes' && showContactAttributes
            "
          >
            <AccordionItem
              chevron
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONTACT_ATTRIBUTES')"
              :is-open="isContactSidebarItemOpen('is_contact_attributes_open')"
              compact
              @toggle="
                value =>
                  toggleSidebarUIState('is_contact_attributes_open', value)
              "
            >
              <CustomAttributes
                attribute-type="contact_attribute"
                attribute-from="conversation_contact_panel"
                :contact-id="contact.id"
                :excluded-keys="excludedContactKeys"
              />
            </AccordionItem>
          </div>
          <ContactConversationHistory
            v-else-if="
              element.name === 'previous_conversation' &&
              !npvpnSidebarApp &&
              !isListScopedToContact &&
              contact.id
            "
            :contact-id="contact.id"
            :conversation-id="conversationId"
          />
          <woot-feature-toggle
            v-else-if="element.name === 'macros' && !npvpnSidebarApp"
            feature-key="macros"
          >
            <AccordionItem
              chevron
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.MACROS')"
              :is-open="isContactSidebarItemOpen('is_macro_open')"
              compact
              @toggle="value => toggleSidebarUIState('is_macro_open', value)"
            >
              <MacrosList :conversation-id="conversationId" />
            </AccordionItem>
          </woot-feature-toggle>
          <div
            v-else-if="
              element.name === 'linear_issues' &&
              isLinearFeatureEnabled &&
              isLinearClientIdConfigured
            "
          >
            <AccordionItem
              chevron
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.LINEAR_ISSUES')"
              :is-open="isContactSidebarItemOpen('is_linear_issues_open')"
              compact
              @toggle="
                value => toggleSidebarUIState('is_linear_issues_open', value)
              "
            >
              <LinearSetupCTA v-if="!isLinearConnected" />
              <LinearIssuesList v-else :conversation-id="conversationId" />
            </AccordionItem>
          </div>
          <div
            v-else-if="
              element.name === 'shopify_orders' && isShopifyFeatureEnabled
            "
          >
            <AccordionItem
              chevron
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.SHOPIFY_ORDERS')"
              :is-open="isContactSidebarItemOpen('is_shopify_orders_open')"
              compact
              @toggle="
                value => toggleSidebarUIState('is_shopify_orders_open', value)
              "
            >
              <ShopifyOrdersList :contact-id="contactId" />
            </AccordionItem>
          </div>
          <div
            v-else-if="
              element.name === 'stripe_customer' &&
              isCloudFeatureEnabled(FEATURE_FLAGS.STRIPE) &&
              stripeIntegration.enabled
            "
          >
            <AccordionItem
              chevron
              :title="$t('STRIPE_INTEGRATION.TITLE')"
              :is-open="isContactSidebarItemOpen('is_stripe_customer_open')"
              compact
              @toggle="
                value => toggleSidebarUIState('is_stripe_customer_open', value)
              "
            >
              <StripeCustomer
                v-if="isContactSidebarItemOpen('is_stripe_customer_open')"
                :conversation-id="conversationId"
                :contact-email="contact.email"
              />
            </AccordionItem>
          </div>
          <div v-else-if="element.name === 'contact_notes'">
            <AccordionItem
              chevron
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONTACT_NOTES')"
              :is-open="isContactSidebarItemOpen('is_contact_notes_open')"
              compact
              @toggle="
                value => toggleSidebarUIState('is_contact_notes_open', value)
              "
            >
              <ContactNotes :contact-id="contactId" />
            </AccordionItem>
          </div>
          <div v-else-if="element.name === 'shared_files'">
            <AccordionItem
              chevron
              :title="$t('CONVERSATION_SIDEBAR.ACCORDION.SHARED_FILES')"
              :is-open="isContactSidebarItemOpen('is_shared_files_open')"
              compact
              @toggle="
                value => toggleSidebarUIState('is_shared_files_open', value)
              "
            >
              <SharedFiles />
            </AccordionItem>
          </div>
        </template>
      </Draggable>
    </div>
  </div>
</template>

<style lang="scss" scoped>
:deep(.contact--profile) {
  @apply pb-3 border-b border-solid border-n-weak;
}
</style>
