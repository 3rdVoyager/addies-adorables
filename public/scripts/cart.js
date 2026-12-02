const CART_STORAGE_KEY = "addies-adorables-cart";
const ORDER_EMAIL = "hello@example.com";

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

function getCartItem(item) {
  return {
    id: item.id,
    color: item.color || "",
  };
}

function addToCart(item) {
  const items = readCart();
  const selectedItem = getCartItem(item);
  const existingItem = items.find(
    (cartItem) =>
      cartItem.id === selectedItem.id &&
      (cartItem.color || "") === selectedItem.color,
  );

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    items.push({
      id: item.id,
      title: item.title,
      price: parsePrice(item.price),
      image: item.image || "",
      ...(selectedItem.color ? { color: selectedItem.color } : {}),
      quantity: 1,
    });
  }

  saveCart(items);
}

function changeQuantity(id, amount, color = "") {
  const items = readCart();
  const item = items.find(
    (cartItem) => cartItem.id === id && (cartItem.color || "") === color,
  );

  if (!item) return;

  item.quantity += amount;
  saveCart(items.filter((cartItem) => cartItem.quantity > 0));
}

function removeFromCart(id, color = "") {
  saveCart(
    readCart().filter(
      (item) => item.id !== id || (item.color || "") !== color,
    ),
  );
}

function formatPrice(price) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(price);
}

function getOrderEmail(items) {
  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );
  const itemLines = items.map(
    (item) =>
      `${item.title}${item.color ? ` (${item.color})` : ""} — Quantity: ${item.quantity} — ${formatPrice(item.price * item.quantity)}`,
  );

  return [
    "Hello,",
    "",
    "I would like to order the following adorables:",
    "",
    ...itemLines,
    "",
    `Subtotal: ${formatPrice(subtotal)}`,
    "",
    "Please let me know the next steps, including shipping or pickup details.",
    "",
    "Thank you!",
  ].join("\n");
}

function updateCartCounts(items = readCart()) {
  const count = getItemCount(items);

  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    element.textContent = count;
    element.hidden = count === 0;
  });
}

function getCartItemFromElement(element) {
  const product = element.closest("[data-cart-product]");
  const color = product?.querySelector("[data-cart-color]")?.value || "";

  return {
    id: element.dataset.cartId,
    title: element.dataset.cartTitle,
    price: element.dataset.cartPrice,
    image: element.dataset.cartImage,
    color,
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
  const checkoutLink = cartPage.querySelector("[data-checkout-link]");

  function renderCart() {
    const items = readCart();
    const hasItems = items.length > 0;

    emptyState.hidden = hasItems;
    itemList.hidden = !hasItems;
    checkoutLink.hidden = !hasItems;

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
            ${item.color ? `<p>Color: ${item.color}</p>` : ""}
          </div>
          <div class="cart-item__controls">
            <button type="button" data-cart-decrement="${item.id}" data-cart-color="${item.color || ""}" aria-label="Remove one ${item.title}">−</button>
            <span aria-label="Quantity">${item.quantity}</span>
            <button type="button" data-cart-increment="${item.id}" data-cart-color="${item.color || ""}" aria-label="Add one ${item.title}">+</button>
            <button class="cart-item__remove" type="button" data-cart-remove="${item.id}" data-cart-color="${item.color || ""}">Remove</button>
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

    const color = button.dataset.cartColor || "";

    if (button.dataset.cartIncrement) {
      changeQuantity(button.dataset.cartIncrement, 1, color);
    } else if (button.dataset.cartDecrement) {
      changeQuantity(button.dataset.cartDecrement, -1, color);
    } else if (button.dataset.cartRemove) {
      removeFromCart(button.dataset.cartRemove, color);
    }
  });

  window.addEventListener("cart:updated", renderCart);
  renderCart();
}

function setupCheckoutPage() {
  const checkoutPage = document.querySelector("[data-checkout-page]");
  if (!checkoutPage) return;

  const emptyState = checkoutPage.querySelector("[data-checkout-empty]");
  const content = checkoutPage.querySelector("[data-checkout-content]");
  const itemList = checkoutPage.querySelector("[data-checkout-items]");
  const subtotal = checkoutPage.querySelector("[data-checkout-subtotal]");
  const recipients = checkoutPage.querySelectorAll("[data-checkout-recipient]");
  const subject = checkoutPage.querySelector("[data-checkout-subject]");
  const message = checkoutPage.querySelector("[data-checkout-message]");
  const emailLink = checkoutPage.querySelector("[data-checkout-email]");
  const copyButton = checkoutPage.querySelector("[data-copy-email]");

  function renderCheckout() {
    const items = readCart();
    const hasItems = items.length > 0;

    emptyState.hidden = hasItems;
    content.hidden = !hasItems;

    if (!hasItems) return;

    itemList.replaceChildren(
      ...items.map((item) => {
        const row = document.createElement("li");
        row.textContent = `${item.title} × ${item.quantity} — ${formatPrice(item.price * item.quantity)}`;
        return row;
      }),
    );
    subtotal.textContent = formatPrice(
      items.reduce((total, item) => total + item.price * item.quantity, 0),
    );
    const emailSubject = "Adorable order inquiry";
    const emailBody = getOrderEmail(items);

    recipients.forEach((element) => {
      element.textContent = ORDER_EMAIL;
    });
    subject.textContent = emailSubject;
    message.value = emailBody;
    emailLink.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
  }

  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(message.value);
      copyButton.textContent = "Copied";
    } catch {
      message.select();
      document.execCommand("copy");
      copyButton.textContent = "Copied";
    }

    window.setTimeout(() => {
      copyButton.textContent = "Copy email";
    }, 1500);
  });

  window.addEventListener("cart:updated", renderCheckout);
  renderCheckout();
}

function initCart() {
  updateCartCounts();
  window.addEventListener("cart:updated", (event) => {
    updateCartCounts(event.detail?.items);
  });
  setupAddButtons();
  setupCartPage();
  setupCheckoutPage();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCart);
} else {
  initCart();
}
