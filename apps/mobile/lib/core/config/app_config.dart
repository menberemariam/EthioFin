class AppConfig {
  const AppConfig._();

  // Override per build with --dart-define=API_BASE_URL=... . Android emulator
  // uses 10.0.2.2 to reach a service running on the development host.
  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );
}
