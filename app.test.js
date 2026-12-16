import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { filterProducts } from "./search.js";
import { addItem, removeItem, setQuantity, summarize } from "./cart.js";
import { loadCart, saveCart } from "./storage.js";

const appSource = await readFile(new URL("./app.js", import.meta.url), "utf8");
const script = appSource.replace(/^import .* from "\.\/(?:search|cart|storage)\.js";\r?\n/gm, "");
assert.notEqual(script, appSource, "app.js must import the search rules");

class Element {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.textContent = "";
    this.value = "";
    this.listeners = {};
  }

  append(...children) {
    this.children.push(...children);
  }

  replaceChildren(...children) {
    this.children = children;
  }

  setAttribute(name, value) {
    this[name] = value;
  }

  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }

  set innerHTML(value) {
    throw new Error("innerHTML must not be used");
  }
}

async function render(fetch, storage = new Map()) {
  const list = new Element("ul");
  const message = new Element("p");
  const search = new Element("input");
  const reset = new Element("button");
  const cart = new Element("ul");
  const summary = new Element("p");
  const errors = [];
  const localStorage = {
    getItem(key) {
      return storage.get(key) ?? null;
    },
    setItem(key, value) {
      storage.set(key, value);
    },
  };
  const document = {
    querySelector(selector) {
      return {
        "#products": list,
        "#message": message,
        "#search": search,
        "#reset": reset,
        "#cart": cart,
        "#summary": summary,
      }[selector];
    },
    createElement(tagName) {
      return new Element(tagName);
    },
  };
  await runInNewContext(script, {
    document,
    fetch,
    console: { error: (...args) => errors.push(args) },
    filterProducts,
    addItem,
    summarize,
    removeItem,
    setQuantity,
    loadCart,
    saveCart,
    localStorage,
  });
  return { list, message, search, reset, cart, summary, errors, storage };
}

function response(data) {
  return async () => ({ ok: true, json: async () => data });
}

test("검색은 상품명 부분 일치이며 대소문자와 앞뒤 공백을 무시한다", () => {
  const products = [
    { name: "머그컵" },
    { name: "Eco Bag" },
    { name: "노트" },
  ];

  assert.deepEqual(filterProducts(products, "  ECO "), [products[1]]);
  assert.equal(filterProducts(products, "").length, products.length);
  assert.deepEqual(filterProducts(products, "없는 상품"), []);
});

test("검색 입력으로 목록을 좁히고 초기화 버튼으로 전체를 복원한다", async () => {
  const { list, message, search, reset } = await render(response([
    { id: "P01", name: "머그컵", price: 12000 },
    { id: "P02", name: "에코백", price: 18000 },
  ]));

  search.value = " 에코 ";
  search.listeners.input();
  assert.equal(list.children.length, 1);
  assert.equal(list.children[0].children[1].children[1].textContent, "에코백");
  assert.equal(message.textContent, "");

  search.value = "없는 상품";
  search.listeners.input();
  assert.equal(list.children.length, 0);
  assert.equal(message.textContent, "검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요.");

  reset.listeners.click();
  assert.equal(search.value, "");
  assert.equal(list.children.length, 2);
  assert.equal(message.textContent, "");
});

test("HTTP 오류에 상태 번호를 표시한다", async () => {
  const { list, message } = await render(async () => ({ ok: false, status: 404 }));
  assert.equal(message.textContent, "상품 데이터를 불러오지 못했습니다. (HTTP 404)");
  assert.equal(list.children.length, 0);
});

test("배열이 아닌 상품 데이터를 안내한다", async () => {
  const { message } = await render(response({ products: [] }));
  assert.equal(message.textContent, "상품 데이터 형식이 올바르지 않습니다.");
});

test("상품이 없거나 유효한 가격의 상품이 없으면 안내한다", async () => {
  for (const data of [[], [null, { price: -1 }, { price: 1.5 }, { price: "100" }]]) {
    const { list, message } = await render(response(data));
    assert.equal(message.textContent, "등록된 상품이 없습니다.");
    assert.equal(list.children.length, 0);
  }
});

test("유효한 가격의 상품만 표시하고 상품명이 있는 버튼을 만든다", async () => {
  const { list, message } = await render(response([
    { id: "P01", name: "머그컵", price: 12000 },
    { id: "other", name: "<상품>", price: 0 },
    { id: "bad", name: "잘못된 상품", price: -10 },
  ]));
  assert.equal(message.textContent, "");
  assert.equal(list.children.length, 2);
  const [first, second] = list.children;
  assert.equal(first.tagName, "li");
  assert.equal(first.children[1].children[1].textContent, "머그컵");
  assert.equal(first.children[1].children[2].textContent, "12,000원");
  assert.equal(first.children[1].children[3].textContent, "머그컵 담기");
  assert.equal(first.children[1].children[3].type, "button");
  assert.equal(second.children[1].children[1].textContent, "<상품>");
  assert.equal(second.children[1].children[2].textContent, "0원");
  assert.equal(second.children[1].children[3].textContent, "<상품> 담기");
});

test("네트워크와 JSON 읽기 오류를 안내하고 기록한다", async () => {
  for (const fetch of [
    async () => { throw new Error("network"); },
    async () => ({ ok: true, json: async () => { throw new Error("invalid JSON"); } }),
  ]) {
    const { message, errors } = await render(fetch);
    assert.equal(message.textContent, "상품 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    assert.equal(errors.length, 1);
  }
});

test("상품을 담고 수량을 바꾸고 삭제한다", async () => {
  const { list, cart, summary } = await render(response([
    { id: "P01", name: "머그컵", price: 12000 },
  ]));

  list.children[0].children[1].children[3].listeners.click();
  assert.equal(cart.children.length, 1);
  assert.equal(cart.children[0].children[0].textContent, "머그컵 · 12,000원");
  assert.equal(cart.children[0].children[1].textContent, "머그컵 수량");
  assert.equal(cart.children[0].children[2].value, 1);
  assert.equal(summary.textContent, "소계 12,000원 · 배송비 3,000원 · 합계 15,000원");

  const quantityInput = cart.children[0].children[2];
  quantityInput.value = "3";
  quantityInput.listeners.change();
  assert.equal(cart.children[0].children[2].value, 3);
  assert.equal(summary.textContent, "소계 36,000원 · 배송비 0원 · 합계 36,000원");

  cart.children[0].children[3].listeners.click();
  assert.equal(cart.children.length, 0);
  assert.equal(summary.textContent, "장바구니가 비어 있습니다.");
});

test("잘못된 수량은 안내하고 장바구니 상태를 유지한다", async () => {
  const { list, message, cart } = await render(response([
    { id: "P01", name: "머그컵", price: 12000 },
  ]));

  list.children[0].children[1].children[3].listeners.click();
  const quantityInput = cart.children[0].children[2];
  quantityInput.value = "-1";
  quantityInput.listeners.change();

  assert.equal(message.textContent, "허용되지 않는 수량: -1 (1~99 사이의 정수만 입력할 수 있습니다)");
  assert.equal(cart.children.length, 1);
  assert.equal(cart.children[0].children[2].value, 1);
});

test("상품을 불러온 뒤 저장된 장바구니를 복원하고 경고를 표시한다", async () => {
  const storage = new Map([[
    "baram-cart",
    JSON.stringify([
      { productId: "P01", quantity: 2 },
      { productId: "missing", quantity: 1 },
    ]),
  ]]);
  const { cart, message } = await render(response([
    { id: "P01", name: "머그컵", price: 12000 },
  ]), storage);

  assert.equal(cart.children.length, 1);
  assert.equal(cart.children[0].children[2].value, 2);
  assert.equal(message.textContent, "일부 항목이 올바르지 않아 제외했습니다.");
});

test("장바구니 변경이 성공하면 저장하고 실패하면 저장하지 않는다", async () => {
  const { list, message, cart, storage } = await render(response([
    { id: "P01", name: "머그컵", price: 12000 },
  ]));

  list.children[0].children[1].children[3].listeners.click();
  const savedCart = storage.get("baram-cart");
  assert.equal(savedCart, JSON.stringify([{ productId: "P01", quantity: 1 }]));

  const quantityInput = cart.children[0].children[2];
  quantityInput.value = "-1";
  quantityInput.listeners.change();

  assert.equal(storage.get("baram-cart"), savedCart);
  assert.equal(message.textContent, "허용되지 않는 수량: -1 (1~99 사이의 정수만 입력할 수 있습니다)");
});
