<script setup>
import AccordionItem from 'dashboard/components/Accordion/AccordionItem.vue';
import { useUISettings } from 'dashboard/composables/useUISettings';
import ContactConversations from './ContactConversations.vue';

defineProps({
  contactId: { type: [Number, String], required: true },
  conversationId: { type: [Number, String], required: true },
  icon: { type: String, default: '' },
});

const { isContactSidebarItemOpen, toggleSidebarUIState } = useUISettings();
</script>

<template>
  <AccordionItem
    chevron
    compact
    :heading-icon="icon"
    :title="$t('CONVERSATION_SIDEBAR.ACCORDION.PREVIOUS_CONVERSATION')"
    :is-open="isContactSidebarItemOpen('is_previous_conv_open')"
    @toggle="value => toggleSidebarUIState('is_previous_conv_open', value)"
  >
    <ContactConversations
      :contact-id="contactId"
      :conversation-id="conversationId"
    />
  </AccordionItem>
</template>
