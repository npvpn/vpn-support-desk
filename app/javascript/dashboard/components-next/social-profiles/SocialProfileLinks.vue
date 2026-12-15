<script setup>
import { computed } from 'vue';
import { isSafeHttpLink } from 'shared/helpers/documentHelper';

import Icon from 'dashboard/components-next/icon/Icon.vue';
import {
  SOCIAL_NETWORKS,
  socialProfileHandle,
  socialProfileUrl,
} from './socialProfiles';

const props = defineProps({
  profiles: { type: Object, default: () => ({}) },
  showTelegramUsername: { type: Boolean, default: false },
});

const links = computed(() =>
  Object.entries(props.profiles)
    .map(([network, value]) => {
      const showUsername = network === 'telegram' && props.showTelegramUsername;
      const handle = showUsername
        ? socialProfileHandle(network, value)
            .split(/[?#]/, 1)[0]
            .replace(/^@|\/$/g, '')
        : '';
      const username = /^(?=.*[a-z])[a-z0-9_]+$/i.test(handle) ? handle : '';
      return {
        network,
        url: showUsername
          ? socialProfileUrl(network, username)
          : socialProfileUrl(network, value),
        icon: SOCIAL_NETWORKS[network]?.icon || 'i-lucide-link',
        username,
      };
    })
    .filter(({ url }) => isSafeHttpLink(url))
);
</script>

<!-- eslint-disable-next-line vue/no-root-v-if -->
<template>
  <div v-if="links.length" class="flex flex-wrap items-center gap-3">
    <a
      v-for="link in links"
      :key="link.network"
      v-tooltip.top="link.url"
      :href="link.url"
      target="_blank"
      rel="noopener noreferrer nofollow"
      class="inline-flex min-w-0 items-center gap-1.5 text-n-slate-10 hover:text-n-slate-12"
    >
      <Icon :icon="link.icon" class="block size-4 shrink-0" />
      <span
        v-if="link.username"
        class="relative -top-px break-all text-sm leading-4 hover:underline"
      >
        {{ `@${link.username}` }}
      </span>
    </a>
  </div>
</template>
