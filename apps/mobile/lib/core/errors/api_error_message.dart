import 'package:dio/dio.dart';

String apiErrorMessage(Object error,
    {String fallback = 'Something went wrong. Please try again.'}) {
  if (error is DioException) {
    final data = error.response?.data;
    if (data is Map<String, dynamic>) {
      final message = data['message'];
      if (message is String && message.isNotEmpty) return message;
      if (message is List && message.isNotEmpty) {
        return message.map((item) => item.toString()).join('\n');
      }
    }
    if (error.response == null) {
      return 'Unable to reach EthioFin. Check your connection and try again.';
    }
  }
  return fallback;
}
