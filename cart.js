export const MIN_QTY = 1;
export const MAX_QTY = 99;

export function isValidQuantity(qty) {
  return Number.isInteger(qty) && qty >= MIN_QTY && qty <= MAX_QTY;
}

function assertValidQuantity(qty) {
  if (!isValidQuantity(qty)) {
    throw new RangeError(`허용되지 않는 수량: ${qty}`);
  }
}

export function addItem(cart, productId, qty = 1) {
  assertValidQuantity(qty);

  const existingIndex = cart.findIndex((item) => item.productId === productId);
  if (existingIndex === -1) {
    return [...cart, { productId, quantity: qty }];
  }

  const quantity = cart[existingIndex].quantity + qty;
  assertValidQuantity(quantity);

  return cart.map((item, index) =>
    index === existingIndex ? { ...item, quantity } : item
  );
}

export function setQuantity(cart, productId, qty) {
  assertValidQuantity(qty);

  return cart.map((item) =>
    item.productId === productId ? { ...item, quantity: qty } : item
  );
}

export function removeItem(cart, productId) {
  return cart.filter((item) => item.productId !== productId);
}
