# Project 9: L'Oréal Routine Builder
L’Oréal is expanding what’s possible with AI, and now your chatbot is getting smarter. This week, you’ll upgrade it into a product-aware routine builder. 

Users will be able to browse real L’Oréal brand products, select the ones they want, and generate a personalized routine using AI. They can also ask follow-up questions about their routine—just like chatting with a real advisor.

## Cloudflare Worker setup

The website does not contain an API key. Create a Cloudflare Worker, store the
OpenAI key as a Worker secret, and enter the Worker URL in the **Cloudflare
Worker setup** panel on the website.

### 1. Create the secret

In the Cloudflare dashboard, open **Workers & Pages**, create a worker, then
add this secret:

- Variable name: `OPENAI_API_KEY`
- Value: your OpenAI API key

Never put the key in `script.js`, `index.html`, `products.json`, or GitHub.

### 2. Paste this Worker code

```js
export default {
  async fetch(request, env) {
    const allowedHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Content-Type": "application/json",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: allowedHeaders });
    }

    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Please send a POST request." }),
        { status: 405, headers: allowedHeaders }
      );
    }

    try {
      const body = await request.json();
      if (!Array.isArray(body.messages)) {
        return new Response(
          JSON.stringify({ error: "The messages array is required." }),
          { status: 400, headers: allowedHeaders }
        );
      }

      const openAiResponse = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gpt-4.1",
            input: body.messages,
            tools: [{ type: "web_search_preview" }],
          }),
        }
      );

      const data = await openAiResponse.json();
      if (!openAiResponse.ok) {
        return new Response(
          JSON.stringify({
            error: data.error?.message || "OpenAI request failed.",
          }),
          { status: openAiResponse.status, headers: allowedHeaders }
        );
      }

      const citations = [];
      for (const item of data.output || []) {
        for (const content of item.content || []) {
          for (const annotation of content.annotations || []) {
            if (annotation.type === "url_citation" && annotation.url) {
              citations.push({
                title: annotation.title || annotation.url,
                url: annotation.url,
              });
            }
          }
        }
      }

      const reply =
        data.output_text ||
        "I could not create a response. Please try again.";

      return new Response(
        JSON.stringify({
          choices: [{ message: { content: reply } }],
          citations,
        }),
        { status: 200, headers: allowedHeaders }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ error: "The worker could not complete the request." }),
        { status: 500, headers: allowedHeaders }
      );
    }
  },
};
```

### 3. Deploy and connect

1. Deploy the worker.
2. Copy its URL, for example `https://routine-builder.your-name.workers.dev/`.
3. Open the website and expand **Cloudflare Worker setup**.
4. Paste the URL and choose **Save**.

The URL is stored in browser `localStorage`. GitHub Pages serves the frontend,
while the Cloudflare Worker securely holds the OpenAI key.

## Features

- Product search and category filtering
- Saved product selections with individual removal and Clear All
- Expandable product descriptions
- Morning/nighttime AI routine generation
- Beauty-only conversational follow-up chat
- Complete conversation history
- Real-time web search with citations
- Left-to-right and right-to-left layouts
- Responsive mobile, tablet, and desktop design