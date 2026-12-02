const CART_STORAGE_KEY = "addies-adorables-cart";

function readCart() {
  try {
    const storedCart = window.localStorage.getItem(CART_STORAGE_KEY);
    const parsedCart = storedCart ? JSON.parse(storedCart) : [];

    return Array.isArray(parsedCart) ? parsedCart : [];
  } catch {
    return [];
  }
}

function saveCart(items) {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("cart:updated", { detail: { items } }));
}

function getItemCount(items = readCart()) {
  return items.reduce((total, item) => total + item.quantity, 0);
}

function parsePrice(price) {
  const numericPrice = Number.parseFloat(String(price).replace(/[^0-9.-]+/g, ""));
  return Number.isFinite(numericPrice) ? numericPrice : 0;
}

function addToCart(item) {
  const items = readCart();
  const existingItem = items.find((cartItem) => cartItem.id === item.id);

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    items.push({
      id: item.id,
      title: item.title,
      price: parsePrice(item.price),
      image: item.image || "",
      quantity: 1,
    });
  }

  saveCart(items);
}

function changeQuantity(id, amount) {
  const items = readCart();
  const item = items.find((cartItem) => cartItem.id === id);

  if (!item) return;

  item.quantity += amount;
  saveCart(items.filter((cartItem) => cartItem.quantity > 0));
}

function removeFromCart(id) {
  saveCart(readCart().filter((item) => item.id !== id));
}

function formatPrice(price) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(price);
}

function updateCartCounts(items = readCart()) {
  const count = getItemCount(items);

  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    element.textContent = count;
    element.hidden = count === 0;
  });
}

function getCartItemFromElement(element) {
  return {
    id: element.dataset.cartId,
    title: element.dataset.cartTitle,
    price: element.dataset.cartPrice,
    image: element.dataset.cartImage,
  };
}

function setupAddButtons() {
  document.querySelectorAll("[data-cart-add]").forEach((button) => {
    button.addEventListener("click", () => {
      addToCart(getCartItemFromElement(button));

      const originalLabel = button.textContent;
      button.textContent = "Added to cart";
      button.disabled = true;

      window.setTimeout(() => {
        button.textContent = originalLabel;
        button.disabled = false;
      }, 1200);
    });
  });
}

function setupCartPage() {
  const cartPage = document.querySelector("[data-cart-page]");
  if (!cartPage) return;

  const emptyState = cartPage.querySelector("[data-cart-empty]");
  const itemList = cartPage.querySelector("[data-cart-items]");
  const subtotal = cartPage.querySelector("[data-cart-subtotal]");

  function renderCart() {
    const items = readCart();
    const hasItems = items.length > 0;

    emptyState.hidden = hasItems;
    itemList.hidden = !hasItems;

    if (!hasItems) {
      subtotal.textContent = formatPrice(0);
      itemList.replaceChildren();
      return;
    }

    itemList.replaceChildren(
      ...items.map((item) => {
        const row = document.createElement("article");
        row.className = "cart-item";
        row.innerHTML = `
          <div class="cart-item__image">
            ${item.image ? `<img src="${item.image}" alt="">` : ""}
          </div>
          <div class="cart-item__details">
            <h2>${item.title}</h2>
            <p>${formatPrice(item.price)} each</p>
          </div>
          <div class="cart-item__controls">
            <button type="button" data-cart-decrement="${item.id}" aria-label="Remove one ${item.title}">−</button>
            <span aria-label="Quantity">${item.quantity}</span>
            <button type="button" data-cart-increment="${item.id}" aria-label="Add one ${item.title}">+</button>
            <button class="cart-item__remove" type="button" data-cart-remove="${item.id}">Remove</button>
          </div>
          <strong class="cart-item__total">${formatPrice(item.price * item.quantity)}</strong>
        `;
        return row;
      }),
    );

    subtotal.textContent = formatPrice(
      items.reduce((total, item) => total + item.price * item.quantity, 0),
    );
  }

  itemList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    if (button.dataset.cartIncrement) {
      changeQuantity(button.dataset.cartIncrement, 1);
    } else if (button.dataset.cartDecrement) {
      changeQuantity(button.dataset.cartDecrement, -1);
    } else if (button.dataset.cartRemove) {
      removeFromCart(button.dataset.cartRemove);
    }
  });

  window.addEventListener("cart:updated", renderCart);
  renderCart();
}

function initCart() {
  updateCartCounts();
  window.addEventListener("cart:updated", (event) => {
    updateCartCounts(event.detail?.items);
  });
  setupAddButtons();
  setupCartPage();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCart);
} else {
  initCart();
}
