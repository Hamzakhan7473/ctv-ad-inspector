# API

Express service for tag inspection, event ingest, and health checks.

```bash
npm install
npm run dev
```

Health check: `GET http://localhost:4000/health`

Inspect a tag:

```bash
curl -X POST http://localhost:4000/inspect \
  -H "content-type: application/json" \
  -d '{"tagUrl":"https://example.com/vast.xml"}'
```

Send `rawXml` instead of `tagUrl` to inspect a saved VAST or VMAP document.
