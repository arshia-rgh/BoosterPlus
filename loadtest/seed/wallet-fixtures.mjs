// Dedicated native-wallet fixtures. Never inserts ledger or earnings rows.
export async function createWalletFixture(factory, name, customer, createIdentity) {
  const base = { customer: customer.identity.email, user_id: customer.identity.user_id };
  if (name === "lifecycle_wallet") {
    const staff = await createIdentity("admin");
    const wallet = await customer.call("GET", "/api/v1/wallet");
    const amount = wallet.settings.min_withdraw_minor;
    await factory.fundWallet(customer, amount);
    return { ...base, staff: staff.identity.email, staff_id: staff.identity.user_id, withdrawal_minor: amount };
  }
  if (name === "lifecycle_booster_pay") {
    const booster = await createIdentity("booster");
    const replacement = await createIdentity("booster");
    const completed = await factory.order(customer, booster, "completed");
    const active = await factory.order(customer, booster, "assigned");
    const unassigned = await factory.order(customer, replacement, "paid_unassigned");
    return {
      ...base,
      booster: booster.identity.email,
      booster_id: booster.identity.user_id,
      replacement: replacement.identity.email,
      replacement_id: replacement.identity.user_id,
      completed_id: completed.id,
      completed_earnings_id: completed.earnings_id,
      active_id: active.id,
      active_earnings_id: active.earnings_id,
      unassigned_id: unassigned.id,
    };
  }
  throw new Error("Unknown native wallet lifecycle fixture");
}
