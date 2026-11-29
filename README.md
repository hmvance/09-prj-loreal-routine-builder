# Project 9: L'Oréal Routine Builder
L’Oréal is expanding what’s possible with AI, and now your chatbot is getting smarter. This week, you’ll upgrade it into a product-aware routine builder. 

Users will be able to browse real L’Oréal brand products, select the ones they want, and generate a personalized routine using AI. They can also ask follow-up questions about their routine—just like chatting with a real advisor.

## Cloudflare Worker setup

The website does not contain an API key. The configured Cloudflare Worker
securely calls OpenAI using a key stored as a Worker secret. Visitors do not
need to enter a Worker URL or API key.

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
        for (const annotation of item.annotations || []) {
          if (annotation.type === "url_citation" && annotation.url) {
            if (!citations.some((citation) => citation.url === annotation.url)) {
              citations.push({
                title: annotation.title || annotation.url,
                url: annotation.url,
              });
            }
          }
        }
      }

      let reply = "";

      // Some Responses API SDKs expose the text directly.
      if (typeof data.output_text === "string" && data.output_text.trim()) {
        reply = data.output_text.trim();
      }

      // Otherwise, read text from each message item in the output array.
      if (!reply) {
        const textParts = [];
        for (const item of data.output || []) {
          if (item.type !== "message") continue;
          for (const content of item.content || []) {
            if (
              content.type === "output_text" &&
              typeof content.text === "string"
            ) {
              textParts.push(content.text);
            }
          }
        }
        reply = textParts.join("\n").trim();
      }

      if (!reply) {
        reply = "I could not create a response. Please try again.";
      }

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
2. The frontend is configured to call
   `https://loreal-routine-builder.hannahvance1106.workers.dev/` directly from
   `script.js`. The same URL is recorded in the `loreal-worker-url` meta tag in
   `index.html`.
3. Ensure the Worker accepts cross-origin `POST` requests from GitHub Pages and
   handles `OPTIONS` preflight requests. The frontend sends
   `{ "messages": [...] }` and expects
   `{ "choices": [{ "message": { "content": "..." } }], "citations": [] }`,
   as in the Worker example above.
4. Redeploy GitHub Pages. All visitors will use the configured Worker
   automatically.

GitHub Pages serves the frontend, while the Cloudflare Worker securely holds
the OpenAI key. Never put the key in GitHub or in the meta tag.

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