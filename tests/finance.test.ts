import test from "node:test";
import assert from "node:assert/strict";
import { balance, cents, shiftMonth } from "../lib/finance";

test("Real amounts keep centavos and reject malformed values", () => {
  for (const value of ["1.234,50", "1234,50", "1234.50"]) assert.equal(cents(value), 123450);
  assert.equal(cents("0,01"), 1);
  for (const value of ["-1", "4,444", "1e6", "", "10,00,0"]) assert.equal(cents(value), null);
});

test("Partial payments and year boundaries", () => {
  assert.deepEqual(balance([{ amount_cents: 55000, paid_cents: 1050 }, { amount_cents: 2000, paid_cents: 2000 }]),
    { total: 57000, paid: 3050, due: 53950 });
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
});
