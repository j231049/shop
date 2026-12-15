import test from "node:test";
import assert from "node:assert/strict";
import {
  addItem,
  calculateTotals,
  setQuantity,
  removeItem,
  total,
  summarize,
  shippingFee,
} from "../cart.js";

test("같은 상품을 다시 담으면 수량이 더해짐", () => {
  let cart = addItem([], "P01", 1);
  cart = addItem(cart, "P01", 1);
  assert.deepEqual(cart, [{ productId: "P01", quantity: 2 }]);
});

test("잘못된 수량 변경은 기존 장바구니를 바꾸지 않음", () => {
  const cart = [{ productId: "P01", quantity: 2 }];
  assert.throws(() => setQuantity(cart, "P01", -1), RangeError);
  assert.deepEqual(cart, [{ productId: "P01", quantity: 2 }]);
});

test("삭제하면 빈 장바구니", () => {
  assert.deepEqual(removeItem([{ productId: "P01", quantity: 2 }], "P01"), []);
});

test("배송비는 소계가 0원이거나 30000원 이상이면 무료", () => {
  const products = [
    { id: "P01", name: "머그컵", price: 12000 },
    { id: "P02", name: "에코백", price: 18000 },
  ];

  assert.deepEqual(calculateTotals([], products), {
    subtotal: 0,
    discount: 0,
    shipping: 0,
    total: 0,
  });
  assert.deepEqual(calculateTotals([{ productId: "P01", quantity: 1 }, { productId: "P02", quantity: 1 }], products), {
    subtotal: 30000,
    discount: 0,
    shipping: 0,
    total: 30000,
  });
});

test("30000원 미만의 소계에는 3000원 배송비를 더함", () => {
  const totals = calculateTotals(
    [{ productId: "P01", quantity: 2 }],
    [{ id: "P01", name: "머그컵", price: 12000 }]
  );

  assert.deepEqual(totals, {
    subtotal: 24000,
    discount: 0,
    shipping: 3000,
    total: 27000,
  });
});

const products = [
  { id: "P01", name: "머그컵", price: 12000 },
  { id: "P02", name: "에코백", price: 18000 },
  { id: "P03", name: "노트", price: 5000 },
];

test("빈 장바구니의 합계는 0원", () => {
  assert.equal(total([]), 0);
});

test("머그컵 2개는 24,000원", () => {
  assert.equal(total([{ price: 12000, qty: 2 }]), 24000);
});

test("머그컵 2개와 노트 1개는 29,000원", () => {
  assert.equal(total([{ price: 12000, qty: 2 }, { price: 5000, qty: 1 }]), 29000);
});

test("잘못된 수량 0, -1, 1.5, 100은 계산을 거절", () => {
  for (const qty of [0, -1, 1.5, 100]) {
    assert.throws(() => total([{ price: 12000, qty }]), RangeError);
  }
});

test("합계는 장바구니가 아니라 기준 상품 가격으로 계산", () => {
  assert.equal(
    summarize([{ productId: "P01", quantity: 1, price: 100 }], products).subtotal,
    12000
  );
});

test("배송비 경계: 29,999원은 유료, 30,000원은 무료", () => {
  assert.equal(shippingFee(29999), 3000);
  assert.equal(shippingFee(30000), 0);
});

test("예제 주문: 머그컵 2개 + 노트 1개는 배송비 3,000원, 합계 32,000원", () => {
  assert.deepEqual(
    summarize([
      { productId: "P01", quantity: 2 },
      { productId: "P03", quantity: 1 },
    ], products),
    { subtotal: 29000, discount: 0, shipping: 3000, payable: 32000 }
  );
});

test("머그컵 1개 + 에코백 1개 = 30,000원은 무료배송", () => {
  assert.deepEqual(
    summarize([
      { productId: "P01", quantity: 1 },
      { productId: "P02", quantity: 1 },
    ], products),
    { subtotal: 30000, discount: 0, shipping: 0, payable: 30000 }
  );
});
