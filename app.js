import { filterProducts } from "./search.js";
import { addItem, removeItem, summarize } from "./cart.js";
import { loadCart, saveCart } from "./storage.js";

const productList = document.querySelector("#products");
const message = document.querySelector("#message");
const count = document.querySelector("#count");
const searchInput = document.querySelector("#search");
const resetButton = document.querySelector("#reset");
const cartList = document.querySelector("#cart");
const summary = document.querySelector("#summary");
let products = [];
const state = { cart: [] };
const photos = {
  P01: { src: "images/mug_photo.png", alt: "파란색 머그컵" },
  P02: { src: "images/pouch_photo.png", alt: "노란색 지퍼 파우치" },
  P03: { src: "images/desk_scene.png", alt: "남색 노트" },
};
const priceFormatter = new Intl.NumberFormat("ko-KR");

function update(change) {
  try {
    state.cart = change();
  } catch (error) {
    renderCart();
    message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
    return;
  }

  saveCart(localStorage, state.cart);
  message.textContent = "";
  renderCart();
}

function renderCart() {
  if (state.cart.length === 0) {
    cartList.replaceChildren();
    summary.textContent = "장바구니가 비어 있습니다.";
    return;
  }

  const items = state.cart.map((item) => {
    const product = products.find((entry) => entry.id === item.productId);
    const row = document.createElement("li");
    const description = document.createElement("span");
    description.textContent = `${product.name} · ${priceFormatter.format(product.price)}원`;

    const quantityId = `cart-quantity-${product.id}`;
    const label = document.createElement("label");
    label.htmlFor = quantityId;
    label.textContent = `${product.name} 수량`;

    const input = document.createElement("input");
    input.id = quantityId;
    input.type = "number";
    input.min = "1";
    input.max = "99";
    input.value = item.quantity;
    input.addEventListener("change", () => {
      update(() => {
        item.quantity = parseInt(input.value, 10);
        return state.cart;
      });
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = `${product.name} 삭제`;
    removeButton.addEventListener("click", () => {
      update(() => removeItem(state.cart, item.productId));
    });

    row.append(description, label, input, removeButton);
    return row;
  });

  cartList.replaceChildren(...items);
  const totals = summarize(state.cart, products);
  summary.textContent = `소계 ${priceFormatter.format(totals.subtotal)}원 · 배송비 ${priceFormatter.format(totals.shipping)}원 · 합계 ${priceFormatter.format(totals.payable)}원`;
}

function renderProducts() {
  const matchingProducts = filterProducts(products, searchInput.value);
  if (count) {
    count.textContent = `상품 ${matchingProducts.length}개`;
  }

  if (matchingProducts.length === 0) {
    productList.replaceChildren();
    message.textContent = searchInput.value.trim()
      ? "검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요."
      : products.length === 0
        ? "등록된 상품이 없습니다."
        : "";
    return;
  }

  const cards = matchingProducts.map((product) => {
    const card = document.createElement("li");
    card.className = "product-card";

    const image = document.createElement("div");
    image.className = "product-image";

    const number = document.createElement("span");
    number.className = "product-number";
    number.textContent = product.id;

    image.append(number);
    const photo = Object.prototype.hasOwnProperty.call(photos, product.id) ? photos[product.id] : null;
    if (photo) {
      const picture = document.createElement("img");
      picture.className = "product-photo";
      picture.src = photo.src;
      picture.alt = photo.alt;
      image.append(picture);
    } else {
      const icon = document.createElement("span");
      icon.className = "product-icon";
      icon.textContent = "✳";
      icon.setAttribute("aria-hidden", "true");
      image.append(icon);
    }

    const detail = document.createElement("div");
    detail.className = "product-detail";
    const category = document.createElement("p");
    category.className = "product-category";
    category.textContent = "BARAM EVERYDAY";
    const name = document.createElement("h3");
    name.textContent = product.name;
    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent = `${priceFormatter.format(product.price)}원`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "product-button";
    button.textContent = `${product.name} 담기`;
    button.addEventListener("click", () => {
      update(() => addItem(state.cart, product.id));
    });
    detail.append(category, name, price, button);
    card.append(image, detail);
    return card;
  });

  productList.replaceChildren(...cards);
  message.textContent = "";
}

async function loadProducts() {
  try {
    const response = await fetch("./products.json");
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      return;
    }

    const productData = await response.json();
    if (!Array.isArray(productData)) {
      message.textContent = "상품 데이터 형식이 올바르지 않습니다.";
      return;
    }

    products = productData.filter(
      (product) => product != null && Number.isInteger(product.price) && product.price >= 0
    );
    const restored = loadCart(localStorage, products);
    state.cart = restored.cart;
    renderProducts();
    renderCart();
    if (restored.warning) {
      message.textContent = restored.warning;
    }
  } catch (error) {
    console.error("상품을 불러오는 중 오류가 발생했습니다.", error);
    message.textContent = "상품 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
  }
}

searchInput.addEventListener("input", renderProducts);
resetButton.addEventListener("click", () => {
  searchInput.value = "";
  renderProducts();
});

renderCart();
loadProducts();
