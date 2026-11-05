import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../config/app_config.dart';
import '../storage/secure_token_storage.dart';
import '../storage/session_expired.dart';

final apiClientProvider = Provider<Dio>((ref) {
  final storage = ref.watch(secureTokenStorageProvider);
  final baseOptions = BaseOptions(
    baseUrl: AppConfig.apiBaseUrl,
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 20),
    contentType: Headers.jsonContentType,
    responseType: ResponseType.json,
  );
  final dio = Dio(baseOptions);
  final refreshDio = Dio(baseOptions);

  dio.interceptors.add(
    QueuedInterceptorsWrapper(
      onRequest: (options, handler) async {
        final accessToken = await storage.readAccessToken();
        if (accessToken != null) {
          options.headers['Authorization'] = 'Bearer $accessToken';
          options.extra['ethiofinAccessToken'] = accessToken;
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        final options = error.requestOptions;
        final isAuthEndpoint = options.path.endsWith('/auth/login') ||
            options.path.endsWith('/auth/register') ||
            options.path.endsWith('/auth/refresh') ||
            options.path.endsWith('/auth/logout');
        if (error.response?.statusCode != 401 ||
            options.extra['ethiofinAuthRetry'] == true ||
            isAuthEndpoint) {
          handler.next(error);
          return;
        }

        final currentAccessToken = await storage.readAccessToken();
        final requestAccessToken = options.extra['ethiofinAccessToken'];
        if (currentAccessToken != null &&
            currentAccessToken != requestAccessToken) {
          options.headers['Authorization'] = 'Bearer $currentAccessToken';
          options.extra['ethiofinAuthRetry'] = true;
          try {
            handler.resolve(await dio.fetch<dynamic>(options));
          } on DioException catch (retryError) {
            handler.next(retryError);
          }
          return;
        }

        final refreshToken = await storage.readRefreshToken();
        if (refreshToken == null) {
          await storage.clear();
          ref.read(sessionExpiredProvider.notifier).state = true;
          handler.next(error);
          return;
        }

        try {
          final response = await refreshDio.post<Map<String, dynamic>>(
            '/auth/refresh',
            data: {'refreshToken': refreshToken},
          );
          final data = response.data!;
          final newAccessToken = data['accessToken'] as String;
          final newRefreshToken = data['refreshToken'] as String;
          await storage.saveTokens(
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
          );
          options.headers['Authorization'] = 'Bearer $newAccessToken';
          options.extra['ethiofinAccessToken'] = newAccessToken;
          options.extra['ethiofinAuthRetry'] = true;
        } on Object {
          await storage.clear();
          ref.read(sessionExpiredProvider.notifier).state = true;
          handler.next(error);
          return;
        }

        try {
          handler.resolve(await dio.fetch<dynamic>(options));
        } on DioException catch (retryError) {
          handler.next(retryError);
        }
      },
    ),
  );

  return dio;
});
