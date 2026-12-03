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

function getVariantKey(variants = {}) {
  return JSON.stringify(
    Object.entries(variants)
      .sort(([firstName], [secondName]) => firstName.localeCompare(secondName))
      .map(([name, selection]) => [name, getVariantOption(selection)]),
  );
}

function getVariantOption(selection) {
  return typeof selection === "object" ? selection.option : selection;
}

function getVariantPrice(selection) {
  return typeof selection === "object" ? parsePrice(selection.price) : 0;
}

function getItemVariants(item) {
  if (item.variants && typeof item.variants === "object") {
    return Object.fromEntries(
      Object.entries(item.variants).map(([name, selection]) => [
        name,
        typeof selection === "object"
          ? selection
          : { option: selection, price: 0 },
      ]),
    );
  }

  return item.color ? { Color: { option: item.color, price: 0 } } : {};
}

function getVariantPriceTotal(variants) {
  return Object.values(variants).reduce(
    (total, selection) => total + getVariantPrice(selection),
    0,
  );
}

function getBasePrice(item) {
  return Number.isFinite(item.basePrice) ? item.basePrice : item.price;
}

function addToCart(item) {
  const items = readCart();
  const selectedVariants = getItemVariants(item);
  const existingItem = items.find(
    (cartItem) =>
      cartItem.id === item.id &&
      getVariantKey(getItemVariants(cartItem)) === getVariantKey(selectedVariants),
  );

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    items.push({
      id: item.id,
      title: item.title,
      basePrice: parsePrice(item.price),
      price: parsePrice(item.price) + getVariantPriceTotal(selectedVariants),
      image: item.image || "",
      variantOptions: item.variantOptions || [],
      ...(Object.keys(selectedVariants).length
        ? { variants: selectedVariants }
        : {}),
      quantity: 1,
    });
  }

  saveCart(items);
}

function changeQuantity(id, amount, variants = {}) {
  const items = readCart();
  const item = items.find(
    (cartItem) =>
      cartItem.id === id &&
      getVariantKey(getItemVariants(cartItem)) === getVariantKey(variants),
  );

  if (!item) return;

  item.quantity += amount;
  saveCart(items.filter((cartItem) => cartItem.quantity > 0));
}

function removeFromCart(id, variants = {}) {
  saveCart(
    readCart().filter(
      (item) =>
        item.id !== id ||
        getVariantKey(getItemVariants(item)) !== getVariantKey(variants),
    ),
  );
}

function updateCartVariants(index, variants) {
  const items = readCart();
  const item = items[index];

  if (!item) return;

  item.variants = variants;
  item.price = getBasePrice(item) + getVariantPriceTotal(variants);

  const duplicateIndex = items.findIndex(
    (cartItem, itemIndex) =>
      itemIndex !== index &&
      cartItem.id === item.id &&
      getVariantKey(getItemVariants(cartItem)) === getVariantKey(variants),
  );

  if (duplicateIndex >= 0) {
    items[duplicateIndex].quantity += item.quantity;
    items.splice(index, 1);
  }

  saveCart(items);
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
      `${item.title}${formatVariantLabel(item)} — Quantity: ${item.quantity} — ${formatPrice(item.price * item.quantity)}`,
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

function formatVariantLabel(item) {
  const variants = getItemVariants(item);
  const labels = Object.entries(variants).map(
    ([name, selection]) => `${name}: ${getVariantOption(selection)}`,
  );

  return labels.length ? ` (${labels.join(", ")})` : "";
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
  const selects = Array.from(
    product?.querySelectorAll("[data-cart-variant]") || [],
  );
  let variants = {};

  if (selects.length > 0) {
    variants = Object.fromEntries(
      selects.map((select) => {
        const selectedOption = select.selectedOptions[0];
        return [
          select.dataset.cartVariant,
          {
            option: select.value,
            price: selectedOption?.dataset.cartOptionPrice || 0,
          },
        ];
      }),
    );
  } else if (element.dataset.cartVariants) {
    try {
      variants = JSON.parse(element.dataset.cartVariants);
    } catch {
      variants = {};
    }
  }

  return {
    id: element.dataset.cartId,
    title: element.dataset.cartTitle,
    price: element.dataset.cartPrice,
    image: element.dataset.cartImage,
    variants,
    variantOptions: JSON.parse(element.dataset.cartVariantOptions || "[]"),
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

function renderCartVariants(item, index) {
  if (!item.variantOptions?.length) return "";

  const selectedVariants = getItemVariants(item);

  return `
    <div class="cart-item__variants">
      ${item.variantOptions
        .map((variant) => {
          const selected = getVariantOption(selectedVariants[variant.name]);

          return `
            <label class="cart-variant">
              <span>${variant.name}</span>
              <select
                data-cart-variant-index="${index}"
                data-cart-variant-name="${variant.name}"
                aria-label="${variant.name} for ${item.title}"
              >
                ${variant.options
                  .map(
                    (option) => `
                      <option
                        value="${option.name}"
                        data-cart-option-price="${option.price ?? 0}"
                        ${option.name === selected ? "selected" : ""}
                      >
                        ${option.name}${option.price ? ` (+${formatPrice(option.price)})` : ""}
                      </option>
                    `,
                  )
                  .join("")}
              </select>
            </label>
          `;
        })
        .join("")}
    </div>
  `;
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
    checkoutLink.setAttribute("aria-disabled", String(!hasItems));
    checkoutLink.tabIndex = hasItems ? 0 : -1;
    checkoutLink.classList.toggle("button--disabled", !hasItems);

    if (!hasItems) {
      subtotal.textContent = formatPrice(0);
      itemList.replaceChildren();
      return;
    }

    itemList.replaceChildren(
      ...items.map((item, index) => {
        const row = document.createElement("article");
        row.className = "cart-item";
        row.innerHTML = `
          <div class="cart-item__image">
            ${item.image ? `<img src="${item.image}" alt="">` : ""}
          </div>
          <div class="cart-item__details">
            <h2><a href="/${item.id}/">${item.title}</a></h2>
            <p>${formatPrice(item.price)} each</p>
            ${!item.variantOptions?.length && formatVariantLabel(item) ? `<p>${formatVariantLabel(item).slice(2, -1)}</p>` : ""}
          </div>
          <div class="cart-item__controls">
            <button type="button" data-cart-decrement="${index}" aria-label="Remove one ${item.title}">−</button>
            <span aria-label="Quantity">${item.quantity}</span>
            <button type="button" data-cart-increment="${index}" aria-label="Add one ${item.title}">+</button>
            <button class="cart-item__remove" type="button" data-cart-remove="${index}">Remove</button>
          </div>
          <strong class="cart-item__total">${formatPrice(item.price * item.quantity)}</strong>
          ${renderCartVariants(item, index)}
        `;
        return row;
      }),
    );

    subtotal.textContent = formatPrice(
      items.reduce((total, item) => total + item.price * item.quantity, 0),
    );
  }

  checkoutLink.addEventListener("click", (event) => {
    if (checkoutLink.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
    }
  });

  itemList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const item = readCart()[Number(button.dataset.cartIncrement ?? button.dataset.cartDecrement ?? button.dataset.cartRemove)];
    if (!item) return;

    if (button.dataset.cartIncrement) {
      changeQuantity(item.id, 1, getItemVariants(item));
    } else if (button.dataset.cartDecrement) {
      changeQuantity(item.id, -1, getItemVariants(item));
    } else if (button.dataset.cartRemove) {
      removeFromCart(item.id, getItemVariants(item));
    }
  });

  itemList.addEventListener("change", (event) => {
    const select = event.target.closest("[data-cart-variant-index]");
    if (!select) return;

    const index = Number(select.dataset.cartVariantIndex);
    const item = readCart()[index];
    if (!item) return;

    const row = select.closest(".cart-item");
    const variants = Object.fromEntries(
      Array.from(row.querySelectorAll("[data-cart-variant-name]")).map(
        (variantSelect) => {
          const option = variantSelect.selectedOptions[0];
          return [
            variantSelect.dataset.cartVariantName,
            {
              option: variantSelect.value,
              price: option?.dataset.cartOptionPrice || 0,
            },
          ];
        },
      ),
    );

    updateCartVariants(index, variants);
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

    if (!hasItems) {
      window.location.replace("/cart");
      return;
    }

    itemList.replaceChildren(
      ...items.map((item) => {
        const row = document.createElement("li");
        row.textContent = `${item.title}${formatVariantLabel(item)} × ${item.quantity} — ${formatPrice(item.price * item.quantity)}`;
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
