const categoryFilter = document.getElementById("categoryFilter");
const productSearch = document.getElementById("productSearch");
const productsContainer = document.getElementById("productsContainer");
const selectedProductsList = document.getElementById("selectedProductsList");
const selectedCount = document.getElementById("selectedCount");
const clearAllButton = document.getElementById("clearAll");
const generateRoutineButton = document.getElementById("generateRoutine");
const chatForm = document.getElementById("chatForm");
const chatWindow = document.getElementById("chatWindow");
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendBtn");
const workerUrlInput = document.getElementById("workerUrl");
const saveWorkerUrlButton = document.getElementById("saveWorkerUrl");
const rtlToggle = document.getElementById("rtlToggle");

let allProducts = [];
let selectedProductIds = new Set();
let isWaitingForAI = false;
const defaultWorkerUrl = document
  .querySelector('meta[name="loreal-worker-url"]')
  ?.content.trim() || "";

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
  const response = await fetch("products.json");
  if (!response.ok) {
    throw new Error("Could not load the product catalog.");
  }
  const data = await response.json();
  return data.products;
}

function saveSelectedProducts() {
  localStorage.setItem(
    "lorealSelectedProducts",
    JSON.stringify(Array.from(selectedProductIds))
  );
}

function restoreSelectedProducts() {
  try {
    const savedIds = JSON.parse(
      localStorage.getItem("lorealSelectedProducts") || "[]"
    );
    if (Array.isArray(savedIds)) {
      selectedProductIds = new Set(savedIds.map((id) => Number(id)));
    }
  } catch (error) {
    localStorage.removeItem("lorealSelectedProducts");
  }
}

function restoreWorkerUrl() {
  workerUrlInput.value =
    localStorage.getItem("lorealWorkerUrl") || defaultWorkerUrl;
}

function getSelectedProducts() {
  return allProducts.filter((product) => selectedProductIds.has(product.id));
}

function displayProducts(products) {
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
          role="button"
          tabindex="0"
          aria-pressed="${isSelected}"
          aria-label="${isSelected ? "Deselect" : "Select"} ${escapeHtml(product.name)}"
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
            <button
              class="details-btn"
              type="button"
              aria-expanded="false"
              aria-controls="details-${product.id}"
            >
              View Details
            </button>
            <p
              id="details-${product.id}"
              class="product-description"
              hidden
            >${escapeHtml(product.description || "Description unavailable.")}</p>
          </div>
        </article>
      `;
    })
    .join("");
}

function filterProducts() {
  const category = categoryFilter.value.toLower();
  const searchText = productSearch.value.trim().toLower();

  const filteredProducts = allProducts.filter((product) => {
    const matchesCategory =
      !category || product.category.toLowerCase() === category;
    const searchableText =
      `${product.name} ${product.brand} ${product.category} ${product.description || ""}`.toLowerCase();
    const matchesSearch = !searchText || searchableText.includes(searchText);
    return matchesCategory && matchesSearch;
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
          <span class="selected-chip">
            ${escapeHtml(product.name)}
            <button
              type="button"
              data-remove-id="${product.id}"
              aria-label="Remove ${escapeHtml(product.name)}"
            >
              <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </span>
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
}

categoryFilter.addEventListener("change", filterProducts);
productSearch.addEventListener("input", filterProducts);

productsContainer.addEventListener("click", (event) => {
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

  const card = event.target.closest(".product-card");
  if (card) {
    toggleProduct(Number(card.dataset.productId));
  }
});

productsContainer.addEventListener("keydown", (event) => {
  if (event.target.closest(".details-btn")) return;
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest(".product-card");
  if (card) {
    event.preventDefault();
    toggleProduct(Number(card.dataset.productId));
  }
});

selectedProductsList.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-id]");
  if (!removeButton) return;
  selectedProductIds.delete(Number(removeButton.dataset.removeId));
  updateSelectedProducts();
});

clearAllButton.addEventListener("click", () => {
  selectedProductIds.clear();
  updateSelectedProducts();
});

saveWorkerUrlButton.addEventListener("click", () => {
  const url = workerUrlInput.value.trim();
  if (url && /^https?:\/\//i.test(url)) {
    localStorage.setItem("lorealWorkerUrl", url);
    addAssistantMessage("Worker URL saved for this browser.");
  } else if (url) {
    localStorage.removeItem("lorealWorkerUrl");
    workerUrlInput.value = "";
    addAssistantMessage("Enter a complete HTTP or HTTPS Worker URL.");
  } else {
    localStorage.removeItem("lorealWorkerUrl");
    workerUrlInput.value = defaultWorkerUrl;
    addAssistantMessage(
      defaultWorkerUrl
        ? "Using the Worker URL configured in the website."
        : "Worker URL cleared. Enter your Cloudflare Worker URL before generating."
    );
  }
});

rtlToggle.addEventListener("click", () => {
  const isRtl = document.documentElement.dir !== "rtl";
  document.documentElement.dir = isRtl ? "rtl" : "ltr";
  document.documentElement.lang = isRtl ? "ar" : "en";
  rtlToggle.setAttribute("aria-pressed", String(isRtl));
  localStorage.setItem("lorealLayoutDirection", isRtl ? "rtl" : "ltr");
});

function restoreLayoutDirection() {
  const direction = localStorage.getItem("lorealLayoutDirection") || "ltr";
  document.documentElement.dir = direction;
  document.documentElement.lang = direction === "rtl" ? "ar" : "en";
  rtlToggle.setAttribute("aria-pressed", String(direction === "rtl"));
}

function getWorkerUrl() {
  const url = (
    workerUrlInput.value.trim() ||
    localStorage.getItem("lorealWorkerUrl") ||
    defaultWorkerUrl
  );
  return /^https?:\/\//i.test(url) ? url : "";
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
  const workerUrl = getWorkerUrl();
  if (!workerUrl) {
    throw new Error(
      "Add your Cloudflare Worker URL in the Worker setup panel before using AI."
    );
  }

  const requestMessages = [...messages, newMessage];

  const response = await fetch(workerUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: requestMessages }),
  });

  if (!response.ok) {
    let errorText = "";
    try {
      const errorData = await response.json();
      errorText = errorData.error || errorData.message || "";
    } catch (error) {
      errorText = "";
    }
    throw new Error(
      errorText || `The AI request failed (HTTP ${response.status}).`
    );
  }

  const data = await response.json();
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
    chatWindow.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }

  setLoading(true);
  const loadingMessage = addMessage(
    "assistant",
    "Creating your personalized routine…",
    "loading"
  );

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
    loadingMessage.remove();
    addAssistantMessage(result.reply);
    addCitations(result.citations);
  } catch (error) {
    loadingMessage.remove();
    addMessage(
      "assistant",
      `Sorry, I could not generate the routine. ${error.message}`,
      "error"
    );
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
  restoreSelectedProducts();
  restoreWorkerUrl();
  restoreLayoutDirection();
  chatWindow.innerHTML =
    '<div class="chat-empty">Select products and generate a routine to begin.<br />You can ask follow-up beauty questions here.</div>';

  try {
    allProducts = await loadProducts();
    updateSelectedProducts();
  } catch (error) {
    productsContainer.innerHTML =
      '<div class="no-results">The product catalog could not be loaded. Please refresh the page.</div>';
  }
}

initialize();
