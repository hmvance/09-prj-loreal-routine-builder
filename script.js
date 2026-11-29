const categoryFilter = document.getElementById("categoryFilter");
const brandFilter = document.getElementById("brandFilter");
const productSearch = document.getElementById("productSearch");
const productsContainer = document.getElementById("productsContainer");
const productResultCount = document.getElementById("productResultCount");
const selectedProductsList = document.getElementById("selectedProductsList");
const selectedCount = document.getElementById("selectedCount");
const clearAllButton = document.getElementById("clearAll");
const generateRoutineButton = document.getElementById("generateRoutine");
const routineOutput = document.getElementById("routineOutput");
const chatForm = document.getElementById("chatForm");
const chatWindow = document.getElementById("chatWindow");
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendBtn");
const rtlToggle = document.getElementById("rtlToggle");
const workerUrl = document.querySelector(
  'meta[name="loreal-worker-url"]'
)?.content;
const productCatalogUrl = new URL(
  "products.json",
  document.currentScript?.src || document.baseURI
);

let allProducts = [];
let selectedProductIds = new Set();
let isWaitingForAI = false;

// Each request is sent with this full array so the AI remembers the conversation.
const messages = [
  {
    role: "system",
    content:
      "You are a polite L'Oréal beauty advisor. Answer only about skincare, makeup, haircare, fragrance, and related beauty topics. Use only the selected product JSON supplied by the user, avoid claims that are not supported by the product data, and explain step order and reasons. Use clear morning and nighttime sections when appropriate. If a current fact or live product recommendation is asked for, use web search and cite sources with clickable links.",
  },
];

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value == null ? "" : String(value);
  return element.innerHTML;
}

async function loadProducts() {
  const response = await fetch(productCatalogUrl.toString(), {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(
      `Could not load the product catalog (HTTP ${response.status}).`
    );
  }

  const data = await response.json();
  if (!data || !Array.isArray(data.products)) {
    throw new Error("The product catalog JSON is missing the products array.");
  }

  return data.products;
}

function readFromStorage(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch (error) {
    console.warn(`Could not read ${key} from browser storage.`, error);
    return fallback;
  }
}

function writeToStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn(`Could not save ${key} to browser storage.`, error);
  }
}

function removeStoredWorkerUrlOverrides() {
  try {
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index);
      if (key && /worker.*url|url.*worker/i.test(key)) {
        localStorage.removeItem(key);
      }
    }
  } catch (error) {
    console.warn("Could not remove saved Worker URL settings.", error);
  }
}

function saveSelectedProducts() {
  writeToStorage(
    "lorealSelectedProducts",
    JSON.stringify(Array.from(selectedProductIds))
  );
}

function restoreSelectedProducts() {
  try {
    const savedIds = JSON.parse(
      readFromStorage("lorealSelectedProducts", "[]")
    );
    if (Array.isArray(savedIds)) {
      selectedProductIds = new Set(savedIds.map((id) => Number(id)));
    }
  } catch (error) {
    console.warn("Could not restore the saved product selection.", error);
  }
}

function getSelectedProducts() {
  return allProducts.filter((product) => selectedProductIds.has(product.id));
}

function displayProducts(products) {
  if (!Array.isArray(products)) {
    productsContainer.innerHTML =
      '<div class="no-results">The product catalog could not be read. Please refresh the page.</div>';
    productResultCount.textContent = "0 products";
    return;
  }

  productResultCount.textContent = `${products.length} ${
    products.length === 1 ? "product" : "products"
  }`;

  if (products.length === 0) {
    productsContainer.innerHTML =
      '<div class="no-results">No products match your search and category filters.</div>';
    return;
  }

  productsContainer.innerHTML = products
    .map((product) => {
      const isSelected = selectedProductIds.has(product.id);
      return `
        <article
          class="product-card${isSelected ? " selected" : ""}"
          data-product-id="${product.id}"
        >
          <span class="selection-check" aria-hidden="true">
            <i class="fa-solid fa-check"></i>
          </span>
          <img
            src="${escapeHtml(product.image || "")}"
            alt="${escapeHtml(product.name)}"
            onerror="this.onerror=null;this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22400%22 viewBox=%220 0 400 400%22%3E%3Crect width=%22400%22 height=%22400%22 fill=%22%23f7f3ed%22/%3E%3Ctext x=%22200%22 y=%22205%22 text-anchor=%22middle%22 font-family=%22Arial%22 font-size=%2222%22 fill=%22%23706c66%22%3EProduct image unavailable%3C/text%3E%3C/svg%3E'"
          />
          <div class="product-info">
            <p class="product-brand">${escapeHtml(product.brand)}</p>
            <h3>${escapeHtml(product.name)}</h3>
            <p class="product-category">${escapeHtml(product.category)}</p>
            <p
              id="details-${product.id}"
              class="product-description"
            >${escapeHtml(product.description || "Description unavailable.")}</p>
            <button
              class="add-product-btn"
              type="button"
              data-product-id="${product.id}"
              aria-pressed="${isSelected}"
            >
              ${isSelected ? "Added to Routine" : "Add to Routine"}
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function filterProducts() {
  const category = (categoryFilter.value || "").toLowerCase();
  const brand = brandFilter.value || "";
  const searchText = (productSearch.value || "").trim().toLowerCase();

  const filteredProducts = allProducts.filter((product) => {
    const matchesCategory =
      !category ||
      (typeof product.category === "string" &&
        product.category.toLowerCase() === category);
    const matchesBrand = !brand || product.brand === brand;
    const searchableText =
      `${product.name} ${product.brand} ${product.category} ${product.description || ""}`.toLowerCase();
    const matchesSearch = !searchText || searchableText.includes(searchText);
    return matchesCategory && matchesBrand && matchesSearch;
  });

  displayProducts(filteredProducts);
}

function updateSelectedProducts() {
  const selectedProducts = getSelectedProducts();
  selectedCount.textContent = selectedProducts.length;

  if (selectedProducts.length === 0) {
    selectedProductsList.innerHTML =
      '<p class="selected-empty">Choose products to begin your routine.</p>';
  } else {
    selectedProductsList.innerHTML = selectedProducts
      .map(
        (product) => `
          <div class="selected-item">
            <img src="${escapeHtml(product.image || "")}" alt="" />
            <div>
              <p class="selected-item-name">${escapeHtml(product.name)}</p>
              <span class="selected-item-brand">${escapeHtml(product.brand)}</span>
            </div>
            <button
              class="selected-remove"
              type="button"
              data-remove-id="${product.id}"
              aria-label="Remove ${escapeHtml(product.name)}"
            >
              <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
        `
      )
      .join("");
  }

  saveSelectedProducts();
  filterProducts();
}

function toggleProduct(productId) {
  if (selectedProductIds.has(productId)) {
    selectedProductIds.delete(productId);
  } else {
    selectedProductIds.add(productId);
  }
  updateSelectedProducts();
  routineOutput.innerHTML =
    '<p class="routine-empty">Your selection changed. Generate again to refresh your personalized routine.</p>';
}

categoryFilter.addEventListener("change", filterProducts);
brandFilter.addEventListener("change", filterProducts);
productSearch.addEventListener("input", filterProducts);

productsContainer.addEventListener("click", (event) => {
  const addButton = event.target.closest(".add-product-btn");
  if (addButton) {
    toggleProduct(Number(addButton.dataset.productId));
    return;
  }

  const detailsButton = event.target.closest(".details-btn");
  if (detailsButton) {
    event.stopPropagation();
    const card = detailsButton.closest(".product-card");
    const description = card.querySelector(".product-description");
    const isOpen = !description.hidden;
    description.hidden = isOpen;
    detailsButton.textContent = isOpen ? "View Details" : "Hide Details";
    detailsButton.setAttribute("aria-expanded", String(!isOpen));
    return;
  }
});

selectedProductsList.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-id]");
  if (!removeButton) return;
  selectedProductIds.delete(Number(removeButton.dataset.removeId));
  updateSelectedProducts();
  if (selectedProductIds.size === 0) {
    routineOutput.innerHTML =
      '<p class="routine-empty">Add your products above, then generate a routine tailored to your edit.</p>';
  } else {
    routineOutput.innerHTML =
      '<p class="routine-empty">Your selection changed. Generate again to refresh your personalized routine.</p>';
  }
});

clearAllButton.addEventListener("click", () => {
  selectedProductIds.clear();
  updateSelectedProducts();
  routineOutput.innerHTML =
    '<p class="routine-empty">Add your products above, then generate a routine tailored to your edit.</p>';
});

rtlToggle.addEventListener("click", () => {
  const isRtl = document.documentElement.dir !== "rtl";
  document.documentElement.dir = isRtl ? "rtl" : "ltr";
  document.documentElement.lang = isRtl ? "ar" : "en";
  rtlToggle.setAttribute("aria-pressed", String(isRtl));
  writeToStorage("lorealLayoutDirection", isRtl ? "rtl" : "ltr");
});

function restoreLayoutDirection() {
  const direction = readFromStorage("lorealLayoutDirection", "ltr");
  document.documentElement.dir = direction;
  document.documentElement.lang = direction === "rtl" ? "ar" : "en";
  rtlToggle.setAttribute("aria-pressed", String(direction === "rtl"));
}

function extractReply(data) {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  const choicesText = data.choices?.[0]?.message?.content;
  if (typeof choicesText === "string" && choicesText.trim()) {
    return choicesText.trim();
  }

  const outputText = [];
  for (const item of data.output || []) {
    if (item.type === "message") {
      for (const content of item.content || []) {
        if (typeof content.text === "string" && content.text.trim()) {
          outputText.push(content.text.trim());
        }
      }
    }
  }
  return outputText.join("\n").trim();
}

function extractCitations(data) {
  const citations = [];
  const seenUrls = new Set();
  const addCitation = (annotation) => {
    const url = annotation?.url || annotation?.link;
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);
    citations.push({
      title: annotation.title || annotation.text || url,
      url,
    });
  };

  for (const citation of data.citations || []) addCitation(citation);
  for (const source of data.sources || []) addCitation(source);
  for (const annotation of data.choices?.[0]?.message?.annotations || []) {
    addCitation(annotation);
  }
  for (const item of data.output || []) {
    for (const annotation of item.annotations || []) addCitation(annotation);
    for (const content of item.content || []) {
      for (const annotation of content.annotations || []) addCitation(annotation);
    }
  }
  return citations;
}

async function sendToWorker(newMessage) {
  if (!workerUrl) {
    throw new Error("The Cloudflare Worker URL is missing from the page.");
  }

  const selectedProducts = getSelectedProducts();
  const selectedContext =
    selectedProducts.length > 0
      ? {
          role: "system",
          content:
            "The customer has selected these products. Personalize your answer around this exact selection:\n" +
            JSON.stringify(
              selectedProducts.map((product) => ({
                name: product.name,
                brand: product.brand,
                category: product.category,
                description: product.description,
              })),
              null,
              2
            ),
        }
      : {
          role: "system",
          content: "The customer has not selected any products yet.",
        };

  const requestMessages = [...messages, selectedContext, newMessage];

  let response;
  try {
    response = await fetch(workerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: requestMessages }),
    });
  } catch (error) {
    const browserError =
      error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not reach the Cloudflare Worker at ${workerUrl}. Check that the Worker is deployed and handles OPTIONS preflight with Access-Control-Allow-Origin, Access-Control-Allow-Methods: POST, OPTIONS, and Access-Control-Allow-Headers: Content-Type. Browser error: ${browserError}`
    );
  }

  if (!response.ok) {
    const responseText = await response.text();
    let errorText = responseText;
    if (responseText) {
      try {
        const errorData = JSON.parse(responseText);
        errorText = errorData.error || errorData.message || responseText;
      } catch (error) {
        errorText = responseText;
      }
    }
    throw new Error(
      `The Cloudflare Worker returned HTTP ${response.status}${
        errorText ? `: ${errorText}` : "."
      }`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    const responseError =
      error instanceof Error ? error.message : String(error);
    throw new Error(
      `The Cloudflare Worker returned invalid JSON: ${responseError}`
    );
  }

  const reply = extractReply(data);
  if (!reply) {
    throw new Error("The Worker returned an empty response.");
  }

  messages.push(newMessage);
  messages.push({ role: "assistant", content: reply });
  return {
    reply,
    citations: extractCitations(data),
  };
}

function addMessage(role, text, extraClass = "") {
  chatWindow.querySelector(".chat-empty")?.remove();
  const message = document.createElement("div");
  message.className = `message ${role}${extraClass ? ` ${extraClass}` : ""}`;
  message.textContent = text;
  chatWindow.appendChild(message);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return message;
}

function addAssistantMessage(text) {
  return addMessage("assistant", text);
}

function addCitations(citations) {
  if (!Array.isArray(citations) || citations.length === 0) return;

  const sourceLinks = citations
    .map((citation, index) => {
      const url = citation.url || citation.link || "";
      if (!/^https?:\/\//i.test(url)) return "";
      const title =
        citation.title || citation.text || `Source ${index + 1}`;
      return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`;
    })
    .filter(Boolean)
    .join("");

  if (sourceLinks) {
    const sources = document.createElement("div");
    sources.className = "sources";
    sources.innerHTML = `<strong>Sources:</strong> ${sourceLinks}`;
    chatWindow.appendChild(sources);
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }
}

function setLoading(isLoading) {
  isWaitingForAI = isLoading;
  generateRoutineButton.disabled = isLoading;
  sendButton.disabled = isLoading;
  userInput.disabled = isLoading;
}

generateRoutineButton.addEventListener("click", async () => {
  const selectedProducts = getSelectedProducts();
  if (selectedProducts.length === 0) {
    addMessage("assistant", "Select at least one product before generating a routine.", "error");
    document.querySelector(".catalog-section").scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    return;
  }

  setLoading(true);
  routineOutput.innerHTML =
    '<p class="routine-empty"><i class="fa-solid fa-sparkles"></i>&nbsp; Creating your personalized routine…</p>';

  const selectedJson = JSON.stringify(
    selectedProducts.map((product) => ({
      name: product.name,
      brand: product.brand,
      category: product.category,
      description: product.description,
    })),
    null,
    2
  );

  const prompt =
    `Create a personalized beauty routine using ONLY these selected products:\n${selectedJson}\n\n` +
    "Organize the routine into clear morning and nighttime sections when appropriate. " +
    "Explain the application order and why each product is used there. " +
    "Do not invent extra products, but you may clearly separate essential steps from optional steps.";

  try {
    const result = await sendToWorker({ role: "user", content: prompt });
    routineOutput.textContent = result.reply;
    addAssistantMessage("Your personalized routine is ready. Ask me anything you'd like to adjust.");
    chatWindow.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    routineOutput.innerHTML =
      `<p class="selected-empty">Sorry, I could not generate the routine. ${escapeHtml(error.message)}</p>`;
    addMessage("assistant", `I could not generate the routine. ${error.message}`, "error");
  } finally {
    setLoading(false);
  }
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isWaitingForAI) return;

  const text = userInput.value.trim();
  if (!text) return;

  addMessage("user", text);
  userInput.value = "";
  setLoading(true);
  const loadingMessage = addMessage("assistant", "Thinking…", "loading");

  try {
    const result = await sendToWorker({ role: "user", content: text });
    loadingMessage.remove();
    addAssistantMessage(result.reply);
    addCitations(result.citations);
  } catch (error) {
    loadingMessage.remove();
    addMessage("assistant", `I could not answer that. ${error.message}`, "error");
  } finally {
    setLoading(false);
  }
});

async function initialize() {
  removeStoredWorkerUrlOverrides();
  restoreSelectedProducts();
  restoreLayoutDirection();
  chatWindow.innerHTML = "";
  addAssistantMessage(
    "Hi! I'm your beauty advisor. How can I help you find your perfect routine?"
  );

  try {
    allProducts = await loadProducts();
    allProducts = allProducts.filter(
      (product) =>
        product &&
        (product.id !== undefined && product.id !== null) &&
        product.name
    );

    if (allProducts.length === 0) {
      throw new Error("The product catalog is empty.");
    }

    const brands = [
      ...new Set(
        allProducts
          .map((product) => product.brand)
          .filter((brand) => typeof brand === "string" && brand.trim())
      ),
    ].sort();
    brandFilter.innerHTML =
      '<option value="">All Brands</option>' +
      brands
        .map(
          (brand) =>
            `<option value="${escapeHtml(brand)}">${escapeHtml(brand)}</option>`
        )
        .join("");
    productSearch.value = "";
    brandFilter.value = "";
    categoryFilter.value = "";
    selectedCount.textContent = getSelectedProducts().length;
    updateSelectedProducts();
  } catch (error) {
    productsContainer.innerHTML =
      `<div class="no-results">
        <strong>Products could not be loaded.</strong>
        <br />${escapeHtml(error.message)} Please refresh the page.
      </div>`;
    productResultCount.textContent = "Catalog unavailable";
  }
}

initialize();
