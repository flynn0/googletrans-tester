# Cloudflare Worker Scheduler (`googletrans-tester-trigger`)

Reliable external cron trigger for [`flynn0/googletrans-tester`](https://github.com/flynn0/googletrans-tester) running on Cloudflare Workers.

GitHub Actions `on.schedule` triggers can be delayed or dropped under load. This Worker uses a Cloudflare Cron Trigger (`17 20 * * *`, daily at 20:17 UTC) to call GitHub's `workflow_dispatch` REST API and start `.github/workflows/test-implementations.yml` on branch `main`.

## Setup & Deployment

All commands below assume Wrangler is authenticated to the `visitor.hcmc@gmail.com` Cloudflare account (`flynn0` profile):

```bash
cd worker

# 1. Verify active Wrangler account
wrangler whoami

# 2. Deploy the Worker and Cron Trigger
wrangler deploy

# 3. Configure the required GitHub Personal Access Token (PAT) for user flynn0
#    Create a fine-grained PAT scoped to flynn0/googletrans-tester with:
#    Repository permissions -> Actions: Read and write
wrangler secret put GITHUB_TOKEN
```

### Optional: On-Demand HTTP Trigger

By default, `POST /trigger` returns `403 Forbidden`. To enable authenticated manual HTTP triggers:

```bash
wrangler secret put TRIGGER_SECRET
```

Then invoke:

```bash
curl -X POST https://googletrans-tester-trigger.dhsp.workers.dev/trigger \
  -H "Authorization: Bearer <TRIGGER_SECRET>" \
  -H "Content-Type: application/json" \
  -d '{"target_package": ""}'
```

## Verification & Monitoring

```bash
# Check Worker health endpoint
curl https://googletrans-tester-trigger.dhsp.workers.dev/health

# Tail live execution logs
wrangler tail

# Test scheduled handler locally (create worker/.dev.vars with GITHUB_TOKEN=... first)
wrangler dev --test-scheduled
# In another terminal:
curl "http://localhost:8787/__scheduled?cron=17+20+*+*+*"
```
