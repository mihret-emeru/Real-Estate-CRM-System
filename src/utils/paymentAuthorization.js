export function getPaymentRestriction(payment) {
  const expected = Number(payment.expectedAmount || 0);
  const paid = Number(payment.paidAmount || 0);
  const penaltyAmount =
    payment.penaltyStatus === "applied"
      ? Number(payment.penaltyAmount || 0)
      : 0;

  // Original balance + penalty - payments already received.
  const outstanding = Math.max(expected + penaltyAmount - paid, 0);

  const authorization = payment.paymentAuthorization || {};

  const authorizationActive =
    authorization.status === "approved" &&
    authorization.expiresAt &&
    new Date(authorization.expiresAt) > new Date();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(payment.dueDate);
  dueDate.setHours(0, 0, 0, 0);

  const daysOverdue = Math.max(
    0,
    Math.floor((today.getTime() - dueDate.getTime()) / 86400000),
  );

  const penaltyApplied = penaltyAmount > 0;

  if (payment.paymentStatus === "superseded") {
    return {
      restricted: true,
      canPay: false,
      daysOverdue,
      outstanding,
      penaltyAmount,
      penaltyApplied,
      authorizationActive: false,
    };
  }

  if (payment.paymentStatus === "paid" || outstanding <= 0) {
    return {
      restricted: false,
      canPay: false,
      daysOverdue,
      outstanding,
      penaltyAmount,
      penaltyApplied,
      authorizationActive: false,
    };
  }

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
