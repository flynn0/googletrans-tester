const WORKER_VERSION = "0.1.6";
const GITHUB_API_VERSION = "2022-11-28";

/**
 * Constant-time string comparison using SHA-256 digests so lengths do not leak.
 */
async function timingSafeStringEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(hashA, hashB);
}

/**
 * Dispatch the GitHub Actions workflow via workflow_dispatch.
 */
async function dispatchWorkflow(env, { targetPackage = "", reason = "scheduled" } = {}) {
  const owner = env.GITHUB_OWNER || "flynn0";
  const repo = env.GITHUB_REPO || "googletrans-tester";
  const workflow = env.GITHUB_WORKFLOW || "test-implementations.yml";
  const ref = env.GITHUB_REF || "main";

  if (!env.GITHUB_TOKEN) {
    const message =
      "Missing GITHUB_TOKEN Worker secret. Set it with: wrangler secret put GITHUB_TOKEN";
    console.error(`[${reason}] ${message}`);
    return { ok: false, status: 500, error: message };
  }

  const url = `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflow}/dispatches`;
  const payload = { ref };
  if (targetPackage) {
    payload.inputs = { target_package: targetPackage };
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": `googletrans-tester-trigger/${WORKER_VERSION}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 204) {
    console.log(
      `[${reason}] Dispatched ${owner}/${repo}/${workflow}@${ref}` +
        (targetPackage ? ` (target_package=${targetPackage})` : "")
    );
    return {
      ok: true,
      status: 204,
      target: `${owner}/${repo}`,
      workflow,
      ref,
      target_package: targetPackage || null,
    };
  }

  const bodyText = await response.text();
  console.error(
    `[${reason}] GitHub API dispatch failed (HTTP ${response.status}): ${bodyText}`
  );
  return {
    ok: false,
    status: response.status,
    error: bodyText || `GitHub API returned HTTP ${response.status}`,
  };
}

export default {
  async scheduled(controller, env, ctx) {
    const triggeredAt = new Date(controller.scheduledTime).toISOString();
    console.log(
      `[cron] Fired schedule "${controller.cron}" at ${triggeredAt}`
    );

    const result = await dispatchWorkflow(env, {
      reason: `cron:${controller.cron}`,
    });

    if (!result.ok) {
      throw new Error(
        `Failed to dispatch GitHub Actions workflow (HTTP ${result.status}): ${result.error}`
      );
    }
  },

  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return Response.json({
        ok: true,
        worker: "googletrans-tester-trigger",
        version: WORKER_VERSION,
        target: `${env.GITHUB_OWNER || "flynn0"}/${env.GITHUB_REPO || "googletrans-tester"}`,
        workflow: env.GITHUB_WORKFLOW || "test-implementations.yml",
        ref: env.GITHUB_REF || "main",
        schedule: "17 20 * * * (UTC)",
        github_token_configured: Boolean(env.GITHUB_TOKEN),
        manual_http_trigger_enabled: Boolean(env.TRIGGER_SECRET),
      });
    }

    if (request.method === "POST" && url.pathname === "/trigger") {
      if (!env.TRIGGER_SECRET) {
        return Response.json(
          {
            ok: false,
            error: "Manual HTTP trigger is disabled (TRIGGER_SECRET is not configured).",
          },
          { status: 403 }
        );
      }

      const authHeader = request.headers.get("Authorization") || "";
      const prefix = "Bearer ";
      const providedToken = authHeader.startsWith(prefix)
        ? authHeader.slice(prefix.length)
        : "";

      if (!(await timingSafeStringEqual(providedToken, env.TRIGGER_SECRET))) {
        return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
      }

      let targetPackage = "";
      try {
        const contentType = request.headers.get("Content-Type") || "";
        if (contentType.includes("application/json")) {
          const body = await request.json();
          if (body && typeof body.target_package === "string") {
            targetPackage = body.target_package.trim();
          }
        }
      } catch {
        return Response.json(
          { ok: false, error: "Invalid JSON request body" },
          { status: 400 }
        );
      }

      const result = await dispatchWorkflow(env, {
        targetPackage,
        reason: "http:/trigger",
      });

      return Response.json(result, { status: result.ok ? 202 : result.status });
    }

    return Response.json({ ok: false, error: "Not Found" }, { status: 404 });
  },
};
