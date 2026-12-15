import { searchProductsByName } from "./search.js";

const productList = document.querySelector("#products");
const message = document.querySelector("#message");
const searchInput = document.querySelector("#search");
const resetButton = document.querySelector("#reset");
let products = [];
const photos = {
  P01: { src: "images/mug_photo.png", alt: "파란색 머그컵" },
  P02: { src: "images/pouch_photo.png", alt: "노란색 지퍼 파우치" },
  P03: { src: "images/desk_scene.png", alt: "남색 노트" },
};
const priceFormatter = new Intl.NumberFormat("ko-KR");

function renderProducts() {
  const matchingProducts = searchProductsByName(products, searchInput.value);
  if (matchingProducts.length === 0) {
    productList.replaceChildren();
    message.textContent = products.length === 0 ? "등록된 상품이 없습니다." : "검색 결과가 없습니다.";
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
    renderProducts();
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

loadProducts();
