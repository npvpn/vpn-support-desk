<script>
import LoadingState from 'dashboard/components/widgets/LoadingState.vue';

const FETCH_INFO_MESSAGE = 'chatwoot-dashboard-app:fetch-info';
const APP_CONTEXT_EVENT = 'appContext';
const RESIZE_EVENT = 'npvpn-sidebar:resize';
const SUBSCRIPTION_CHANGED_EVENT = 'npvpn-sidebar:subscription-changed';
const SUBSCRIPTION_PROFILE_EVENT = 'npvpn-sidebar:subscription-profile';
const DARK_THEME = 'dark';
const LIGHT_THEME = 'light';

const getCurrentTheme = () =>
  document.body.classList.contains(DARK_THEME) ? DARK_THEME : LIGHT_THEME;

export default {
  components: {
    LoadingState,
  },
  props: {
    config: {
      type: Array,
      default: () => [],
    },
    currentChat: {
      type: Object,
      default: () => ({}),
    },
    isVisible: {
      type: Boolean,
      default: false,
    },
    position: {
      type: Number,
      required: true,
    },
    fitContent: {
      type: Boolean,
      default: false,
    },
    frameTitle: {
      type: String,
      default: '',
    },
    sidebarGroup: {
      type: String,
      default: '',
    },
  },
  emits: ['subscriptionChanged', 'subscriptionProfile'],
  data() {
    return {
      hasOpenedAtleastOnce: false,
      iframeLoading: true,
      currentTheme: getCurrentTheme(),
      themeObserver: null,
    };
  },
  computed: {
    dashboardAppContext() {
      return {
        conversation: this.currentChat,
        contact: this.contact,
        currentAgent: this.currentAgent,
        customAttributes: this.customAttributes,
        theme: this.currentTheme,
        layout: this.fitContent ? 'chatwoot-sidebar' : undefined,
        sidebarGroup: this.sidebarGroup || undefined,
      };
    },
    customAttributes() {
      return this.$store.getters['attributes/getAttributes'];
    },
    contactId() {
      return this.currentChat?.meta?.sender?.id;
    },
    contact() {
      return this.$store.getters['contacts/getContact'](this.contactId);
    },
    currentAgent() {
      const { id, name, email } = this.$store.getters.getCurrentUser;
      return { id, name, email };
    },
  },
  watch: {
    isVisible: {
      immediate: true,
      handler(isVisible) {
        if (isVisible) {
          const hasOpened = this.hasOpenedAtleastOnce;
          this.hasOpenedAtleastOnce = true;
          if (hasOpened) this.sendContextToFrames();
        }
      },
    },
    contact() {
      if (this.fitContent) this.sendContextToFrames();
    },
    customAttributes() {
      this.sendContextToFrames();
    },
  },
  mounted() {
    window.addEventListener('message', this.triggerEvent);
    this.themeObserver = new MutationObserver(this.onThemeChange);
    this.themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    });
  },
  unmounted() {
    window.removeEventListener('message', this.triggerEvent);
    this.themeObserver.disconnect();
  },
  methods: {
    triggerEvent(event) {
      if (!this.isVisible) return;
      const requestsContext = event.data === FETCH_INFO_MESSAGE;
      const requestsResize =
        this.fitContent && event.data?.type === RESIZE_EVENT;
      const subscriptionChanged =
        this.fitContent && event.data?.type === SUBSCRIPTION_CHANGED_EVENT;
      const receivedProfile =
        this.fitContent && event.data?.type === SUBSCRIPTION_PROFILE_EVENT;
      if (
        !requestsContext &&
        !requestsResize &&
        !subscriptionChanged &&
        !receivedProfile
      )
        return;

      const frameIndex = this.config.findIndex((_, index) => {
        const frameElement = document.getElementById(this.getFrameId(index));
        return frameElement?.contentWindow === event.source;
      });
      if (frameIndex < 0) return;
      if (this.fitContent && event.origin !== this.frameOrigin(frameIndex))
        return;

      if (requestsResize && Number.isFinite(event.data.height)) {
        const frame = document.getElementById(this.getFrameId(frameIndex));
        frame.height = Math.min(
          8192,
          Math.max(24, Math.ceil(event.data.height))
        );
      } else if (requestsContext) {
        this.sendContext(frameIndex);
      } else if (subscriptionChanged) {
        this.$emit('subscriptionChanged');
      } else if (receivedProfile && event.data.profile) {
        this.$emit('subscriptionProfile', event.data.profile);
      }
    },
    onThemeChange() {
      const theme = getCurrentTheme();
      if (theme === this.currentTheme) return;

      this.currentTheme = theme;
      this.sendContextToFrames();
    },
    getFrameId(index) {
      return `dashboard-app--frame-${this.position}-${index}`;
    },
    frameOrigin(index) {
      return new URL(this.config[index].url, window.location.href).origin;
    },
    sendContextToFrames() {
      if (!this.isVisible || this.iframeLoading) return;
      this.config.forEach((_, index) => this.sendContext(index));
    },
    sendContext(index) {
      // A possible alternative is to use ref instead of document.getElementById
      // However, when ref is used together with v-for, the ref you get will be
      // an array containing the child components mirroring the data source.
      const frameElement = document.getElementById(this.getFrameId(index));
      if (!frameElement) return;
      const eventData = {
        event: APP_CONTEXT_EVENT,
        data: this.dashboardAppContext,
      };
      const destination = this.fitContent ? this.frameOrigin(index) : '*';
      frameElement.contentWindow.postMessage(
        JSON.stringify(eventData),
        destination
      );
      this.iframeLoading = false;
    },
  },
};
</script>

<!-- eslint-disable-next-line vue/no-root-v-if -->
<template>
  <div v-if="hasOpenedAtleastOnce" :class="{ 'h-full': !fitContent }">
    <div
      v-for="(configItem, index) in config"
      :key="index"
      :class="{ 'h-full': !fitContent }"
    >
      <LoadingState
        v-if="iframeLoading"
        :message="$t('DASHBOARD_APPS.LOADING_MESSAGE')"
        class="dashboard-app_loading-container"
      />
      <iframe
        v-if="configItem.type === 'frame' && configItem.url"
        :id="getFrameId(index)"
        :src="configItem.url"
        :title="frameTitle"
        :height="fitContent ? 160 : undefined"
        :allow="fitContent ? 'clipboard-write' : undefined"
        class="block w-full border-0"
        :class="{ 'h-full': !fitContent }"
        @load="() => sendContext(index)"
      />
    </div>
  </div>
</template>

<style scoped>
.dashboard-app_loading-container {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  width: 100%;
}
</style>
