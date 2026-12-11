export const SCENARIO_DIAGNOSTICS = Symbol('scenarioDiagnostics');

export const NPVPN_PROFILE_ATTRIBUTE_KEYS = [
  'tg_user_id',
  'bot_name',
  'tariff',
  'sub_status',
  'date_end',
  'sub_created_at',
  'payments_count',
  'is_new',
  'is_paid',
  'sub_id',
  'card_linked',
  'card_number',
  'card_unlinked_at',
  'last_payment_at',
  'last_payment_provider',
  'last_payment_charge_id',
  'admin_user_url',
  'admin_subscription_url',
  'admin_subscription_edit_url',
  'admin_payments_url',
  'admin_panel_url',
  'other_bots_profiles',
];

const NPVPN_DASHBOARD_PATHS = [
  '/dashboard',
  '/dashboard/',
  '/dashboard/index.html',
];

export function findNpvpnSidebarApp(apps) {
  return apps.find(({ content }) => {
    if (content?.length !== 1 || content[0].type !== 'frame') return false;

    try {
      const { protocol, pathname, hash } = new URL(content[0].url);
      return (
        ['https:', 'http:'].includes(protocol) &&
        NPVPN_DASHBOARD_PATHS.includes(pathname) &&
        Boolean(new URLSearchParams(hash.slice(1)).get('k'))
      );
    } catch {
      return false;
    }
  });
}
