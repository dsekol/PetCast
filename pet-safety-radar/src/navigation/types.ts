/**
 * Navigation type definitions.
 */

export type RootStackParamList = {
  Home: undefined;
  Alerts: undefined;
  Map: undefined;
  Settings: undefined;
  AlertDetail: { alertId: number };
};

export type TabParamList = {
  HomeTab: undefined;
  AlertsTab: undefined;
  MapTab: undefined;
  SettingsTab: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
