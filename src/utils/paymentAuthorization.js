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

  const restricted = daysOverdue >= 10;

  const authorization = payment.paymentAuthorization || {};

  const authorizationActive =
    authorization.status === "approved" &&
    authorization.expiresAt &&
    new Date(authorization.expiresAt) > new Date();

  return {
    restricted,
    canPay: !restricted || Boolean(authorizationActive),
    daysOverdue,
    outstanding,
    authorizationActive: Boolean(authorizationActive),
  };
}
