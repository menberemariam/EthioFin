import 'package:ethiofin/main.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('bottom navigation opens each primary destination',
      (tester) async {
    await tester.pumpWidget(const ProviderScope(child: EthioFinApp()));
    await tester.pumpAndSettle();

    expect(find.text('Overview'), findsWidgets);
    expect(find.text('No accounts yet'), findsOneWidget);

    await tester.tap(find.text('Accounts').last);
    await tester.pumpAndSettle();
    expect(find.text('No accounts to show'), findsOneWidget);

    await tester.tap(find.text('Ledger').last);
    await tester.pumpAndSettle();
    expect(find.text('No transactions yet'), findsOneWidget);

    await tester.tap(find.text('Credit').last);
    await tester.pumpAndSettle();
    expect(find.text('No credit records yet'), findsOneWidget);

    await tester.tap(find.text('Reports').last);
    await tester.pumpAndSettle();
    expect(find.text('Reports will appear here'), findsOneWidget);
  });
}
