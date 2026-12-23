import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  RegisterRoleConfirm: { role: 'customer' | 'provider' };
  RegisterProvider: undefined;
  /**
   * Service Seeker (customer) self-registration. Unlike `RegisterProvider`
   * this flow signs the user in immediately on success — no admin
   * approval / pending-verification step.
   */
  RegisterCustomer: undefined;
  PendingVerification: { source: 'register' | 'login'; email?: string };
};

export type PartnersStackParamList = {
  HospitalClinicList: undefined;
};

export type MainTabParamList = {
  DashboardTab: undefined;
  PartnersTab: NavigatorScreenParams<PartnersStackParamList>;
  ProfileTab: undefined;
};

// Customer app
export type CustomerDashboardStackParamList = {
  DashboardHome: undefined;
  AboutUs: undefined;
  RateUs: undefined;
  Notifications: undefined;
};

export type CustomerBrowseStackParamList = {
  BrowsePackages:
    | { category?: 'health_care_service' | 'other_service' }
    | undefined;
  PackageDetail: { packageId: number };
  BookPackage: { packageId: number };
};

export type CustomerOrdersStackParamList = {
  MyOrders: undefined;
  OrderDetail: { requestId: number };
  ProviderProfile: {
    providerId: number;
    providerName?: string;
    serviceRequestId?: number;
    avatarUrl?: string | null;
  };
  // Dedicated review screen so the on-screen keyboard doesn't cover
  // the Comment field on Android (which is what the old inline
  // ReviewForm modal used to suffer from).
  WriteReview: { requestId: number; providerName?: string };
  Payment: { requestId: number };
  ServiceRecord: { requestId: number };
};

export type CustomerProfileStackParamList = {
  CustomerProfile: undefined;
  EditProfile: undefined;
  Settings: undefined;
  ChangePassword: undefined;
};

export type CustomerTabParamList = {
  DashboardTab: NavigatorScreenParams<CustomerDashboardStackParamList>;
  BrowseTab: NavigatorScreenParams<CustomerBrowseStackParamList>;
  OrdersTab: NavigatorScreenParams<CustomerOrdersStackParamList>;
  ProfileTab: NavigatorScreenParams<CustomerProfileStackParamList>;
};

// Provider app
export type ProviderTodayStackParamList = {
  Today: undefined;
  TaskDetail: { requestId: number };
  CompleteTask: { requestId: number };
  Notifications: undefined;
};

export type ProviderJobsStackParamList = {
  Jobs: undefined;
  TaskDetail: { requestId: number };
  CompleteTask: { requestId: number };
};

export type ProviderScheduleStackParamList = {
  Schedule: undefined;
  TaskDetail: { requestId: number };
  CompleteTask: { requestId: number };
  ProviderRecord: undefined;
  ProviderRecordDetail: { requestId: number };
};

export type ProviderProfileStackParamList = {
  ProviderProfile: undefined;
  Wallet: undefined;
  MyIdCard: undefined;
  EditProfile: undefined;
  PayoutAccounts: undefined;
  Settings: undefined;
  ChangePassword: undefined;
};

/**
 * Legacy alias kept so the old `MyTasksScreen` (if still referenced) doesn't
 * break — new code should use ProviderJobsStackParamList.
 */
export type ProviderTasksStackParamList = ProviderJobsStackParamList;

export type ProviderTabParamList = {
  TodayTab: NavigatorScreenParams<ProviderTodayStackParamList>;
  JobsTab: NavigatorScreenParams<ProviderJobsStackParamList>;
  ScheduleTab: NavigatorScreenParams<ProviderScheduleStackParamList>;
  ProfileTab: NavigatorScreenParams<ProviderProfileStackParamList>;
};

export type RootNavigatorParamList = {
  Auth: undefined;
  Main: undefined;
  Customer: undefined;
  Provider: undefined;
};
