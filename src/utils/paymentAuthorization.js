export function getPaymentRestriction(payment) {
  const expected = Number(payment.expectedAmount || 0);
  const paid = Number(payment.paidAmount || 0);

  const outstanding = Math.max(expected - paid, 0);

  if (payment.paymentStatus === "paid" || outstanding <= 0) {
    return {
      restricted: false,
      canPay: false,
      daysOverdue: 0,
      outstanding,
      penaltyAmount: Number(payment.penaltyAmount || 0),
      authorizationActive: false,
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(payment.dueDate);
  dueDate.setHours(0, 0, 0, 0);

  const daysOverdue = Math.max(
    0,
    Math.floor((today.getTime() - dueDate.getTime()) / 86400000),
  );

  const penaltyAmount = Number(payment.penaltyAmount || 0);

  const penaltyApplied =
    payment.penaltyStatus === "applied" && penaltyAmount > 0;

  const authorization = payment.paymentAuthorization || {};

  const authorizationActive =
    authorization.status === "approved" &&
    authorization.expiresAt &&
    new Date(authorization.expiresAt) > new Date();

  // Before Day 10: payment is open.
  // Day 10–29: manager authorization is required.
  // Day 30 onward: payment reopens after penalty application.
  const penaltyPeriodReached = daysOverdue >= 30;

  const restricted =
    daysOverdue >= 10 && !(penaltyPeriodReached && penaltyApplied);

  return {
    restricted,
    canPay: !restricted || Boolean(authorizationActive),
    daysOverdue,
    outstanding,
    penaltyAmount,
    penaltyApplied,
    authorizationActive: Boolean(authorizationActive),
  };
}
